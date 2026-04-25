package com.tourism.finance.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.tourism.finance.entity.FinancialReportJob;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ReportJobResponse {
    private String jobId;
    private String status;
    private String reportType;
    private LocalDate startDate;
    private LocalDate endDate;
    private String format;
    private Long reportId;
    private String filePath;
    private String errorMessage;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static ReportJobResponse fromEntity(FinancialReportJob job) {
        return ReportJobResponse.builder()
                .jobId(job.getJobId())
                .status(job.getStatus())
                .reportType(job.getReportType())
                .startDate(job.getStartDate())
                .endDate(job.getEndDate())
                .format(job.getOutputFormat())
                .reportId(job.getReportId())
                .filePath(job.getFilePath())
                .errorMessage(job.getErrorMessage())
                .createdAt(job.getCreatedAt())
                .updatedAt(job.getUpdatedAt())
                .build();
    }
}
