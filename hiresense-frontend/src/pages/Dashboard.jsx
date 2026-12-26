import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import './Dashboard.css';

function parseAnalysisJson(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return { rawText: String(raw) };
  }
}

function parseChecklistJson(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getScoreTier(score) {
  const num = Number(score);
  if (num >= 75) return 'high';
  if (num >= 50) return 'mid';
  return 'low';
}

const SCAN_STEPS = [
  'Reading PDF resume content...',
  'Comparing skills against the job description...',
  'Scoring fit and identifying skill gaps...',
  'Generating tailored interview questions...',
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const SAMPLE_JD = `Role: Java Full Stack Developer

We are looking for a motivated Java Full Stack Developer to build scalable web applications.

Required Skills:
- Strong proficiency in Java (Java 17+) and Spring Boot
- Experience designing and consuming RESTful APIs
- Frontend development with React.js, JavaScript (ES6+), HTML5, and CSS3
- Relational database experience with MySQL or PostgreSQL
- Authentication & security using Spring Security and JWT
- Version control with Git and GitHub

Nice to Have:
- Docker containerization and CI/CD pipelines
- Cloud deployment experience (AWS, Render, or Railway)
- Unit testing with JUnit and Mockito`;

function playMicSound(type = 'start') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(type === 'start' ? 660 : 440, ctx.currentTime);
    if (type === 'start') {
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    } else {
      osc.frequency.exponentialRampToValueAtTime(330, ctx.currentTime + 0.08);
    }

    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Ignore if audio is blocked by browser
  }
}

function ScoreRing({ score }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const tier = getScoreTier(clamped);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="score-ring-wrapper">
      <svg className="score-ring-svg" width="104" height="104" viewBox="0 0 104 104">
        <circle className="score-ring-bg" cx="52" cy="52" r={radius} />
        <circle
          className={`score-ring-progress ring-${tier}`}
          cx="52"
          cy="52"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="score-ring-text">
        <span className={`score-number text-${tier}`}>{clamped}</span>
        <span className="score-label">MATCH</span>
      </div>
    </div>
  );
}

