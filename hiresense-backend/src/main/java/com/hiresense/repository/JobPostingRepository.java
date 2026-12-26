package com.hiresense.repository;

import com.hiresense.entity.JobPosting;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface JobPostingRepository extends JpaRepository<JobPosting, Long> {
    List<JobPosting> findByRecruiterIdOrderByPostedAtDesc(Long recruiterId);
}