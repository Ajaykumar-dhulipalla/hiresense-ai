package com.hiresense.repository;

import com.hiresense.entity.ResumeAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface ResumeAnalysisRepository extends JpaRepository<ResumeAnalysis, Long> {

    List<ResumeAnalysis> findByUserEmailOrderByCreatedAtDesc(String userEmail);

    @Transactional
    void deleteByUserEmail(String userEmail);
}