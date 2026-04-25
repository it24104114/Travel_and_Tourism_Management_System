package com.tourism.finance.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.tourism.finance.entity.FinancialReportJob;

@Repository
public interface FinancialReportJobRepository extends JpaRepository<FinancialReportJob, String> {
    List<FinancialReportJob> findTop20ByOrderByCreatedAtDesc();
}
