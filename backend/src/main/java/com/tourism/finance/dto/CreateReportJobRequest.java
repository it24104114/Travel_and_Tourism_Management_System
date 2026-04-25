package com.tourism.finance.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class CreateReportJobRequest {

    @NotBlank
    private String reportType;

    @NotNull
    private LocalDate startDate;

    @NotNull
    private LocalDate endDate;

    @NotBlank
    private String generatedBy;

    @NotBlank
    @Pattern(regexp = "^(?i)(csv|pdf)$", message = "format must be csv or pdf")
    private String format;
}
