package com.hiresense.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonRawValue;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "resume_analyses")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ResumeAnalysis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String userEmail;

    @Column(nullable = false)
    private String fileName;

    @Column(length = 120)
    private String jobRole;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String jobDescription;

    @JsonRawValue
    @Column(columnDefinition = "TEXT", nullable = false)
    private String analysisJson;

    @Column(columnDefinition = "TEXT")
    private String recruiterNotes;

    @Column(columnDefinition = "TEXT")
    private String checkedSkillsJson;

    @JsonIgnore
    @Lob
    @Basic(fetch = FetchType.LAZY)
    @Column(columnDefinition = "LONGBLOB")
    private byte[] pdfData;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "PENDING";
        }
        if (this.jobRole == null || this.jobRole.isBlank()) {
            this.jobRole = "General";
        }
        if (this.checkedSkillsJson == null || this.checkedSkillsJson.isBlank()) {
            this.checkedSkillsJson = "[]";
        }
    }
}