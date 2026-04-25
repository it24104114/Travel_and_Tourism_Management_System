package com.tourism.finance.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tourism.finance.dto.CreateReportJobRequest;
import com.tourism.finance.dto.ReportJobResponse;
import com.tourism.finance.entity.FinancialReport;
import com.tourism.finance.entity.FinancialReportJob;
import com.tourism.finance.repository.FinancialReportJobRepository;

@Service
public class FinancialReportJobService {

    @Autowired
    private FinancialReportJobRepository reportJobRepository;

    @Autowired
    private FinanceService financeService;

    @Autowired
    private FinancialReportExportService reportExportService;

    @Autowired
    private FinanceAuditService auditService;

    @Value("${finance.reports.auto.enabled:false}")
    private boolean autoReportsEnabled;

    @Transactional
    public ReportJobResponse createJob(CreateReportJobRequest request) {
        if (request.getStartDate().isAfter(request.getEndDate())) {
            throw new IllegalArgumentException("startDate cannot be after endDate");
        }

        FinancialReportJob job = new FinancialReportJob();
        job.setJobId(UUID.randomUUID().toString());
        job.setStatus("QUEUED");
        job.setReportType(request.getReportType());
        job.setStartDate(request.getStartDate());
        job.setEndDate(request.getEndDate());
        job.setGeneratedBy(request.getGeneratedBy());
        job.setOutputFormat(request.getFormat().toLowerCase());

        reportJobRepository.save(job);
        processJobAsync(job.getJobId());

        auditService.logFinanceAction("REPORT_JOB_CREATED jobId=" + job.getJobId());
        return ReportJobResponse.fromEntity(job);
    }

    public ReportJobResponse getJob(String jobId) {
        FinancialReportJob job = reportJobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("Report job not found"));
        return ReportJobResponse.fromEntity(job);
    }

    public List<ReportJobResponse> listLatestJobs() {
        return reportJobRepository.findTop20ByOrderByCreatedAtDesc().stream()
                .map(ReportJobResponse::fromEntity)
                .toList();
    }

    public ResponseEntity<Resource> downloadJobOutput(String jobId) {
        FinancialReportJob job = reportJobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("Report job not found"));

        if (!"COMPLETED".equalsIgnoreCase(job.getStatus()) || job.getFilePath() == null || job.getFilePath().isBlank()) {
            throw new IllegalStateException("Report output is not ready");
        }

        try {
            Path path = Path.of(job.getFilePath());
            byte[] content = Files.readAllBytes(path);
            String fileName = path.getFileName().toString();
            MediaType mediaType = fileName.endsWith(".pdf")
                    ? MediaType.APPLICATION_PDF
                    : MediaType.parseMediaType("text/csv");

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fileName + "\"")
                    .contentType(mediaType)
                    .contentLength(content.length)
                    .body(new ByteArrayResource(content));
        } catch (IOException ex) {
            throw new RuntimeException("Failed to read report artifact", ex);
        }
    }

    @Async("financeTaskExecutor")
    @Transactional
    public void processJobAsync(String jobId) {
        FinancialReportJob job = reportJobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("Report job not found"));

        try {
            job.setStatus("IN_PROGRESS");
            job.setErrorMessage(null);
            reportJobRepository.save(job);

            FinancialReport report = new FinancialReport();
            report.setReportType(job.getReportType());
            report.setStartDate(job.getStartDate());
            report.setEndDate(job.getEndDate());
            report.setGeneratedBy(job.getGeneratedBy());

            FinancialReport savedReport = financeService.generateReport(report);
            String artifactPath = reportExportService.export(savedReport, job.getOutputFormat());

            job.setReportId(savedReport.getReportId());
            job.setFilePath(artifactPath);
            job.setStatus("COMPLETED");
            reportJobRepository.save(job);

            auditService.logFinanceAction("REPORT_JOB_COMPLETED jobId=" + jobId + " reportId=" + savedReport.getReportId());
        } catch (Exception ex) {
            job.setStatus("FAILED");
            job.setErrorMessage(ex.getMessage());
            reportJobRepository.save(job);
            auditService.logFinanceAction("REPORT_JOB_FAILED jobId=" + jobId);
        }
    }

    @Scheduled(cron = "${finance.reports.auto.cron:0 0 2 * * *}")
    public void scheduleDailyAutoReport() {
        if (!autoReportsEnabled) {
            return;
        }

        LocalDate now = LocalDate.now();
        LocalDate start = now.minusDays(1);
        LocalDate end = now.minusDays(1);

        CreateReportJobRequest req = new CreateReportJobRequest();
        req.setReportType("DAILY");
        req.setStartDate(start);
        req.setEndDate(end);
        req.setGeneratedBy("SYSTEM");
        req.setFormat("csv");

        createJob(req);
    }
}
