package com.tourism.pricing.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import lombok.Data;

@Data
public class ProcessPaymentRequest {

    @NotNull
    private Long userId;

    private Long packageId;
    private Long bookingId;

    @NotNull
    @Positive
    private Double amount;

    @NotBlank
    private String paymentMethod;

    @Pattern(regexp = "^[A-Z]{3}$", message = "currency must be a 3-letter code")
    private String currency;
}
