package com.tourism.finance.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.tourism.finance.entity.Revenue;

@Repository
public interface RevenueRepository extends JpaRepository<Revenue, Long> {
    List<Revenue> findBySource(String source);

    @Query("SELECT COALESCE(SUM(r.amount), 0.0) FROM Revenue r WHERE r.revenueDate BETWEEN :startDate AND :endDate")
    Double sumAmountBetween(@Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);
}
