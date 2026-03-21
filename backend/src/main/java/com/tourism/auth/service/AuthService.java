package com.tourism.auth.service;

import com.tourism.auth.dto.LoginRequest;
import com.tourism.auth.dto.LoginResponse;
import com.tourism.auth.dto.RegisterRequest;
import com.tourism.auth.entity.*;
import com.tourism.auth.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@SuppressWarnings("null")
public class AuthService {

    @Autowired
    private UserRepository userRepo;
    @Autowired
    private SessionRepository sessionRepo;
    @Autowired
    private AuditLogRepository auditRepo;
    @Autowired
    private PasswordResetRepository pwdResetRepo;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private JwtUtil jwtUtil;

    public LoginResponse register(RegisterRequest req) {
        if (userRepo.existsByEmail(req.getEmail())) {
            throw new RuntimeException("Email already registered");
        }
        User user = new User();
        user.setEmail(req.getEmail());
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setName(req.getFullName());
        user.setRole(req.getRole() != null ? req.getRole() : "TRAVELER");
        user.setAccountStatus("ACTIVE");
        user = userRepo.save(user);

        log(user.getUserId(), "REGISTER");
        return buildToken(user);
    }

    public LoginResponse login(LoginRequest req) {
        User user = userRepo.findByEmail(req.getEmail())
                .orElseThrow(() -> new RuntimeException("Invalid email or password"));
        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new RuntimeException("Invalid email or password");
        }
        if (!"ACTIVE".equals(user.getAccountStatus())) {
            throw new RuntimeException("Account is " + user.getAccountStatus());
        }
        log(user.getUserId(), "LOGIN");
        return buildToken(user);
    }

    public void logout(Long userId) {
        if (userId != null) {
            sessionRepo.deleteByUserId(userId);
            log(userId, "LOGOUT");
        }
    }

    public String requestPasswordReset(String email) {
        User user = userRepo.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Email not found"));
        PasswordReset reset = new PasswordReset();
        reset.setUserId(user.getUserId());
        reset.setResetToken(UUID.randomUUID().toString());
        pwdResetRepo.save(reset);
        return reset.getResetToken(); // In real app: send via email
    }

    public void resetPassword(String token, String newPassword) {
        PasswordReset reset = pwdResetRepo.findByResetToken(token)
                .orElseThrow(() -> new RuntimeException("Invalid token"));
        if (reset.isUsed())
            throw new RuntimeException("Token already used");
        User user = userRepo.findById(reset.getUserId() != null ? reset.getUserId() : 0L)
                .orElseThrow(() -> new RuntimeException("User not found"));
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepo.save(user);
        reset.setUsed(true);
        pwdResetRepo.save(reset);
    }

    private LoginResponse buildToken(User user) {
        String token = jwtUtil.generateToken(user.getEmail(), user.getRole(), user.getUserId());
        Session session = new Session();
        session.setUserId(user.getUserId());
        session.setToken(token);
        sessionRepo.save(session);
        return new LoginResponse(token, user.getUserId(), user.getEmail(), user.getName(), user.getRole());
    }

    private void log(Long userId, String action) {
        if (userId == null)
            return;
        AuditLog l = new AuditLog();
        l.setUserId(userId);
        l.setAction(action);
        auditRepo.save(l);
    }

    public List<User> getAllUsers() {
        return userRepo.findAll().stream().filter(u -> !"DELETED".equals(u.getAccountStatus()))
                .collect(java.util.stream.Collectors.toList());
    }

    public Optional<User> getUserById(Long id) {
        return id == null ? Optional.empty() : userRepo.findById(id);
    }

    public Optional<User> getUserByEmail(String email) {
        return email == null ? Optional.empty() : userRepo.findByEmail(email);
    }

    public List<User> getUsersByRole(String role) {
        return role == null ? List.of() : userRepo.findByRole(role);
    }

    public User updateUser(Long id, User updated) {
        if (id == null)
            throw new RuntimeException("Not found");
        User user = userRepo.findById(id).orElseThrow(() -> new RuntimeException("Not found"));
        if (updated.getName() != null)
            user.setName(updated.getName());
        if (updated.getAccountStatus() != null)
            user.setAccountStatus(updated.getAccountStatus());
        if (updated.getRole() != null)
            user.setRole(updated.getRole());
        return userRepo.save(user);
    }

    public void deleteUser(Long id) {
        if (id == null)
            throw new RuntimeException("User not found");
        User user = userRepo.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
        user.setAccountStatus("DELETED");
        userRepo.save(user);
    }

    public List<AuditLog> getAuditLogs(Long userId) {
        return userId == null ? List.of() : auditRepo.findByUserIdOrderByActionTimeDesc(userId);
    }

    /**
     * Adds star points to a traveler and auto-recalculates their member tier.
     * Tiers: BRONZE (0+), SILVER (5000+), GOLD (10000+), PLATINUM (20000+)
     */
    public User addStarPoints(Long userId, Integer points) {
        if (userId == null)
            throw new RuntimeException("User not found");
        User user = userRepo.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        int current = user.getStarPoints() == null ? 0 : user.getStarPoints();
        int updated = current + points;
        user.setStarPoints(updated);

        // Calculate new tier but prevent downgrades
        String newTier = calculateTier(updated);
        if (getTierWeight(newTier) > getTierWeight(user.getMemberTier())) {
            user.setMemberTier(newTier);
        }

        return userRepo.save(user);
    }

    /**
     * Deducts points from a user for redemptions without downgrading their lifetime
     * status.
     */
    public User redeemStarPoints(Long userId, Integer points) {
        if (userId == null)
            throw new RuntimeException("User not found");
        User user = userRepo.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        int current = user.getStarPoints() == null ? 0 : user.getStarPoints();
        if (current < points) {
            throw new RuntimeException("Not enough star points for redemption.");
        }
        user.setStarPoints(current - points);
        // We explicitly DO NOT recalculate the tier to prevent downgrading PLATINUM
        // members
        return userRepo.save(user);
    }

    public static String calculateTier(int points) {
        if (points >= 20000)
            return "PLATINUM";
        if (points >= 10000)
            return "GOLD";
        if (points >= 5000)
            return "SILVER";
        return "BRONZE";
    }

    private int getTierWeight(String tier) {
        if ("PLATINUM".equals(tier))
            return 4;
        if ("GOLD".equals(tier))
            return 3;
        if ("SILVER".equals(tier))
            return 2;
        return 1; // BRONZE
    }
}