function ScoreProgressChart({ items }) {
  const chartData = [...items]
    .filter((i) => !Number.isNaN(Number(i.itemScore)))
    .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
    .slice(-10);

  if (chartData.length < 2) return null;

  const width = 620;
  const height = 180;
  const padX = 40;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = chartData.map((item, idx) => {
    const score = Math.max(0, Math.min(100, Number(item.itemScore) || 0));
    const x = padX + (idx / (chartData.length - 1)) * innerW;
    const y = padY + innerH - (score / 100) * innerH;
    const dateLabel = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        })
      : `#${idx + 1}`;
    return { x, y, score, dateLabel, fileName: item.fileName };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padY + innerH} L ${points[0].x} ${padY + innerH} Z`;

  const lastScore = points[points.length - 1].score;
  const prevScore = points[points.length - 2].score;
  const trendLabel =
    lastScore > prevScore
      ? 'Trending Up'
      : lastScore < prevScore
      ? 'Trending Down'
      : 'Stable';
  const trendStyle =
    lastScore > prevScore
      ? { backgroundColor: '#dcfce7', color: '#15803d' }
      : lastScore < prevScore
      ? { backgroundColor: '#fee2e2', color: '#b91c1c' }
      : undefined;

  return (
    <section className="card progress-chart-card">
      <div className="progress-chart-header">
        <div>
          <h3>Score Progress Over Time</h3>
          <p className="section-subtitle" style={{ marginBottom: 0 }}>
            Last {chartData.length} resume analyses showing your match score trend.
          </p>
        </div>
        <span className="rewriter-badge" style={trendStyle}>
          {trendLabel}
        </span>
      </div>
      <div className="progress-chart-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} className="progress-chart-svg" role="img" aria-label="Resume match score progress chart">
          {[0, 50, 100].map((tick) => {
            const y = padY + innerH - (tick / 100) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  className="chart-grid-line"
                />
                <text x={padX - 10} y={y + 4} textAnchor="end" className="chart-axis-text">
                  {tick}
                </text>
              </g>
            );
          })}
          <path d={areaPath} className="chart-area-fill" />
          <path d={linePath} className="chart-line-stroke" />
          {points.map((p, idx) => (
            <g key={idx}>
              <circle cx={p.x} cy={p.y} r="5" className="chart-dot">
                <title>{`${p.fileName}: ${p.score}%`}</title>
              </circle>
              <text x={p.x} y={p.y - 10} textAnchor="middle" className="chart-score-label">
                {p.score}
              </text>
              <text x={p.x} y={height - 4} textAnchor="middle" className="chart-axis-text">
                {p.dateLabel}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Close any open modal with the Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowCoverLetterModal(false);
        setShowJdModal(false);
        setShowCompareModal(false);
        setEmailModalOpen(false);
        setDeleteTarget(null);
        setShowDeleteAllModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const fileInputRef = useRef(null);
  const resultSectionRef = useRef(null);
  const recognitionRef = useRef(null);
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isRecruiter = user.role === 'RECRUITER';

  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [jobRoleInput, setJobRoleInput] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ current: 0, total: 0, fileName: '' });
  const [scanStepIdx, setScanStepIdx] = useState(0);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [currentResult, setCurrentResult] = useState(null);
  const [selectedTitle, setSelectedTitle] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [selectedJobRole, setSelectedJobRole] = useState('General');
  const [selectedJobDescription, setSelectedJobDescription] = useState('');
  const [recruiterNotesInput, setRecruiterNotesInput] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [openingPdf, setOpeningPdf] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [scoreFilter, setScoreFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // Recruiter: AI JD Generator state
  const [showJdModal, setShowJdModal] = useState(false);
  const [jdGenTitle, setJdGenTitle] = useState('');
  const [jdGenSkills, setJdGenSkills] = useState('');
  const [jdGenLevel, setJdGenLevel] = useState('Mid-Level (2-4 years)');
  const [jdGenerating, setJdGenerating] = useState(false);

  // Recruiter: Candidate Comparison state
  const [compareIds, setCompareIds] = useState([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Recruiter: AI Outreach Email state
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailDraft, setEmailDraft] = useState(null);
  const [emailTargetCandidate, setEmailTargetCandidate] = useState(null);
  const [emailType, setEmailType] = useState('SHORTLISTED');

  // Candidate: DB-Synced Missing-Skills Checklist state
  const [checkedSkillsMap, setCheckedSkillsMap] = useState({});

  // Candidate: Practice Interview Mode state
  const [activePracticeIdx, setActivePracticeIdx] = useState(null);
  const [practiceAnswers, setPracticeAnswers] = useState({});
  const [practiceFeedbackMap, setPracticeFeedbackMap] = useState({});
  const [practiceLoadingIdx, setPracticeLoadingIdx] = useState(null);
  const [practiceHintMap, setPracticeHintMap] = useState({});
  const [practiceHintLoadingIdx, setPracticeHintLoadingIdx] = useState(null);
  const [sampleAnswerMap, setSampleAnswerMap] = useState({});
  const [sampleLoadingIdx, setSampleLoadingIdx] = useState(null);
  const [listeningIdx, setListeningIdx] = useState(null);

  // Candidate: AI Cover Letter Generator state
  const [showCoverLetterModal, setShowCoverLetterModal] = useState(false);
  const [coverLetterLoading, setCoverLetterLoading] = useState(false);
  const [coverLetterText, setCoverLetterText] = useState('');

  // Candidate: Mobile Accordions (all open by default on laptop)
  const [openSections, setOpenSections] = useState({
    checklist: true,
    rewriter: true,
    questions: true,
  });

  // Candidate: AI Bullet-Point Rewriter state
  const [bulletInput, setBulletInput] = useState('');
  const [targetSkill, setTargetSkill] = useState('');
  const [rewriteLoading, setRewriteLoading] = useState(false);
  const [rewriteResult, setRewriteResult] = useState(null);
  const [copiedBulletIdx, setCopiedBulletIdx] = useState(null);

  const [toasts, setToasts] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);

  const addToast = (message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleUseSampleJD = () => {
    setJobDescription(SAMPLE_JD);
    if (isRecruiter && !jobRoleInput.trim()) {
      setJobRoleInput('Java Full Stack Developer');
    }
    addToast('Sample job description loaded!', 'info');
  };

  const handleGenerateJd = async () => {
    if (!jdGenTitle.trim() || !jdGenSkills.trim()) {
      addToast('Please enter both a job title and key skills.', 'error');
      return;
    }
    setJdGenerating(true);
    try {
      const response = await api.post('/resumes/generate-jd', {
        jobTitle: jdGenTitle.trim(),
        keySkills: jdGenSkills.trim(),
        experienceLevel: jdGenLevel,
      });
      const parsed = parseAnalysisJson(response.data);
      if (parsed?.jobDescription) {
        setJobDescription(parsed.jobDescription);
        setJobRoleInput(jdGenTitle.trim());
        setShowJdModal(false);
        addToast('AI Job Description generated and applied!', 'success');
      } else {
        addToast('Could not parse generated JD.', 'error');
      }
    } catch {
      addToast('Failed to generate JD. Please try again.', 'error');
    } finally {
      setJdGenerating(false);
    }
  };

  const handleGenerateCoverLetter = async () => {
    setShowCoverLetterModal(true);
    setCoverLetterLoading(true);
    setCoverLetterText('');

    const payload = {
      candidateName: user.fullName || 'Candidate',
      jobRole: selectedJobRole || 'Software Developer',
      summary: summary || '',
      strengths: strengths.join(', '),
      jobDescription: selectedJobDescription || jobDescription || '',
    };

    try {
      let response = await api.post('/resumes/generate-cover-letter', payload);
      let parsed = parseAnalysisJson(response.data);

      // If the first attempt returns empty, automatically retry once
      if (!parsed?.coverLetter) {
        response = await api.post('/resumes/generate-cover-letter', payload);
        parsed = parseAnalysisJson(response.data);
      }

      if (parsed?.coverLetter) {
        setCoverLetterText(parsed.coverLetter);
        addToast('Cover letter generated!', 'success');
      } else {
        addToast('Could not generate cover letter. Please try again.', 'error');
      }
    } catch {
      // If the first request timed out or failed transiently, retry once silently
      try {
        const retryResponse = await api.post('/resumes/generate-cover-letter', payload);
        const retryParsed = parseAnalysisJson(retryResponse.data);
        if (retryParsed?.coverLetter) {
          setCoverLetterText(retryParsed.coverLetter);
          addToast('Cover letter generated!', 'success');
          return;
        }
      } catch {
        // Fall through to error toast
      }
      addToast('Failed to generate cover letter. Please try again.', 'error');
    } finally {
      setCoverLetterLoading(false);
    }
  };

  const handleDownloadCoverLetter = () => {
    if (!coverLetterText) return;
    const blob = new Blob([coverLetterText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cover-letter-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    addToast('Cover letter downloaded!', 'success');
  };

  const handleToggleVoiceInput = (idx) => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addToast('Voice input is not supported in this browser. Try Chrome or Edge.', 'error');
      return;
    }

    if (listeningIdx === idx && recognitionRef.current) {
      recognitionRef.current.stop();
      setListeningIdx(null);
      playMicSound('stop');
      return;
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.continuous = true;

    recognition.onresult = (event) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + ' ';
        }
      }
      if (finalTranscript.trim()) {
        setPracticeAnswers((prev) => {
          const existing = (prev[idx] || '').trim();
          const appended = existing
            ? `${existing} ${finalTranscript.trim()}`
            : finalTranscript.trim();
          return { ...prev, [idx]: appended };
        });
      }
    };

    recognition.onerror = () => {
      setListeningIdx(null);
      playMicSound('stop');
      addToast('Microphone error. Please check mic permissions.', 'error');
    };

    recognition.onend = () => {
      setListeningIdx(null);
    };

    recognitionRef.current = recognition;
    setListeningIdx(idx);
    playMicSound('start');
    recognition.start();
    addToast('Listening... Speak your answer now.', 'info');
  };

  const handleToggleSampleAnswer = async (idx, questionText) => {
    if (sampleAnswerMap[idx]) {
      setSampleAnswerMap((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
      return;
    }

    setSampleLoadingIdx(idx);
    try {
      const response = await api.post('/resumes/sample-answer', {
        question: questionText,
        summary: summary || '',
        strengths: strengths.join(', '),
      });
      const parsed = parseAnalysisJson(response.data);
      if (parsed?.sampleAnswer) {
        setSampleAnswerMap((prev) => ({ ...prev, [idx]: parsed.sampleAnswer }));
      }
    } catch {
      addToast('Could not load sample answer right now.', 'error');
    } finally {
      setSampleLoadingIdx(null);
    }
  };

  const validateAndSetFiles = (fileList) => {
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const valid = [];
    let rejectedType = 0;
    let rejectedSize = 0;

    for (const f of incoming) {
      const isPdf =
        f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        rejectedType += 1;
        continue;
      }
      if (f.size > MAX_FILE_SIZE_BYTES) {
        rejectedSize += 1;
        continue;
      }
      valid.push(f);
    }

    if (rejectedType > 0) {
      addToast(`${rejectedType} non-PDF file(s) skipped.`, 'error');
    }
    if (rejectedSize > 0) {
      addToast(`${rejectedSize} file(s) exceeded the 10 MB limit.`, 'error');
    }

    if (valid.length === 0) {
      if (rejectedSize > 0) {
        setError('File size exceeds the 10 MB limit. Please upload a smaller PDF.');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (isRecruiter) {
      setFiles((prev) => {
        const existingKeys = new Set(prev.map((p) => `${p.name}_${p.size}`));
        const uniqueNew = valid.filter(
          (v) => !existingKeys.has(`${v.name}_${v.size}`)
        );
        return [...prev, ...uniqueNew];
      });
      addToast(`Added ${valid.length} PDF resume(s) to queue.`, 'success');
    } else {
      setFiles([valid[0]]);
      addToast(`Selected: ${valid[0].name}`, 'success');
    }

    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveQueuedFile = (idxToRemove) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    validateAndSetFiles(e.dataTransfer?.files);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const fetchHistory = async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const response = await api.get('/resumes/history');
      if (Array.isArray(response.data)) {
        setHistory(response.data);
        const syncedMap = {};
        response.data.forEach((item) => {
          syncedMap[String(item.id)] = parseChecklistJson(item.checkedSkillsJson);
        });
        setCheckedSkillsMap(syncedMap);
        return response.data;
      } else {
        setHistory([]);
        setHistoryError('Unexpected history response format from server.');
        return [];
      }
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLogout();
      } else {
        setHistoryError(
          err.response?.data?.message || 'Could not load analysis history.'
        );
      }
      return [];
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      setScanStepIdx(0);
      return;
    }
    const timer = setInterval(() => {
      setScanStepIdx((prev) => (prev + 1) % SCAN_STEPS.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [loading]);

  const handleClearForm = () => {
    setFiles([]);
    setJobDescription('');
    setJobRoleInput('');
    setError('');
    setBulkProgress({ current: 0, total: 0, fileName: '' });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const resetPracticeState = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setListeningIdx(null);
    setActivePracticeIdx(null);
    setPracticeAnswers({});
    setPracticeFeedbackMap({});
    setPracticeLoadingIdx(null);
    setPracticeHintMap({});
    setPracticeHintLoadingIdx(null);
    setSampleAnswerMap({});
    setSampleLoadingIdx(null);
    setBulletInput('');
    setTargetSkill('');
    setRewriteResult(null);
    setCopiedBulletIdx(null);
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');

    if (files.length === 0) {
      setError('Please select at least one PDF resume file.');
      return;
    }

    setLoading(true);
    let successCount = 0;
    let failedCount = 0;
    let lastParsed = null;
    let lastFileName = '';
    const roleToSave = jobRoleInput.trim() || 'General';

    for (let i = 0; i < files.length; i++) {
      const currentFile = files[i];
      setBulkProgress({
        current: i + 1,
        total: files.length,
        fileName: currentFile.name,
      });

      try {
        const formData = new FormData();
        formData.append('file', currentFile);
        formData.append('jobDescription', jobDescription);
        formData.append('jobRole', roleToSave);

        const response = await api.post('/resumes/analyze', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

        lastParsed = parseAnalysisJson(response.data);
        lastFileName = currentFile.name;
        successCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    const updatedHistory = await fetchHistory();

    if (lastParsed) {
      setCurrentResult(lastParsed);
      setSelectedTitle(lastFileName);
      setSelectedJobDescription(jobDescription);
      setSelectedJobRole(roleToSave);
      setRecruiterNotesInput('');
      resetPracticeState();
      if (updatedHistory.length > 0) {
        setSelectedId(updatedHistory[0].id);
      }
    }

    if (files.length === 1) {
      if (successCount === 1) {
        addToast('Resume analyzed successfully!', 'success');
      } else {
        setError('Failed to analyze resume. Please check your file and backend logs.');
        addToast('Analysis failed. Please try again.', 'error');
      }
    } else {
      if (failedCount === 0) {
        addToast(`Bulk upload complete! Analyzed ${successCount} resume(s).`, 'success');
      } else {
        setError(
          `Analyzed ${successCount} of ${files.length} resume(s). ${failedCount} failed.`
        );
        addToast(
          `Completed: ${successCount} succeeded, ${failedCount} failed.`,
          successCount > 0 ? 'info' : 'error'
        );
      }
    }

    setLoading(false);
    setBulkProgress({ current: 0, total: 0, fileName: '' });
    if (successCount > 0) {
      setFiles([]);
      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
    }
  };

  const handleView = async (item) => {
    try {
      const response = await api.get(`/resumes/${item.id}`);
      const parsed = parseAnalysisJson(response.data.analysisJson);
      setCurrentResult(parsed);
      setSelectedTitle(response.data.fileName);
      setSelectedJobDescription(response.data.jobDescription || '');
      setSelectedJobRole(response.data.jobRole || 'General');
      setRecruiterNotesInput(response.data.recruiterNotes || '');
      setCheckedSkillsMap((prev) => ({
        ...prev,
        [String(item.id)]: parseChecklistJson(response.data.checkedSkillsJson),
      }));
      setSelectedId(item.id);
      resetPracticeState();
      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
    } catch {
      setError('Could not load analysis details.');
      addToast('Could not load analysis details.', 'error');
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedId) return;
    setSavingNotes(true);
    try {
      await api.put(`/resumes/${selectedId}/notes`, { notes: recruiterNotesInput });
      setHistory((prev) =>
        prev.map((item) =>
          item.id === selectedId
            ? { ...item, recruiterNotes: recruiterNotesInput }
            : item
        )
      );
      addToast('Private notes saved!', 'success');
    } catch {
      addToast('Could not save notes.', 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSaveJobRole = async () => {
    if (!selectedId) return;
    const cleanRole = selectedJobRole.trim() || 'General';
    setSavingRole(true);
    try {
      await api.put(`/resumes/${selectedId}/role`, { jobRole: cleanRole });
      setHistory((prev) =>
        prev.map((item) =>
          item.id === selectedId ? { ...item, jobRole: cleanRole } : item
        )
      );
      setSelectedJobRole(cleanRole);
      addToast(`Folder updated to "${cleanRole}"`, 'success');
    } catch {
      addToast('Could not update job role folder.', 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    setUpdatingStatusId(id);
    try {
      await api.put(`/resumes/${id}/status`, { status: newStatus });
      setHistory((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
      );
      addToast(`Status updated to ${newStatus}`, 'success');
    } catch {
      addToast('Could not update candidate status.', 'error');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleOpenEmailModal = async (item, typeOverride = null) => {
    const parsedItem = parseAnalysisJson(item.analysisJson);
    const chosenType =
      typeOverride || (item.status === 'REJECTED' ? 'REJECTED' : 'SHORTLISTED');

    setEmailTargetCandidate(item);
    setEmailType(chosenType);
    setEmailDraft(null);
    setEmailModalOpen(true);
    setEmailLoading(true);

    try {
      const response = await api.post('/resumes/generate-email', {
        candidateName: item.fileName?.replace(/\.pdf$/i, '') || 'Candidate',
        jobRole: item.jobRole || 'Software Engineer',
        emailType: chosenType,
        summary: parsedItem?.summary || '',
      });
      const parsed = parseAnalysisJson(response.data);
      setEmailDraft(parsed);
    } catch {
      addToast('Could not generate email draft. Please try again.', 'error');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleToggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        addToast('You can compare up to 3 candidates at a time.', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleExportCsv = () => {
    const rows = historyWithScores.filter(
      (item) => (item.status || 'PENDING') === 'SHORTLISTED'
    );
    if (rows.length === 0) {
      addToast('No shortlisted candidates to export yet.', 'info');
      return;
    }

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'File Name',
      'Job Role',
      'Match Score',
      'Status',
      'Missing Skills',
      'Recruiter Notes',
      'Analyzed At',
    ];
    const csvLines = [
      headers.map(escapeCsv).join(','),
      ...rows.map((item) => {
        const parsedItem = parseAnalysisJson(item.analysisJson);
        const missing = Array.isArray(parsedItem?.missingSkills)
          ? parsedItem.missingSkills.join('; ')
          : '';
        return [
          item.fileName || '',
          item.jobRole || 'General',
          item.itemScore ?? '',
          item.status || 'PENDING',
          missing,
          item.recruiterNotes || '',
          item.createdAt ? new Date(item.createdAt).toLocaleString() : '',
        ]
          .map(escapeCsv)
          .join(',');
      }),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hiresense-shortlist-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    addToast(`Exported ${rows.length} shortlisted candidate(s) to CSV!`, 'success');
  };

  const handleToggleMissingSkill = async (analysisId, skill) => {
    const key = String(analysisId);
    const current = Array.isArray(checkedSkillsMap[key]) ? checkedSkillsMap[key] : [];
    const exists = current.includes(skill);
    const updated = exists
      ? current.filter((s) => s !== skill)
      : [...current, skill];

    setCheckedSkillsMap((prev) => ({ ...prev, [key]: updated }));

    if (selectedId) {
      try {
        await api.put(`/resumes/${selectedId}/checklist`, {
          checkedSkillsJson: JSON.stringify(updated),
        });
      } catch {
        addToast('Could not sync checklist to database.', 'error');
      }
    }
  };

  const handleGetPracticeFeedback = async (idx, questionText) => {
    const answerText = (practiceAnswers[idx] || '').trim();
    if (!answerText) {
      addToast('Please type or speak your answer before requesting feedback.', 'error');
      return;
    }

    setPracticeLoadingIdx(idx);
    try {
      const response = await api.post('/resumes/practice-feedback', {
        question: questionText,
        answer: answerText,
      });
      const feedback = parseAnalysisJson(response.data);
      setPracticeFeedbackMap((prev) => ({ ...prev, [idx]: feedback }));
      addToast('AI feedback ready!', 'success');
    } catch {
      addToast('Could not evaluate answer right now. Please try again.', 'error');
    } finally {
      setPracticeLoadingIdx(null);
    }
  };

  const handleGetPracticeHint = async (idx, questionText) => {
    setPracticeHintLoadingIdx(idx);
    try {
      const response = await api.post('/resumes/practice-hint', {
        question: questionText,
        summary: summary || '',
        strengths: strengths.join(', '),
      });
      const hintData = parseAnalysisJson(response.data);
      setPracticeHintMap((prev) => ({ ...prev, [idx]: hintData }));
      addToast('Hint loaded!', 'info');
    } catch {
      addToast('Could not load hint right now. Please try again.', 'error');
    } finally {
      setPracticeHintLoadingIdx(null);
    }
  };

  const handleRewriteBullet = async () => {
    const draft = bulletInput.trim();
    if (!draft) {
      addToast('Please enter a resume bullet point first.', 'error');
      return;
    }

    setRewriteLoading(true);
    try {
      const response = await api.post('/resumes/rewrite-bullet', {
        bullet: draft,
        targetSkill: targetSkill.trim(),
        jobDescription: selectedJobDescription || jobDescription || '',
      });
      const parsed = parseAnalysisJson(response.data);
      setRewriteResult(parsed);
      addToast('ATS-friendly bullet points ready!', 'success');
    } catch {
      addToast('Could not rewrite bullet point right now. Please try again.', 'error');
    } finally {
      setRewriteLoading(false);
    }
  };

  const handleCopyText = async (text, idx = null) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        textArea.style.top = '-9999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textArea);
        if (!ok) throw new Error('Fallback copy failed');
      }
      if (idx !== null) {
        setCopiedBulletIdx(idx);
        setTimeout(() => setCopiedBulletIdx(null), 1800);
      }
      addToast('Copied to clipboard!', 'success');
    } catch {
      addToast('Could not copy text.', 'error');
    }
  };

  const handleOpenResumePdf = async () => {
    if (!selectedId) return;
    setOpeningPdf(true);
    try {
      const response = await api.get(`/resumes/${selectedId}/file`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (!win) {
        const link = document.createElement('a');
        link.href = url;
        link.download = selectedTitle || 'resume.pdf';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      addToast('Original PDF is not available for this analysis.', 'error');
    } finally {
      setOpeningPdf(false);
    }
  };

  const requestDelete = (item) => {
    setDeleteTarget(item);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);

    try {
      await api.delete(`/resumes/${id}`);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      setCompareIds((prev) => prev.filter((cid) => cid !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
      addToast('Analysis deleted from history.', 'info');
    } catch {
      setError('Could not delete this analysis.');
      addToast('Could not delete this analysis.', 'error');
    }
  };

  const confirmDeleteAll = async () => {
    setDeletingAll(true);
    try {
      await api.delete('/resumes/all');
      setHistory([]);
      setCompareIds([]);
      setCurrentResult(null);
      setSelectedId(null);
      setSelectedTitle('');
      setShowDeleteAllModal(false);
      addToast('All history deleted.', 'info');
    } catch {
      addToast('Could not delete all history. Please try again.', 'error');
    } finally {
      setDeletingAll(false);
    }
  };

  const handleCopyQuestions = async (questionsList) => {
    const text = questionsList.map((q, i) => `${i + 1}. ${q}`).join('\n');
    await handleCopyText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const historyWithScores = history.map((item) => {
    const parsedItem = parseAnalysisJson(item.analysisJson);
    return {
      ...item,
      itemScore: parsedItem?.matchScore,
      parsed: parsedItem,
      jobRole: item.jobRole || 'General',
      status: item.status || 'PENDING',
    };
  });

  const uniqueJobRoles = Array.from(
    new Set(historyWithScores.map((h) => h.jobRole || 'General'))
  );

  const numericScores = historyWithScores
    .map((h) => Number(h.itemScore))
    .filter((n) => !Number.isNaN(n) && n > 0);
  const avgScore = numericScores.length
    ? Math.round(numericScores.reduce((a, b) => a + b, 0) / numericScores.length)
    : 0;
  const topScore = numericScores.length ? Math.max(...numericScores) : 0;

  const sortedByDateDesc = [...historyWithScores].sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  const latestScore =
    sortedByDateDesc.length > 0 ? Number(sortedByDateDesc[0].itemScore) : null;
  const prevScore =
    sortedByDateDesc.length > 1 ? Number(sortedByDateDesc[1].itemScore) : null;
  const scoreDelta =
    latestScore !== null &&
    prevScore !== null &&
    !Number.isNaN(latestScore) &&
    !Number.isNaN(prevScore)
      ? latestScore - prevScore
      : null;

  const filteredAndSortedHistory = historyWithScores
    .filter((item) => {
      const query = searchTerm.trim().toLowerCase();
      if (query) {
        const parsedItem = item.parsed;
        const searchableText = [
          item.fileName || '',
          item.jobRole || '',
          item.recruiterNotes || '',
          item.jobDescription || '',
          parsedItem?.summary || '',
          ...(Array.isArray(parsedItem?.strengths) ? parsedItem.strengths : []),
          ...(Array.isArray(parsedItem?.missingSkills) ? parsedItem.missingSkills : []),
        ]
          .join(' ')
          .toLowerCase();

        const words = query.split(/\s+/);
        const matchesAllWords = words.every((word) => searchableText.includes(word));
        if (!matchesAllWords) return false;
      }

      if (isRecruiter && statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }

      if (isRecruiter && roleFilter !== 'all' && item.jobRole !== roleFilter) {
        return false;
      }

      if (scoreFilter === 'all') return true;
      const tier = getScoreTier(item.itemScore);
      return tier === scoreFilter;
    })
    .sort((a, b) => {
      if (sortBy === 'score-high') {
        return (Number(b.itemScore) || 0) - (Number(a.itemScore) || 0);
      }
      if (sortBy === 'score-low') {
        return (Number(a.itemScore) || 0) - (Number(b.itemScore) || 0);
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

  const shortlistedCount = historyWithScores.filter(
    (h) => h.status === 'SHORTLISTED'
  ).length;

  const comparedCandidates = historyWithScores.filter((h) =>
    compareIds.includes(h.id)
  );

  const matchScore = currentResult?.matchScore;
  const summary = currentResult?.summary;
  const strengths = Array.isArray(currentResult?.strengths) ? currentResult.strengths : [];
  const missingSkills = Array.isArray(currentResult?.missingSkills) ? currentResult.missingSkills : [];
  const questions = Array.isArray(currentResult?.recommendedInterviewQuestions)
    ? currentResult.recommendedInterviewQuestions
    : [];
  const totalTraits = strengths.length + missingSkills.length;
  const strengthPct = totalTraits > 0 ? Math.round((strengths.length / totalTraits) * 100) : 0;

  const checklistKey = String(selectedId || 'latest');
  const checkedSkills = Array.isArray(checkedSkillsMap[checklistKey])
    ? checkedSkillsMap[checklistKey]
    : [];
  const checkedCount = missingSkills.filter((skill) => checkedSkills.includes(skill)).length;
  const checklistPct =
    missingSkills.length > 0 ? Math.round((checkedCount / missingSkills.length) * 100) : 0;

  return (
    <div className="dashboard-wrapper">
      <header className="navbar">
        <h2 className="navbar-brand">HireSense AI</h2>
        <div className="navbar-user">
          <span>{user.fullName || 'User'}</span>
          <span className="role-badge">{user.role || 'CANDIDATE'}</span>
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
          </button>
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={() => navigate('/change-password')}
          >
            Change Password
          </button>
          <button className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <main className="dashboard-content">
        <section className="hero-banner">
          <div className="hero-text">
            <span className="hero-pill">
              {user.role === 'RECRUITER'
                ? 'Recruiter Workspace • AI Shortlisting'
                : 'Candidate Workspace • Career Studio'}
            </span>
            <h1>Welcome back, {user.fullName || 'User'}!</h1>
            <p>
              {user.role === 'RECRUITER'
                ? 'Upload resumes, compare candidates side by side, track shortlisting status, and export reports in seconds.'
                : 'Analyze your resume match score, close skill gaps, rewrite bullets with AI, generate cover letters, and practice interviews.'}
            </p>
          </div>
          <div className="hero-badge-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2l2.4 7.4H22l-6.2 4.5L18.2 21 12 16.5 5.8 21l2.4-7.1L2 9.4h7.6z" />
            </svg>
          </div>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon stat-icon-indigo">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">
                {isRecruiter ? 'Total Screened' : 'Total Analyses'}
              </span>
              <span className="stat-value">{history.length}</span>
              <span className="stat-sub">
                {isRecruiter
                  ? `${shortlistedCount} shortlisted · ${uniqueJobRoles.length} folder(s)`
                  : 'Saved in history'}
              </span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon stat-icon-amber">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Average Match</span>
              <span className="stat-value">{numericScores.length ? `${avgScore}%` : '—'}</span>
              <span className="stat-sub">
                {isRecruiter
                  ? 'Pool benchmark'
                  : scoreDelta !== null
                  ? `${scoreDelta >= 0 ? '+' : ''}${scoreDelta}% latest vs previous run`
                  : 'Upload again to track'}
              </span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon stat-icon-emerald">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                <path d="M4 22h16" />
                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Top Match Score</span>
              <span className="stat-value">{numericScores.length ? `${topScore}%` : '—'}</span>
              <span className="stat-sub">Best fit so far</span>
            </div>
          </div>
        </section>

        {/* Candidate: Score Progress Chart */}
        {!isRecruiter && historyWithScores.length >= 2 && (
          <ScoreProgressChart items={historyWithScores} />
        )}

        <section className="card upload-card">
          <h3>{isRecruiter ? 'Screen Candidate Resume(s)' : 'Analyze Your Resume'}</h3>
          <p className="section-subtitle">
            {isRecruiter
              ? 'Upload one or multiple candidate PDFs, tag them with a Job Role folder, and generate or paste the job description.'
              : 'Upload your resume PDF against a job description to see your match score, skills to add, and practice questions.'}
          </p>
          {error && <div className="error-msg">{error}</div>}

          <form onSubmit={handleAnalyze}>
            {isRecruiter && (
              <div className="form-group">
                <label htmlFor="jobRoleInput">Job Role / Folder Tag (Optional)</label>
                <input
                  id="jobRoleInput"
                  type="text"
                  className="text-input"
                  placeholder="e.g., Java Backend Developer, React Frontend Intern"
                  value={jobRoleInput}
                  onChange={(e) => setJobRoleInput(e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="resumeFile">
                {isRecruiter ? 'Resume PDFs (Single or Bulk)' : 'Resume PDF'}
              </label>
              <input
                ref={fileInputRef}
                id="resumeFile"
                className="hidden-file-input"
                type="file"
                accept=".pdf,application/pdf"
                multiple={isRecruiter}
                onChange={(e) => validateAndSetFiles(e.target.files)}
              />
              <label
                htmlFor="resumeFile"
                className={`custom-dropzone ${files.length > 0 ? 'has-file' : ''} ${isDragging ? 'dragging' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <div className="dropzone-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                </div>
                <span className="dropzone-title">
                  {isDragging
                    ? isRecruiter
                      ? 'Drop your PDF resumes here'
                      : 'Drop your PDF resume here'
                    : files.length > 0
                    ? isRecruiter
                      ? 'Click or drag to add more PDF resumes'
                      : 'Click or drag to change PDF resume'
                    : isRecruiter
                    ? 'Click or drag & drop one or multiple PDFs'
                    : 'Click or drag & drop resume PDF'}
                </span>
                <span className="dropzone-sub">
                  {isRecruiter
                    ? 'PDF format supported (Max 10 MB each)'
                    : 'PDF format supported (Max 10 MB)'}
                </span>
                {files.length === 1 && !isRecruiter && (
                  <span className="file-pill">{files[0].name}</span>
                )}
              </label>

              {isRecruiter && files.length > 0 && (
                <div className="bulk-queue-list">
                  <div className="bulk-queue-header">
                    <span>{files.length} resume(s) queued</span>
                    <button
                      type="button"
                      className="bulk-clear-btn"
                      onClick={() => setFiles([])}
                    >
                      Clear queue
                    </button>
                  </div>
                  <div className="bulk-queue-items">
                    {files.map((f, idx) => (
                      <div className="bulk-queue-chip" key={`${f.name}-${f.size}-${idx}`}>
                        <span className="bulk-chip-name">{f.name}</span>
                        <button
                          type="button"
                          className="bulk-chip-remove"
                          onClick={() => handleRemoveQueuedFile(idx)}
                          aria-label={`Remove ${f.name}`}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="form-group">
              <div className="label-row">
                <label htmlFor="jobDescription">Job Description</label>
                <div className="label-actions">
                  {isRecruiter && (
                    <button
                      type="button"
                      className="ai-jd-btn"
                      onClick={() => setShowJdModal(true)}
                    >
                      Generate JD with AI
                    </button>
                  )}
                  <button
                    type="button"
                    className="sample-jd-btn"
                    onClick={handleUseSampleJD}
                  >
                    Use Sample JD
                  </button>
                </div>
              </div>
              <textarea
                id="jobDescription"
                placeholder="Paste the job description here..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                required
              />
            </div>

            <div className="form-actions">
              <button type="submit" className="primary-btn" disabled={loading}>
                {loading
                  ? bulkProgress.total > 1
                    ? `Analyzing ${bulkProgress.current} of ${bulkProgress.total}...`
                    : 'AI is analyzing...'
                  : files.length > 1
                  ? `Analyze ${files.length} Resumes`
                  : 'Analyze Resume'}
              </button>
              {(files.length > 0 || jobDescription || jobRoleInput) && !loading && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleClearForm}
                >
                  Clear / New Analysis
                </button>
              )}
            </div>
          </form>
        </section>

        {loading && (
          <section className="card scanning-card fade-in-up">
            <div className="scanning-orb" />
            <h4 className="scanning-title">
              {bulkProgress.total > 1
                ? `Analyzing ${bulkProgress.current} of ${bulkProgress.total} resumes`
                : 'HireSense AI is scanning your resume'}
            </h4>
            <p className="scanning-step">
              {bulkProgress.total > 1
                ? `Currently screening: ${bulkProgress.fileName}`
                : SCAN_STEPS[scanStepIdx]}
            </p>
            <div className="scanning-bar-track">
              <div
                className="scanning-bar-fill"
                style={
                  bulkProgress.total > 1
                    ? {
                        width: `${Math.round((bulkProgress.current / bulkProgress.total) * 100)}%`,
                        animation: 'none',
                        transition: 'width 0.35s ease',
                      }
                    : undefined
                }
              />
            </div>
          </section>
        )}

        {!loading && currentResult && (
          <section ref={resultSectionRef} className="card result-card fade-in-up">
            <div className="result-header">
              <div>
                <h3>Analysis Result {selectedTitle ? `— ${selectedTitle}` : ''}</h3>
                {isRecruiter && selectedId && (
                  <span className="role-folder-badge">
                    Folder: {selectedJobRole || 'General'}
                  </span>
                )}
              </div>
              <div className="result-header-actions">
                {!isRecruiter && (
                  <button
                    type="button"
                    className="ai-jd-btn"
                    onClick={handleGenerateCoverLetter}
                  >
                    Generate Cover Letter
                  </button>
                )}
                {isRecruiter && selectedId && (
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={() => {
                      const found = historyWithScores.find((h) => h.id === selectedId);
                      if (found) handleOpenEmailModal(found);
                    }}
                  >
                    Draft Email
                  </button>
                )}
                {selectedId && (
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={handleOpenResumePdf}
                    disabled={openingPdf}
                  >
                    {openingPdf ? 'Opening...' : 'View Resume PDF'}
                  </button>
                )}
                <button type="button" className="print-btn" onClick={() => window.print()}>
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  className="close-result-btn"
                  onClick={() => {
                    setCurrentResult(null);
                    setSelectedId(null);
                    setSelectedTitle('');
                  }}
                >
                  Close ✕
                </button>
              </div>
            </div>

            {(matchScore !== undefined || summary) && (
              <div className="score-banner">
                {matchScore !== undefined && <ScoreRing score={matchScore} />}
                {summary && (
                  <div className="summary-text">
                    <h4>{isRecruiter ? 'Candidate Summary' : 'Resume Summary'}</h4>
                    <p>{summary}</p>
                  </div>
                )}
              </div>
            )}

            {totalTraits > 0 && (
              <div className="ratio-card">
                <div className="ratio-header">
                  <span className="ratio-label-green">
                    Strengths: {strengths.length} ({strengthPct}%)
                  </span>
                  <span className="ratio-label-red">
                    Missing / Gaps: {missingSkills.length} ({100 - strengthPct}%)
                  </span>
                </div>
                <div className="ratio-track">
                  <div
                    className="ratio-fill-green"
                    style={{ width: `${strengthPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Recruiter Private Notes & Folder Tag Editor */}
            {isRecruiter && selectedId && (
              <div className="result-box full-width-box recruiter-notes-box">
                <div className="result-box-header">
                  <h4>Recruiter Notes &amp; Folder Tag</h4>
                  <span className="rewriter-badge">Private</span>
                </div>
                <div className="role-edit-row">
                  <input
                    type="text"
                    className="text-input"
                    style={{ backgroundColor: '#ffffff', color: '#111827' }}
                    placeholder="Folder / Job Role (e.g., Java Backend)"
                    value={selectedJobRole}
                    onChange={(e) => setSelectedJobRole(e.target.value)}
                  />
                  <button
                    type="button"
                    className="copy-btn"
                    disabled={savingRole}
                    onClick={handleSaveJobRole}
                  >
                    {savingRole ? 'Saving...' : 'Update Folder'}
                  </button>
                </div>
                <textarea
                  className="practice-textarea"
                  style={{ backgroundColor: '#ffffff', color: '#111827' }}
                  placeholder="Write private interview notes (e.g., Strong Spring Boot fundamentals, ask about Docker and caching in round 2)..."
                  value={recruiterNotesInput}
                  onChange={(e) => setRecruiterNotesInput(e.target.value)}
                />
                <div className="practice-panel-actions">
                  <button
                    type="button"
                    className="practice-submit-btn"
                    disabled={savingNotes}
                    onClick={handleSaveNotes}
                  >
                    {savingNotes ? 'Saving Notes...' : 'Save Notes'}
                  </button>
                </div>
              </div>
            )}

            {(strengths.length > 0 || missingSkills.length > 0) && (
              <div className="two-col-grid">
                {strengths.length > 0 && (
                  <div className="result-box">
                    <h4>{isRecruiter ? 'Key Strengths' : 'Your Strengths'}</h4>
                    <div className="pill-list">
                      {strengths.map((item, idx) => (
                        <span className="pill pill-green" key={idx}>
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {missingSkills.length > 0 && (
                  <div className="result-box">
                    <div
                      className={`accordion-header ${!isRecruiter ? 'clickable' : ''}`}
                      onClick={() => !isRecruiter && toggleSection('checklist')}
                    >
                      <h4>
                        {isRecruiter
                          ? 'Missing Skills'
                          : 'Missing-Skills Action Checklist'}
                      </h4>
                      {!isRecruiter && (
                        <span className="accordion-arrow">
                          {openSections.checklist ? '▾' : '▸'}
                        </span>
                      )}
                    </div>
                    {isRecruiter ? (
                      <div className="pill-list">
                        {missingSkills.map((item, idx) => (
                          <span className="pill pill-red" key={idx}>
                            {item}
                          </span>
                        ))}
                      </div>
                    ) : (
                      openSections.checklist && (
                        <div className="checklist-container">
                          <div className="checklist-progress-row">
                            <span>
                              {checkedCount} / {missingSkills.length} skills addressed (synced to DB)
                            </span>
                            <span>{checklistPct}%</span>
                          </div>
                          <div className="checklist-bar-track">
                            <div
                              className="checklist-bar-fill"
                              style={{ width: `${checklistPct}%` }}
                            />
                          </div>
                          <div className="checklist-items">
                            {missingSkills.map((skill, idx) => {
                              const isChecked = checkedSkills.includes(skill);
                              return (
                                <label
                                  key={idx}
                                  className={`checklist-item touch-target ${isChecked ? 'checked' : ''}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() =>
                                      handleToggleMissingSkill(checklistKey, skill)
                                    }
                                  />
                                  <span>{skill}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Candidate: AI Bullet-Point Rewriter (Collapsible) */}
            {!isRecruiter && (
              <div className="result-box full-width-box rewriter-box">
                <div
                  className="result-box-header accordion-header clickable"
                  onClick={() => toggleSection('rewriter')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h4>AI Bullet-Point Rewriter</h4>
                    <span className="rewriter-badge">ATS Optimizer</span>
                  </div>
                  <span className="accordion-arrow">
                    {openSections.rewriter ? '▾' : '▸'}
                  </span>
                </div>
                {openSections.rewriter && (
                  <>
                    <p className="rewriter-sub">
                      Pick a missing skill to get a ready-to-edit starter sentence, or paste your own weak resume bullet point—Gemini will rewrite it into 3 stronger, recruiter-ready options.
                    </p>

                    {missingSkills.length > 0 && (
                      <div className="rewriter-skill-chips">
                        <span className="rewriter-chips-label">Target skill:</span>
                        {missingSkills.map((skill, idx) => (
                          <button
                            type="button"
                            key={idx}
                            className={`rewriter-skill-chip touch-target ${targetSkill === skill ? 'selected' : ''}`}
                            onClick={() => {
                              if (targetSkill === skill) {
                                setTargetSkill('');
                              } else {
                                setTargetSkill(skill);
                                if (!bulletInput.trim() || bulletInput.startsWith('Worked with ')) {
                                  setBulletInput(
                                    `Worked with ${skill} to build and maintain application features.`
                                  );
                                }
                              }
                            }}
                          >
                            {skill}
                          </button>
                        ))}
                      </div>
                    )}

                    <textarea
                      className="practice-textarea"
                      placeholder="Write a simple sentence about what you built (e.g., Used Spring Boot to create REST APIs for user login)."
                      value={bulletInput}
                      onChange={(e) => setBulletInput(e.target.value)}
                    />

                    <div className="rewriter-actions">
                      <input
                        type="text"
                        className="rewriter-skill-input"
                        placeholder="Optional skill/keyword (e.g., JWT, Docker)"
                        value={targetSkill}
                        onChange={(e) => setTargetSkill(e.target.value)}
                      />
                      <button
                        type="button"
                        className="practice-submit-btn touch-target"
                        disabled={rewriteLoading}
                        onClick={handleRewriteBullet}
                      >
                        {rewriteLoading ? 'Rewriting...' : 'Rewrite with AI'}
                      </button>
                    </div>

                    {rewriteResult && (
                      <div className="rewriter-results">
                        {rewriteResult.tip && (
                          <div className="rewriter-tip">
                            <strong>Tip:</strong> {rewriteResult.tip}
                          </div>
                        )}
                        {Array.isArray(rewriteResult.rewrites) &&
                          rewriteResult.rewrites.map((option, idx) => (
                            <div className="rewriter-option-card" key={idx}>
                              <p className="rewriter-option-text">{option}</p>
                              <button
                                type="button"
                                className="copy-btn touch-target"
                                onClick={() => handleCopyText(option, idx)}
                              >
                                {copiedBulletIdx === idx ? 'Copied!' : 'Copy'}
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {questions.length > 0 && (
              <div className="result-box full-width-box">
                <div
                  className={`result-box-header ${!isRecruiter ? 'accordion-header clickable' : ''}`}
                  onClick={() => !isRecruiter && toggleSection('questions')}
                >
                  <h4>
                    {isRecruiter
                      ? 'Recommended Interview Questions'
                      : 'Practice Interview Questions'}
                  </h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyQuestions(questions);
                      }}
                    >
                      {copied ? 'Copied!' : 'Copy Questions'}
                    </button>
                    {!isRecruiter && (
                      <span className="accordion-arrow">
                        {openSections.questions ? '▾' : '▸'}
                      </span>
                    )}
                  </div>
                </div>

                {isRecruiter ? (
                  <ol className="question-list">
                    {questions.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ol>
                ) : (
                  openSections.questions && (
                    <div className="practice-question-list">
                      {questions.map((q, idx) => {
                        const isOpen = activePracticeIdx === idx;
                        const feedback = practiceFeedbackMap[idx];
                        const isEvaluating = practiceLoadingIdx === idx;
                        const hintData = practiceHintMap[idx];
                        const isHintLoading = practiceHintLoadingIdx === idx;
                        const sampleAns = sampleAnswerMap[idx];
                        const isSampleLoading = sampleLoadingIdx === idx;
                        const isListening = listeningIdx === idx;

                        return (
                          <div className="practice-item" key={idx}>
                            <div className="practice-item-header">
                              <span className="practice-question-text">
                                <strong>{idx + 1}.</strong> {q}
                              </span>
                              <button
                                type="button"
                                className={`practice-toggle-btn touch-target ${isOpen ? 'active' : ''}`}
                                onClick={() =>
                                  setActivePracticeIdx(isOpen ? null : idx)
                                }
                              >
                                {isOpen ? 'Close' : feedback ? 'View Feedback' : 'Practice'}
                              </button>
                            </div>

                            {isOpen && (
                              <div className="practice-panel">
                                <textarea
                                  className="practice-textarea"
                                  placeholder="Type or use the Speak Answer mic button..."
                                  value={practiceAnswers[idx] || ''}
                                  onChange={(e) =>
                                    setPracticeAnswers((prev) => ({
                                      ...prev,
                                      [idx]: e.target.value,
                                    }))
                                  }
                                />
                                <div className="practice-panel-actions wrap-actions">
                                  <button
                                    type="button"
                                    className={`voice-mic-btn touch-target ${isListening ? 'listening' : ''}`}
                                    onClick={() => handleToggleVoiceInput(idx)}
                                  >
                                    {isListening ? 'Stop Mic ●' : 'Speak Answer'}
                                  </button>
                                  <button
                                    type="button"
                                    className="practice-hint-btn touch-target"
                                    disabled={isHintLoading}
                                    onClick={() => handleGetPracticeHint(idx, q)}
                                  >
                                    {isHintLoading
                                      ? 'Loading hint...'
                                      : hintData
                                      ? 'Refresh Hint'
                                      : 'Get Hint'}
                                  </button>
                                  <button
                                    type="button"
                                    className="sample-toggle-btn touch-target"
                                    disabled={isSampleLoading}
                                    onClick={() => handleToggleSampleAnswer(idx, q)}
                                  >
                                    {isSampleLoading
                                      ? 'Loading...'
                                      : sampleAns
                                      ? 'Hide Sample'
                                      : 'Sample Answer'}
                                  </button>
                                  <button
                                    type="button"
                                    className="practice-submit-btn touch-target"
                                    disabled={isEvaluating}
                                    onClick={() => handleGetPracticeFeedback(idx, q)}
                                  >
                                    {isEvaluating
                                      ? 'Evaluating...'
                                      : feedback
                                      ? 'Re-evaluate Answer'
                                      : 'Get AI Feedback'}
                                  </button>
                                </div>

                                {sampleAns && (
                                  <div className="practice-sample-card">
                                    <div className="hint-heading">
                                      Sample Strong Answer
                                    </div>
                                    <p className="hint-text">{sampleAns}</p>
                                  </div>
                                )}

                                {hintData && (
                                  <div className="practice-hint-card">
                                    <div className="hint-heading">
                                      Hint &amp; Key Points
                                    </div>
                                    {hintData.hint && (
                                      <p className="hint-text">{hintData.hint}</p>
                                    )}
                                    {Array.isArray(hintData.keyPoints) &&
                                      hintData.keyPoints.length > 0 && (
                                        <ul className="hint-points">
                                          {hintData.keyPoints.map((pt, i) => (
                                            <li key={i}>{pt}</li>
                                          ))}
                                        </ul>
                                      )}
                                  </div>
                                )}

                                {feedback && (
                                  <div className="practice-feedback-card">
                                    <div className="feedback-score-row">
                                      <span className="feedback-heading">
                                        AI Coach Feedback
                                      </span>
                                      {feedback.score !== undefined && (
                                        <span
                                          className={`history-score-badge badge-${getScoreTier(
                                            feedback.score
                                          )}`}
                                        >
                                          {feedback.score} / 100
                                        </span>
                                      )}
                                    </div>

                                    {Array.isArray(feedback.strengths) &&
                                      feedback.strengths.length > 0 && (
                                        <div className="feedback-section">
                                          <h5 className="feedback-label-good">
                                            What you did well
                                          </h5>
                                          <ul>
                                            {feedback.strengths.map((s, i) => (
                                              <li key={i}>{s}</li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}

                                    {Array.isArray(feedback.improvements) &&
                                      feedback.improvements.length > 0 && (
                                        <div className="feedback-section">
                                          <h5 className="feedback-label-improve">
                                            What to improve
                                          </h5>
                                          <ul>
                                            {feedback.improvements.map((imp, i) => (
                                              <li key={i}>{imp}</li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}

                                    {feedback.sampleAnswer && (
                                      <div className="feedback-section feedback-sample">
                                        <h5>Sample Strong Answer</h5>
                                        <p>{feedback.sampleAnswer}</p>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )
                )}
              </div>
            )}

            {currentResult.rawText && (
              <div className="result-box full-width-box">
                <h4>Raw Response</h4>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{currentResult.rawText}</p>
              </div>
            )}
          </section>
        )}

        <section className="card history-card">
          <div className="history-header-row">
            <h3>{isRecruiter ? 'Candidate History' : 'My Analysis History'}</h3>
            <div className="history-header-actions">
              {isRecruiter && compareIds.length >= 2 && (
                <button
                  type="button"
                  className="compare-open-btn"
                  onClick={() => setShowCompareModal(true)}
                >
                  Compare ({compareIds.length})
                </button>
              )}
              {isRecruiter && history.length > 0 && (
                <button
                  type="button"
                  className="export-csv-btn"
                  onClick={handleExportCsv}
                >
                  Export Shortlist (CSV)
                </button>
              )}
              {history.length > 0 && (
                <button
                  type="button"
                  className="delete-all-btn"
                  onClick={() => setShowDeleteAllModal(true)}
                >
                  Delete All
                </button>
              )}
            </div>
          </div>

          {historyError && <div className="error-msg">{historyError}</div>}

          {history.length > 0 && (
            <>
              <div className="history-search-mobile-row">
                <input
                  type="search"
                  enterKeyHint="search"
                  className="history-search"
                  placeholder="Search name, role, or skill..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                />
                <button
                  type="button"
                  className="mobile-filter-toggle"
                  onClick={() => setShowFiltersMobile((prev) => !prev)}
                >
                  {showFiltersMobile ? 'Hide Filters' : 'Filters'}
                </button>
              </div>

              <div className={`history-controls ${showFiltersMobile ? 'open' : ''}`}>
                <select
                  className="history-sort"
                  value={scoreFilter}
                  onChange={(e) => setScoreFilter(e.target.value)}
                >
                  <option value="all">All Scores</option>
                  <option value="high">Strong (75%+)</option>
                  <option value="mid">Moderate (50–74%)</option>
                  <option value="low">Low (&lt; 50%)</option>
                </select>
                {isRecruiter && (
                  <select
                    className="history-sort"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="SHORTLISTED">Shortlisted</option>
                    <option value="PENDING">Pending</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                )}
                {isRecruiter && (
                  <select
                    className="history-sort"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                  >
                    <option value="all">All Folders</option>
                    {uniqueJobRoles.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  className="history-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="newest">Newest First</option>
                  <option value="score-high">Highest Score First</option>
                  <option value="score-low">Lowest Score First</option>
                </select>
              </div>
            </>
          )}

          {historyLoading ? (
            <div className="history-list" aria-busy="true" aria-label="Loading history">
              {[1, 2, 3].map((n) => (
                <div key={n} className="skeleton-history-item">
                  <div className="skeleton-text-group">
                    <div className="skeleton skeleton-title" />
                    <div className="skeleton skeleton-meta" />
                  </div>
                  <div className="skeleton skeleton-btn" />
                </div>
              ))}
            </div>
          ) : history.length === 0 ? (
            <p className="empty-state">No resume analyses yet. Upload your first resume above!</p>
          ) : filteredAndSortedHistory.length === 0 ? (
            <p className="empty-state">
              No matching analyses found for the current search or filter.
            </p>
          ) : (
            <div className="history-list">
              {filteredAndSortedHistory.map((item) => {
                const isSelectedForCompare = compareIds.includes(item.id);
                const isActiveViewing = selectedId === item.id;
                return (
                  <div
                    className={`history-item ${isActiveViewing ? 'active-viewing' : ''}`}
                    key={item.id}
                  >
                    <div className="history-info">
                      <div className="history-title-row">
                        {isRecruiter && (
                          <label className="compare-checkbox-label" title="Select to compare (max 3)">
                            <input
                              type="checkbox"
                              checked={isSelectedForCompare}
                              onChange={() => handleToggleCompare(item.id)}
                            />
                            <span className="sr-only">Compare</span>
                          </label>
                        )}
                        <strong>{item.fileName}</strong>
                        {isActiveViewing && (
                          <span className="viewing-badge">Viewing</span>
                        )}
                        {item.itemScore !== undefined && (
                          <span
                            className={`history-score-badge badge-${getScoreTier(item.itemScore)}`}
                          >
                            {item.itemScore} / 100
                          </span>
                        )}
                        {isRecruiter && (
                          <span
                            className={`status-pill status-${(item.status || 'PENDING').toLowerCase()}`}
                          >
                            {item.status || 'PENDING'}
                          </span>
                        )}
                        {isRecruiter && (
                          <span className="role-folder-pill">{item.jobRole}</span>
                        )}
                      </div>
                      <div className="history-meta">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString() : `ID #${item.id}`}
                        {isRecruiter && item.recruiterNotes && (
                          <span className="note-indicator"> · Has Note</span>
                        )}
                      </div>
                    </div>

                    <div className="history-actions">
                      {isRecruiter && (
                        <div className="quick-status-btns">
                          <button
                            type="button"
                            className={`quick-btn quick-shortlist ${item.status === 'SHORTLISTED' ? 'active' : ''}`}
                            disabled={updatingStatusId === item.id}
                            onClick={() => handleStatusChange(item.id, 'SHORTLISTED')}
                          >
                            Shortlist
                          </button>
                          <button
                            type="button"
                            className={`quick-btn quick-reject ${item.status === 'REJECTED' ? 'active' : ''}`}
                            disabled={updatingStatusId === item.id}
                            onClick={() => handleStatusChange(item.id, 'REJECTED')}
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            className="quick-btn quick-email"
                            onClick={() => handleOpenEmailModal(item)}
                          >
                            Email
                          </button>
                        </div>
                      )}
                      <button
                        className={`view-btn ${isActiveViewing ? 'is-viewing' : ''}`}
                        onClick={() => handleView(item)}
                      >
                        {isActiveViewing ? 'Viewing' : 'View'}
                      </button>
                      <button className="delete-btn" onClick={() => requestDelete(item)}>
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* AI Cover Letter Generator Modal (Candidate) */}
      {showCoverLetterModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCoverLetterModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="result-header">
              <h4>AI Cover Letter Generator</h4>
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setShowCoverLetterModal(false)}
              >
                Close
              </button>
            </div>
            {coverLetterLoading ? (
              <p className="empty-state">Drafting a tailored cover letter with Gemini AI...</p>
            ) : coverLetterText ? (
              <>
                <textarea
                  className="practice-textarea cover-letter-textarea"
                  value={coverLetterText}
                  onChange={(e) => setCoverLetterText(e.target.value)}
                />
                <div className="modal-actions">
                  <button
                    type="button"
                    className="copy-btn touch-target"
                    onClick={() => handleCopyText(coverLetterText)}
                  >
                    Copy Text
                  </button>
                  <button
                    type="button"
                    className="primary-btn touch-target"
                    onClick={handleDownloadCoverLetter}
                  >
                    Download (.txt)
                  </button>
                </div>
              </>
            ) : (
              <p className="empty-state">No cover letter available. Please try again.</p>
            )}
          </div>
        </div>
      )}

      {/* AI Job Description Generator Modal */}
      {showJdModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowJdModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <h4>AI Job Description Generator</h4>
            <p className="modal-sub">
              Enter a role title and a few required skills—Gemini will generate a structured JD for you.
            </p>
            <div className="form-group">
              <label htmlFor="jdGenTitle">Job Title</label>
              <input
                id="jdGenTitle"
                type="text"
                className="text-input"
                placeholder="e.g., Java Spring Boot Developer"
                value={jdGenTitle}
                onChange={(e) => setJdGenTitle(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="jdGenSkills">Key Skills (comma separated)</label>
              <input
                id="jdGenSkills"
                type="text"
                className="text-input"
                placeholder="e.g., Java 17, Spring Boot, MySQL, React, Docker"
                value={jdGenSkills}
                onChange={(e) => setJdGenSkills(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="jdGenLevel">Experience Level</label>
              <select
                id="jdGenLevel"
                className="history-sort full-width-select"
                value={jdGenLevel}
                onChange={(e) => setJdGenLevel(e.target.value)}
              >
                <option value="Fresher / Intern (0-1 years)">Fresher / Intern (0-1 years)</option>
                <option value="Junior (1-2 years)">Junior (1-2 years)</option>
                <option value="Mid-Level (2-4 years)">Mid-Level (2-4 years)</option>
                <option value="Senior (5+ years)">Senior (5+ years)</option>
              </select>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setShowJdModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-btn"
                disabled={jdGenerating}
                onClick={handleGenerateJd}
              >
                {jdGenerating ? 'Generating...' : 'Generate JD'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Candidate Comparison Modal */}
      {showCompareModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCompareModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-card modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="result-header">
              <h4>Candidate Comparison ({comparedCandidates.length})</h4>
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setShowCompareModal(false)}
              >
                Close
              </button>
            </div>

            <div className="compare-table-wrapper">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th>Criteria</th>
                    {comparedCandidates.map((c) => (
                      <th key={c.id}>{c.fileName}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Match Score</strong></td>
                    {comparedCandidates.map((c) => (
                      <td key={c.id}>
                        <span className={`history-score-badge badge-${getScoreTier(c.itemScore)}`}>
                          {c.itemScore ?? '—'} / 100
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Status</strong></td>
                    {comparedCandidates.map((c) => (
                      <td key={c.id}>
                        <span className={`status-pill status-${(c.status || 'PENDING').toLowerCase()}`}>
                          {c.status || 'PENDING'}
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Folder / Role</strong></td>
                    {comparedCandidates.map((c) => (
                      <td key={c.id}>{c.jobRole}</td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Strengths</strong></td>
                    {comparedCandidates.map((c) => (
                      <td key={c.id}>
                        <div className="pill-list">
                          {(c.parsed?.strengths || []).map((s, idx) => (
                            <span key={idx} className="pill pill-green">{s}</span>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Missing Skills</strong></td>
                    {comparedCandidates.map((c) => (
                      <td key={c.id}>
                        <div className="pill-list">
                          {(c.parsed?.missingSkills || []).map((m, idx) => (
                            <span key={idx} className="pill pill-red">{m}</span>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Recruiter Notes</strong></td>
                    {comparedCandidates.map((c) => (
                      <td key={c.id}>{c.recruiterNotes || '—'}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="compare-mobile-cards">
              {comparedCandidates.map((c) => (
                <div className="compare-mobile-card" key={c.id}>
                  <div className="compare-mobile-head">
                    <strong>{c.fileName}</strong>
                    <span className={`history-score-badge badge-${getScoreTier(c.itemScore)}`}>
                      {c.itemScore ?? '—'} / 100
                    </span>
                  </div>
                  <p className="compare-mobile-meta">
                    {c.status} · {c.jobRole}
                  </p>
                  <div className="compare-mobile-block">
                    <span className="feedback-label-good">Strengths:</span>
                    <div className="pill-list">
                      {(c.parsed?.strengths || []).map((s, idx) => (
                        <span key={idx} className="pill pill-green">{s}</span>
                      ))}
                    </div>
                  </div>
                  <div className="compare-mobile-block">
                    <span className="feedback-label-improve">Missing:</span>
                    <div className="pill-list">
                      {(c.parsed?.missingSkills || []).map((m, idx) => (
                        <span key={idx} className="pill pill-red">{m}</span>
                      ))}
                    </div>
                  </div>
                  {c.recruiterNotes && (
                    <p className="compare-mobile-note">
                      <strong>Note:</strong> {c.recruiterNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AI Outreach Email Draft Modal */}
      {emailModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setEmailModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="result-header">
              <h4>Outreach Email Draft</h4>
              <div className="email-type-toggle">
                <button
                  type="button"
                  className={`quick-btn ${emailType === 'SHORTLISTED' ? 'active quick-shortlist' : ''}`}
                  onClick={() => emailTargetCandidate && handleOpenEmailModal(emailTargetCandidate, 'SHORTLISTED')}
                >
                  Interview Invite
                </button>
                <button
                  type="button"
                  className={`quick-btn ${emailType === 'REJECTED' ? 'active quick-reject' : ''}`}
                  onClick={() => emailTargetCandidate && handleOpenEmailModal(emailTargetCandidate, 'REJECTED')}
                >
                  Rejection
                </button>
              </div>
            </div>

            {emailLoading ? (
              <p className="empty-state">Generating personalized email with Gemini AI...</p>
            ) : emailDraft ? (
              <div className="email-draft-box">
                <div className="form-group">
                  <div className="label-row">
                    <label>Subject</label>
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={() => handleCopyText(emailDraft.subject || '')}
                    >
                      Copy Subject
                    </button>
                  </div>
                  <input
                    type="text"
                    className="text-input"
                    value={emailDraft.subject || ''}
                    readOnly
                  />
                </div>
                <div className="form-group">
                  <div className="label-row">
                    <label>Body</label>
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={() => handleCopyText(emailDraft.body || '')}
                    >
                      Copy Body
                    </button>
                  </div>
                  <textarea
                    className="practice-textarea email-body-textarea"
                    value={emailDraft.body || ''}
                    readOnly
                  />
                </div>
              </div>
            ) : (
              <p className="empty-state">Could not load draft. Try toggling the button above.</p>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setEmailModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Confirmation Modal */}
      {deleteTarget && (
        <div
          className="modal-backdrop"
          onClick={() => setDeleteTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon-danger" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
            </div>
            <h4>Delete Analysis?</h4>
            <p>
              Are you sure you want to remove <strong>{deleteTarget.fileName}</strong> from your history? This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="modal-delete-btn"
                onClick={confirmDelete}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Confirmation Modal */}
      {showDeleteAllModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowDeleteAllModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon-danger" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
            </div>
            <h4>Delete All History?</h4>
            <p>
              Are you sure you want to delete all <strong>{history.length}</strong> resume analyses? This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setShowDeleteAllModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="modal-delete-btn"
                disabled={deletingAll}
                onClick={confirmDeleteAll}
              >
                {deletingAll ? 'Deleting...' : 'Delete All'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <span>{t.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => removeToast(t.id)}
              aria-label="Close notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Dashboard;