import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import api from '../api/axios';
import './Auth.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getPasswordChecks(pw) {
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /\d/.test(pw),
    special: /[@$!%*?&#^()_+\-={}[\]:;"'<>,./|~`]/.test(pw),
    noSpaces: pw.length > 0 && !/\s/.test(pw),
  };
}

function Register() {
  const navigate = useNavigate();
  const emailInputRef = useRef(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('CANDIDATE');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  // OTP verification state
  const [step, setStep] = useState('register'); // 'register' | 'verify'
  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const pwChecks = getPasswordChecks(password);
  const isPasswordStrong = Object.values(pwChecks).every(Boolean);

  const validate = () => {
    const errs = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errs.fullName = 'Full name is required.';
    } else if (trimmedName.length < 2 || trimmedName.length > 60) {
      errs.fullName = 'Full name must be between 2 and 60 characters.';
    }

    if (!trimmedEmail) {
      errs.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errs.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errs.password = 'Password is required.';
    } else if (!isPasswordStrong) {
      errs.password = 'Please meet all password requirements below.';
    }

    if (!confirmPassword) {
      errs.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errs);

    if (errs.email && emailInputRef.current) {
      emailInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      emailInputRef.current.focus();
    }

    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!validate()) return;

    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const response = await api.post('/auth/register', {
        fullName: fullName.trim(),
        email: normalizedEmail,
        password,
        role,
      });

      if (response.data?.requiresVerification) {
        setPendingEmail(response.data.email || normalizedEmail);
        setStep('verify');
        setInfo(response.data.message || 'Enter the 6-digit code sent to your email.');
      } else if (response.data?.token) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem(
          'user',
          JSON.stringify({
            fullName: response.data.fullName || fullName.trim(),
            email: response.data.email || normalizedEmail,
            role: response.data.role || role,
          })
        );
        navigate('/dashboard');
      } else {
        navigate('/login');
      }
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Registration failed. Please check your details.';

      if (msg.toLowerCase().includes('email')) {
        setFieldErrors((p) => ({ ...p, email: msg }));
        if (emailInputRef.current) {
          emailInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
          emailInputRef.current.focus();
        }
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!otp.trim() || otp.trim().length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/verify-email', {
        email: pendingEmail,
        otp: otp.trim(),
      });

      if (response.data?.token) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem(
          'user',
          JSON.stringify({
            fullName: response.data.fullName || fullName.trim(),
            email: response.data.email || pendingEmail,
            role: response.data.role || role,
          })
        );
        navigate('/dashboard');
      } else {
        navigate('/login');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const response = await api.post('/auth/resend-otp', { email: pendingEmail });
      setInfo(response.data?.message || 'A new verification code has been sent.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not resend code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setLoading(true);
    try {
      if (!credentialResponse?.credential) {
        setError('Google did not return a credential token. Please try again.');
        return;
      }

      const response = await api.post('/auth/google', {
        credential: credentialResponse.credential,
        role,
      });

      localStorage.setItem('token', response.data.token);
      localStorage.setItem(
        'user',
        JSON.stringify({
          fullName: response.data.fullName,
          email: response.data.email,
          role: response.data.role,
        })
      );
      navigate('/dashboard');
    } catch (err) {
      console.error('Google Sign-Up Error:', err);
      const serverMsg = err.response?.data?.message;
      const status = err.response?.status;
      if (serverMsg) {
        setError(serverMsg);
      } else if (status) {
        setError(`Google sign-up failed (HTTP ${status}). Please check Render logs.`);
      } else {
        setError(`Network/CORS error: ${err.message || 'Could not reach server.'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <aside className="auth-hero">
        <div className="auth-brand">
          <div className="auth-brand-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2l2.4 7.4H22l-6.2 4.5L18.2 21 12 16.5 5.8 21l2.4-7.1L2 9.4h7.6z" />
            </svg>
          </div>
          HireSense AI
        </div>

        <div className="auth-hero-body">
          <span className="auth-hero-pill">Free Account • Ready in Seconds</span>
          <h1>One workspace for smarter hiring &amp; job prep.</h1>
          <p>
            Sign up as a Recruiter to shortlist top talent quickly, or as a
            Candidate to strengthen your resume and practice real interviews.
          </p>

          <div className="auth-features">
            <div className="auth-feature-item">
              <span className="auth-feature-dot">✓</span>
              Secure role-based access with JWT authentication
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-dot">✓</span>
              History, progress tracking &amp; PDF reports saved in MySQL
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-dot">✓</span>
              Responsive Light &amp; Dark mode on laptop and mobile
            </div>
          </div>
        </div>
        <div className="auth-hero-footer">© 2026 HireSense AI • Built for smarter hiring</div>
      </aside>

      <main className="auth-form-panel">
        <button
          type="button"
          className="auth-theme-toggle"
          onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        >
          {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
        </button>

        <div className="auth-card">
          {step === 'verify' ? (
            <>
              <h2>Verify your email</h2>
              <p className="auth-subtitle">
                We sent a 6-digit code to <strong>{pendingEmail}</strong>
              </p>

              <form onSubmit={handleVerifyOtp} noValidate>
                <div className="auth-field">
                  <label htmlFor="otp">Verification Code</label>
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    style={{ letterSpacing: '4px', textAlign: 'center', fontSize: '18px' }}
                    required
                  />
                </div>

                {info && (
                  <div style={{ color: '#16a34a', fontSize: '13px', marginBottom: '12px' }}>
                    {info}
                  </div>
                )}
                {error && <div className="auth-error">{error}</div>}

                <button type="submit" className="auth-submit-btn" disabled={loading}>
                  {loading ? 'Verifying...' : 'Verify & Continue'}
                </button>
              </form>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '14px', fontSize: '13px' }}>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={loading}
                  style={{ background: 'none', border: 'none', color: 'var(--primary, #4f46e5)', cursor: 'pointer', fontWeight: 600, padding: 0 }}
                >
                  Resend code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('register');
                    setOtp('');
                    setError('');
                    setInfo('');
                  }}
                  style={{ background: 'none', border: 'none', color: 'inherit', opacity: 0.75, cursor: 'pointer', padding: 0 }}
                >
                  Change email
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>Create your account</h2>
              <p className="auth-subtitle">Start screening or optimizing resumes in seconds</p>

              <form onSubmit={handleSubmit} noValidate>
                <div className="auth-field">
                  <label htmlFor="fullName">Full Name</label>
                  <input
                    id="fullName"
                    type="text"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
                    }}
                    className={fieldErrors.fullName ? 'input-invalid' : ''}
                    autoComplete="name"
                    required
                  />
                  {fieldErrors.fullName && (
                    <span className="field-error-text">{fieldErrors.fullName}</span>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="email">Email Address</label>
                  <input
                    ref={emailInputRef}
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                    }}
                    className={fieldErrors.email ? 'input-invalid' : ''}
                    autoComplete="email"
                    required
                  />
                  {fieldErrors.email && (
                    <span className="field-error-text">{fieldErrors.email}</span>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="password">Password</label>
                  <div className="auth-input-wrap">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Create a strong password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                      }}
                      className={fieldErrors.password ? 'input-invalid' : ''}
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      className="toggle-pw-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span className="field-error-text">{fieldErrors.password}</span>
                  )}

                  {password.length > 0 && (
                    <ul className="pw-checklist" aria-live="polite">
                      <li className={pwChecks.length ? 'met' : ''}>
                        {pwChecks.length ? '✓' : '○'} At least 8 characters
                      </li>
                      <li className={pwChecks.upper ? 'met' : ''}>
                        {pwChecks.upper ? '✓' : '○'} One uppercase letter (A–Z)
                      </li>
                      <li className={pwChecks.lower ? 'met' : ''}>
                        {pwChecks.lower ? '✓' : '○'} One lowercase letter (a–z)
                      </li>
                      <li className={pwChecks.number ? 'met' : ''}>
                        {pwChecks.number ? '✓' : '○'} One number (0–9)
                      </li>
                      <li className={pwChecks.special ? 'met' : ''}>
                        {pwChecks.special ? '✓' : '○'} One special character (@$!%*?&amp;...)
                      </li>
                      <li className={pwChecks.noSpaces ? 'met' : ''}>
                        {pwChecks.noSpaces ? '✓' : '○'} No spaces
                      </li>
                    </ul>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="confirmPassword">Confirm Password</label>
                  <div className="auth-input-wrap">
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (fieldErrors.confirmPassword) {
                          setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                        }
                      }}
                      className={fieldErrors.confirmPassword ? 'input-invalid' : ''}
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      className="toggle-pw-btn"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                    >
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <span className="field-error-text">{fieldErrors.confirmPassword}</span>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="role">I am a...</label>
                  <select
                    id="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="CANDIDATE">Candidate</option>
                    <option value="RECRUITER">Recruiter</option>
                  </select>
                </div>

                {error && <div className="auth-error">{error}</div>}

                <button type="submit" className="auth-submit-btn" disabled={loading}>
                  {loading ? 'Sending code...' : 'Create Account'}
                </button>
              </form>

              <div style={{ display: 'flex', alignItems: 'center', margin: '18px 0', gap: '10px', opacity: 0.65 }}>
                <hr style={{ flex: 1, border: 'none', borderTop: '1px solid currentColor' }} />
                <span style={{ fontSize: '12px', fontWeight: 600 }}>OR</span>
                <hr style={{ flex: 1, border: 'none', borderTop: '1px solid currentColor' }} />
              </div>

              <div className="google-auth-wrapper">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => setError('Google sign-up was cancelled or failed.')}
                  theme={theme === 'dark' ? 'filled_black' : 'outline'}
                  shape="pill"
                  size="large"
                  width="320"
                  text="signup_with"
                />
              </div>

              <p className="auth-switch">
                Already have an account? <Link to="/login">Sign in</Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default Register;