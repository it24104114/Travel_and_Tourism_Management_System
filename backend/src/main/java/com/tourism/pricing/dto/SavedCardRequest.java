package com.tourism.pricing.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class SavedCardRequest {

    @NotNull
    private Long userId;

    @NotBlank
    private String cardName;

    @NotBlank
    @Pattern(regexp = "^\\d{4}$", message = "cardNumberLast4 must contain exactly 4 digits")
    private String cardNumberLast4;

    @NotBlank
    @Pattern(regexp = "^(0[1-9]|1[0-2])\\/[0-9]{2}$", message = "expiryDate must use MM/YY format")
    private String expiryDate;

    @Size(min = 3, max = 4)
    private String cvv;

    @NotBlank
    private String cardType;

    private String brandColor;
    private Boolean isDefault;
}
