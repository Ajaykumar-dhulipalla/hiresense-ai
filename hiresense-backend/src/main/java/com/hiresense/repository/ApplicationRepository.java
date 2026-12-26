package com.hiresense.repository;

import com.hiresense.entity.Application;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ApplicationRepository extends JpaRepository<Application, Long> {
    List<Application> findByCandidateIdOrderByAppliedAtDesc(Long candidateId);
    List<Application> findByJobIdOrderByAtsMatchScoreDesc(Long jobId);
    boolean existsByCandidateIdAndJobId(Long candidateId, Long jobId);
}