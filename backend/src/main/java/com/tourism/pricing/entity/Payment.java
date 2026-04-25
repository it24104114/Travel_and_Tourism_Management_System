package com.tourism.pricing.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "payments")
@Data
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long paymentId;

    @Column(nullable = false)
    private Long userId;

    private Long packageId;
    private Long bookingId;

    @Column(nullable = false)
    private Double amount;

    private String paymentMethod; // CARD, WALLET, CASH
    private String paymentStatus = "PENDING";
    @Column(name = "idempotency_key")
    private String idempotencyKey;
    private String currency = "LKR";
    private LocalDateTime transactionDate;

    @PrePersist
    public void prePersist() {
        this.transactionDate = LocalDateTime.now();
    }
}
