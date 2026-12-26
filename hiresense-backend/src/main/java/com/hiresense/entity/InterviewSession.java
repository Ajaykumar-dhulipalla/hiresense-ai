package com.hiresense.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "interview_sessions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InterviewSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "application_id", nullable = false, unique = true)
    private Application application;

    @Column(columnDefinition = "LONGTEXT")
    private String questionsJson;

    @Column(columnDefinition = "LONGTEXT")
    private String candidateAnswersJson;

    @Column(columnDefinition = "LONGTEXT")
    private String evaluationFeedbackJson;

    private Integer overallInterviewScore;

    private boolean completed;

    @Column(updatable = false)
    private LocalDateTime startedAt;

    private LocalDateTime completedAt;

    @PrePersist
    protected void onCreate() {
        this.startedAt = LocalDateTime.now();
    }
}