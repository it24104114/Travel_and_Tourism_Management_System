package com.tourism.auth.config;

import com.tourism.auth.entity.User;
import com.tourism.auth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class AuthSeedConfig {

    @Bean
    public CommandLineRunner seedAdminUser(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.auth.seed-admin.enabled:true}") boolean seedEnabled,
            @Value("${app.auth.seed-admin.email:admin@gmail.com}") String adminEmail,
            @Value("${app.auth.seed-admin.password:Admin1234}") String adminPassword,
            @Value("${app.auth.seed-admin.name:System Admin}") String adminName
    ) {
        return args -> {
            if (!seedEnabled) {
                return;
            }

            String normalizedEmail = adminEmail.trim().toLowerCase();
            if (normalizedEmail.isBlank()) {
                return;
            }

            User admin = userRepository.findByEmail(normalizedEmail).orElseGet(User::new);
            admin.setEmail(normalizedEmail);
            admin.setPassword(passwordEncoder.encode(adminPassword));
            admin.setName(adminName == null || adminName.isBlank() ? "System Admin" : adminName.trim());
            admin.setRole("ADMIN");
            admin.setAccountStatus("ACTIVE");
            userRepository.save(admin);
        };
    }
}
