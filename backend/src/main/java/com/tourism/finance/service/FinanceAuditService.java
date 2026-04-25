package com.tourism.finance.service;

import com.tourism.auth.entity.AuditLog;
import com.tourism.auth.repository.AuditLogRepository;
import com.tourism.auth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class FinanceAuditService {

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private UserRepository userRepository;

    public void logFinanceAction(String action) {
        Long actorId = resolveActorId();
        if (actorId == null) {
            return;
        }

        try {
            AuditLog log = new AuditLog();
            log.setUserId(actorId);
            log.setAction(action);
            auditLogRepository.save(log);
        } catch (Exception ignored) {
            // Audit failures must never block core finance flows.
        }
    }

    private Long resolveActorId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null) {
            return null;
        }
        Object details = authentication.getDetails();
        if (details instanceof Long userId && userRepository.existsById(userId)) {
            return userId;
        }
        return null;
    }
}
