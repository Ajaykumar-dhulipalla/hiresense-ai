package com.hiresense.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.List;
import java.util.Map;

@Service
public class GeminiAiService {

    @Value("${spring.ai.google.genai.api-key:}")
    private String apiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent}")
    private String apiUrl;

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public GeminiAiService() {
        this.restClient = RestClient.create();
        this.objectMapper = new ObjectMapper();
    }

    public String analyzeResume(String resumeText, String jobDescription) {
        String prompt = """
                You are an expert technical recruiter and ATS analyzer for HireSense.
                Compare the following candidate resume strictly against the provided job description.
                Respond ONLY with raw valid JSON (no markdown, no backticks) using these exact keys:
                - matchScore (integer 0 to 100)
                - summary (short string, 1-2 sentences)
                - strengths (array of concise strings for skills/experience from the JD that appear in the resume)
                - missingSkills (array of concise strings ONLY for skills or requirements explicitly mentioned in the Job Description that are missing from the resume. Do NOT invent or assume extra skills not written in the Job Description. If the candidate matches everything in the JD, return an empty array [])
                - recommendedInterviewQuestions (array of 5 concise strings tailored to the JD and resume)

                Job Description:
                %s

                Candidate Resume:
                %s
                """.formatted(jobDescription, resumeText);

        return callGeminiJson(prompt);
    }

    public String evaluateInterviewAnswer(String question, String answer) {
        String prompt = """
                You are a supportive technical interview coach for HireSense AI.
                Evaluate the candidate's answer to the following interview question.
                Respond ONLY with raw valid JSON (no markdown, no backticks) using these exact keys:
                - score (integer 0 to 100)
                - strengths (array of 1 to 3 concise strings explaining what the candidate did well)
                - improvements (array of 1 to 3 concise strings explaining what could be improved or added)
                - sampleAnswer (string, a clear and concise strong sample answer in 3-5 sentences)

                Interview Question:
                %s

                Candidate Answer:
                %s
                """.formatted(question, answer);

        return callGeminiJson(prompt);
    }

    public String generateInterviewHint(String question, String summary, String strengths) {
        String prompt = """
                You are a supportive technical interview coach for HireSense AI.
                The candidate wants a quick hint before writing their own answer to the interview question below.
                Use their resume summary and strengths to make the hint relevant to them.
                Respond ONLY with raw valid JSON (no markdown, no backticks) using these exact keys:
                - hint (string, 1-2 sentences giving a clear direction or structure to start)
                - keyPoints (array of 3 concise bullet strings suggesting specific topics/details they should mention)

                Interview Question:
                %s

                Candidate Summary:
                %s

                Candidate Strengths:
                %s
                """.formatted(question, summary, strengths);

        return callGeminiJson(prompt);
    }

    public String generateSampleAnswer(String question, String summary, String strengths) {
        String prompt = """
                You are an expert technical interview coach for HireSense AI.
                Write a clear, confident, strong model answer to the interview question below tailored to the candidate's background.
                Respond ONLY with raw valid JSON (no markdown, no backticks) using these exact keys:
                - sampleAnswer (string, 3-6 concise sentences written in first person as a strong candidate answer)

                Interview Question:
                %s

                Candidate Summary:
                %s

                Candidate Strengths:
                %s
                """.formatted(question, summary, strengths);

        return callGeminiJson(prompt);
    }

    public String generateCoverLetter(String candidateName, String jobRole, String summary, String strengths, String jobDescription) {
        String prompt = """
                You are an expert career coach and technical writer for HireSense AI.
                Write a tailored, professional, enthusiastic cover letter for the candidate applying to the job below.
                Keep it concise (3-4 short paragraphs) and avoid robotic cliches. Use plain text with clean line breaks and placeholders like [Company Name] or [Date] where needed.
                Respond ONLY with raw valid JSON (no markdown, no backticks) using these exact keys:
                - coverLetter (string, full plain text cover letter)

                Candidate Name:
                %s

                Target Job Role:
                %s

                Candidate Summary:
                %s

                Candidate Strengths:
                %s

                Job Description:
                %s
                """.formatted(candidateName, jobRole, summary, strengths, jobDescription);

        return callGeminiJson(prompt);
    }

    public String rewriteResumeBullet(String bulletText, String targetSkill, String jobDescription) {
        String prompt = """
                You are an expert technical resume writer and ATS optimization coach for HireSense AI.
                Rewrite the candidate's resume bullet point to be stronger, more impactful, action-verb driven, and ATS-friendly.
                If a target skill or job description is provided, naturally weave in relevant keywords without inventing fake metrics or false experience (use placeholders like [X%%] only if a metric would help).
                Respond ONLY with raw valid JSON (no markdown, no backticks) using these exact keys:
                - rewrites (array of 3 distinct, strong rewritten bullet point strings)
                - tip (string, 1 concise sentence explaining what made these versions stronger)

                Original Bullet Point / Draft:
                %s

                Target Skill to Highlight (optional):
                %s

                Job Description Context (optional):
                %s
                """.formatted(bulletText, targetSkill, jobDescription);

        return callGeminiJson(prompt);
    }

    public String generateJobDescription(String jobTitle, String keySkills, String experienceLevel) {
        String prompt = """
                You are an expert technical recruiter for HireSense AI.
                Generate a clean, structured, industry-standard Job Description using the details below.
                Respond ONLY with raw valid JSON (no markdown, no backticks) using these exact keys:
                - jobDescription (string, formatted cleanly with sections: Role, Overview, Responsibilities, Required Skills, and Nice to Have)

                Job Title:
                %s

                Key Skills:
                %s

                Experience Level:
                %s
                """.formatted(jobTitle, keySkills, experienceLevel);

        return callGeminiJson(prompt);
    }

    public String generateOutreachEmail(String candidateName, String jobRole, String emailType, String summary) {
        String prompt = """
                You are an expert technical recruiter for HireSense AI.
                Write a polite, clear, professional outreach email to the candidate based on the details below.
                If emailType is SHORTLISTED, write an interview invitation email.
                If emailType is REJECTED, write a respectful rejection email encouraging future applications.
                Respond ONLY with raw valid JSON (no markdown, no backticks) using these exact keys:
                - subject (concise email subject line string)
                - body (plain text email body string with clean line breaks and placeholders like [Date/Time] or [Your Name])

                Candidate Name / File:
                %s

                Job Role:
                %s

                Email Type:
                %s

                Candidate Summary Context:
                %s
                """.formatted(candidateName, jobRole, emailType, summary);

        return callGeminiJson(prompt);
    }

    private String callGeminiJson(String prompt) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("Gemini API key is missing. Set 'spring.ai.google.genai.api-key' in application.properties.");
        }

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(
                                Map.of("text", prompt)
                        ))
                ),
                "generationConfig", Map.of(
                        "maxOutputTokens", 2048,
                        "temperature", 0.3,
                        "responseMimeType", "application/json"
                )
        );

        String rawResponse = null;
        int maxAttempts = 3;

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                rawResponse = restClient.post()
                        .uri(apiUrl)
                        .header("x-goog-api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(requestBody)
                        .retrieve()
                        .body(String.class);
                break;
            } catch (RestClientResponseException ex) {
                int status = ex.getStatusCode().value();
                boolean isTemporary = (status == 504 || status == 503 || status == 502 || status == 429);

                if (isTemporary && attempt < maxAttempts) {
                    try {
                        Thread.sleep(2000L * attempt);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw new RuntimeException("Retry interrupted while calling Gemini AI.", ie);
                    }
                    continue;
                }

                throw new RuntimeException(
                        "Gemini AI request failed with status " + status + ". Please try again later.", ex);
            }
        }

        return extractCleanJson(rawResponse);
    }

    private String extractCleanJson(String rawResponse) {
        try {
            if (rawResponse == null || rawResponse.isBlank()) {
                throw new RuntimeException("Gemini AI returned an empty response.");
            }

            JsonNode root = objectMapper.readTree(rawResponse);
            JsonNode candidate = root.path("candidates").path(0);

            String finishReason = candidate.path("finishReason").asText("");
            if ("MAX_TOKENS".equalsIgnoreCase(finishReason)) {
                throw new RuntimeException("Gemini AI response was truncated (MAX_TOKENS). Try a shorter prompt or higher token limit.");
            }

            String text = candidate
                    .path("content")
                    .path("parts")
                    .path(0)
                    .path("text")
                    .asText("");

            if (text.isBlank()) {
                throw new RuntimeException("Gemini AI returned no analysis text.");
            }

            text = text.trim();
            if (text.startsWith("```json")) {
                text = text.substring(7);
            } else if (text.startsWith("```")) {
                text = text.substring(3);
            }
            if (text.endsWith("```")) {
                text = text.substring(0, text.length() - 3);
            }

            text = text.trim();
            objectMapper.readTree(text);
            return text;
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse Gemini AI response.", e);
        }
    }
}