package com.hiresense.controller;

import com.hiresense.entity.ResumeAnalysis;
import com.hiresense.repository.ResumeAnalysisRepository;
import com.hiresense.service.GeminiAiService;
import com.hiresense.service.ResumeParserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/resumes")
@RequiredArgsConstructor
public class ResumeController {

    private static final Set<String> ALLOWED_STATUSES = Set.of("PENDING", "SHORTLISTED", "REJECTED");

    private final ResumeParserService resumeParserService;
    private final GeminiAiService geminiAiService;
    private final ResumeAnalysisRepository resumeAnalysisRepository;

    @PostMapping(value = "/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<String> analyzeResume(
            @RequestParam("file") MultipartFile file,
            @RequestParam("jobDescription") String jobDescription,
            @RequestParam(value = "jobRole", required = false, defaultValue = "General") String jobRole,
            Authentication authentication) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please upload a non-empty PDF resume file.");
        }

        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "resume.pdf";
        boolean isPdf = "application/pdf".equalsIgnoreCase(file.getContentType())
                || fileName.toLowerCase().endsWith(".pdf");
        if (!isPdf) {
            throw new IllegalArgumentException("Only PDF files are supported.");
        }

        if (jobDescription == null || jobDescription.isBlank()) {
            throw new IllegalArgumentException("Job description cannot be empty.");
        }

        byte[] pdfBytes;
        try {
            pdfBytes = file.getBytes();
        } catch (IOException e) {
            throw new RuntimeException("Failed to read uploaded PDF file.", e);
        }

        String resumeText = resumeParserService.extractTextFromPdf(file);
        String aiResult = geminiAiService.analyzeResume(resumeText, jobDescription);

        String userEmail = authentication.getName();
        String cleanRole = (jobRole == null || jobRole.isBlank()) ? "General" : jobRole.trim();

        ResumeAnalysis saved = ResumeAnalysis.builder()
                .userEmail(userEmail)
                .fileName(fileName)
                .jobRole(cleanRole)
                .jobDescription(jobDescription)
                .analysisJson(aiResult)
                .checkedSkillsJson("[]")
                .pdfData(pdfBytes)
                .status("PENDING")
                .build();
        resumeAnalysisRepository.save(saved);

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(aiResult);
    }

    @PostMapping("/practice-feedback")
    public ResponseEntity<String> getPracticeFeedback(@RequestBody Map<String, String> body) {
        String question = body.getOrDefault("question", "").trim();
        String answer = body.getOrDefault("answer", "").trim();

        if (question.isBlank() || answer.isBlank()) {
            throw new IllegalArgumentException("Both question and answer are required.");
        }

        String feedbackJson = geminiAiService.evaluateInterviewAnswer(question, answer);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(feedbackJson);
    }

    @PostMapping("/practice-hint")
    public ResponseEntity<String> getPracticeHint(@RequestBody Map<String, String> body) {
        String question = body.getOrDefault("question", "").trim();
        String summary = body.getOrDefault("summary", "").trim();
        String strengths = body.getOrDefault("strengths", "").trim();

        if (question.isBlank()) {
            throw new IllegalArgumentException("Question is required.");
        }

        String hintJson = geminiAiService.generateInterviewHint(question, summary, strengths);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(hintJson);
    }

    @PostMapping("/sample-answer")
    public ResponseEntity<String> getSampleAnswer(@RequestBody Map<String, String> body) {
        String question = body.getOrDefault("question", "").trim();
        String summary = body.getOrDefault("summary", "").trim();
        String strengths = body.getOrDefault("strengths", "").trim();

        if (question.isBlank()) {
            throw new IllegalArgumentException("Question is required.");
        }

        String sampleJson = geminiAiService.generateSampleAnswer(question, summary, strengths);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(sampleJson);
    }

    @PostMapping("/generate-cover-letter")
    public ResponseEntity<String> generateCoverLetter(@RequestBody Map<String, String> body) {
        String candidateName = body.getOrDefault("candidateName", "Candidate").trim();
        String jobRole = body.getOrDefault("jobRole", "Software Developer").trim();
        String summary = body.getOrDefault("summary", "").trim();
        String strengths = body.getOrDefault("strengths", "").trim();
        String jobDescription = body.getOrDefault("jobDescription", "").trim();

        String letterJson = geminiAiService.generateCoverLetter(
                candidateName, jobRole, summary, strengths, jobDescription
        );
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(letterJson);
    }

    @PostMapping("/rewrite-bullet")
    public ResponseEntity<String> rewriteBullet(@RequestBody Map<String, String> body) {
        String bullet = body.getOrDefault("bullet", "").trim();
        String targetSkill = body.getOrDefault("targetSkill", "").trim();
        String jobDescription = body.getOrDefault("jobDescription", "").trim();

        if (bullet.isBlank()) {
            throw new IllegalArgumentException("Please enter a bullet point or draft to rewrite.");
        }

        String rewriteJson = geminiAiService.rewriteResumeBullet(bullet, targetSkill, jobDescription);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(rewriteJson);
    }

    @PostMapping("/generate-jd")
    public ResponseEntity<String> generateJobDescription(@RequestBody Map<String, String> body) {
        String jobTitle = body.getOrDefault("jobTitle", "").trim();
        String keySkills = body.getOrDefault("keySkills", "").trim();
        String experienceLevel = body.getOrDefault("experienceLevel", "Mid-Level (2-4 years)").trim();

        if (jobTitle.isBlank() || keySkills.isBlank()) {
            throw new IllegalArgumentException("Job title and key skills are required.");
        }

        String jdJson = geminiAiService.generateJobDescription(jobTitle, keySkills, experienceLevel);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(jdJson);
    }

    @PostMapping("/generate-email")
    public ResponseEntity<String> generateOutreachEmail(@RequestBody Map<String, String> body) {
        String candidateName = body.getOrDefault("candidateName", "Candidate").trim();
        String jobRole = body.getOrDefault("jobRole", "Software Engineer").trim();
        String emailType = body.getOrDefault("emailType", "SHORTLISTED").trim().toUpperCase();
        String summary = body.getOrDefault("summary", "").trim();

        String emailJson = geminiAiService.generateOutreachEmail(candidateName, jobRole, emailType, summary);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(emailJson);
    }

    @GetMapping("/history")
    public ResponseEntity<List<ResumeAnalysis>> getHistory(Authentication authentication) {
        String userEmail = authentication.getName();
        return ResponseEntity.ok(
                resumeAnalysisRepository.findByUserEmailOrderByCreatedAtDesc(userEmail)
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<ResumeAnalysis> getAnalysisById(
            @PathVariable Long id,
            Authentication authentication) {
        String userEmail = authentication.getName();
        return resumeAnalysisRepository.findById(id)
                .filter(analysis -> analysis.getUserEmail().equals(userEmail))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<byte[]> getResumePdf(
            @PathVariable Long id,
            Authentication authentication) {
        String userEmail = authentication.getName();
        return resumeAnalysisRepository.findById(id)
                .filter(analysis -> analysis.getUserEmail().equals(userEmail))
                .filter(analysis -> analysis.getPdfData() != null && analysis.getPdfData().length > 0)
                .map(analysis -> {
                    HttpHeaders headers = new HttpHeaders();
                    headers.setContentType(MediaType.APPLICATION_PDF);
                    headers.setContentDisposition(
                            ContentDisposition.inline().filename(analysis.getFileName()).build()
                    );
                    return ResponseEntity.ok()
                            .headers(headers)
                            .body(analysis.getPdfData());
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<ResumeAnalysis> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        String userEmail = authentication.getName();
        String newStatus = body.getOrDefault("status", "").trim().toUpperCase();

        if (!ALLOWED_STATUSES.contains(newStatus)) {
            return ResponseEntity.badRequest().build();
        }

        return resumeAnalysisRepository.findById(id)
                .filter(analysis -> analysis.getUserEmail().equals(userEmail))
                .map(analysis -> {
                    analysis.setStatus(newStatus);
                    ResumeAnalysis updated = resumeAnalysisRepository.save(analysis);
                    return ResponseEntity.ok(updated);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/notes")
    public ResponseEntity<ResumeAnalysis> updateNotes(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        String userEmail = authentication.getName();
        String notes = body.getOrDefault("notes", "").trim();

        return resumeAnalysisRepository.findById(id)
                .filter(analysis -> analysis.getUserEmail().equals(userEmail))
                .map(analysis -> {
                    analysis.setRecruiterNotes(notes);
                    ResumeAnalysis updated = resumeAnalysisRepository.save(analysis);
                    return ResponseEntity.ok(updated);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/checklist")
    public ResponseEntity<ResumeAnalysis> updateChecklist(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        String userEmail = authentication.getName();
        String checkedSkillsJson = body.getOrDefault("checkedSkillsJson", "[]").trim();
        if (checkedSkillsJson.isBlank()) {
            checkedSkillsJson = "[]";
        }

        String finalJson = checkedSkillsJson;
        return resumeAnalysisRepository.findById(id)
                .filter(analysis -> analysis.getUserEmail().equals(userEmail))
                .map(analysis -> {
                    analysis.setCheckedSkillsJson(finalJson);
                    ResumeAnalysis updated = resumeAnalysisRepository.save(analysis);
                    return ResponseEntity.ok(updated);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/role")
    public ResponseEntity<ResumeAnalysis> updateJobRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        String userEmail = authentication.getName();
        String jobRole = body.getOrDefault("jobRole", "General").trim();
        if (jobRole.isBlank()) {
            jobRole = "General";
        }

        String finalRole = jobRole;
        return resumeAnalysisRepository.findById(id)
                .filter(analysis -> analysis.getUserEmail().equals(userEmail))
                .map(analysis -> {
                    analysis.setJobRole(finalRole);
                    ResumeAnalysis updated = resumeAnalysisRepository.save(analysis);
                    return ResponseEntity.ok(updated);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/all")
    public ResponseEntity<Void> deleteAllAnalyses(Authentication authentication) {
        String userEmail = authentication.getName();
        resumeAnalysisRepository.deleteByUserEmail(userEmail);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAnalysis(
            @PathVariable Long id,
            Authentication authentication) {
        String userEmail = authentication.getName();
        return resumeAnalysisRepository.findById(id)
                .filter(analysis -> analysis.getUserEmail().equals(userEmail))
                .map(analysis -> {
                    resumeAnalysisRepository.delete(analysis);
                    return ResponseEntity.noContent().<Void>build();
                })
                .orElse(ResponseEntity.notFound().build());
    }
}