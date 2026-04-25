package com.tourism.pricing.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.tourism.pricing.entity.Payment;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByUserId(Long userId);
    List<Payment> findByPaymentStatus(String status);
    List<Payment> findByBookingId(Long bookingId);
    Optional<Payment> findByIdempotencyKey(String idempotencyKey);
}
