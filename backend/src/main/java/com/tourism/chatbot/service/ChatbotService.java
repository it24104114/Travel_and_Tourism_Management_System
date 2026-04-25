package com.tourism.chatbot.service;

import com.tourism.chatbot.dto.ChatMessageRequest;
import com.tourism.chatbot.dto.ChatMessageResponse;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class ChatbotService {

    private final JdbcTemplate jdbcTemplate;

    public ChatbotService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public ChatMessageResponse saveMessage(ChatMessageRequest request) {
        ensureChatTable();

        String sessionId = sanitizeText(request.getSessionId(), 120);
        Long userId = request.getUserId();
        String sender = normalizeSender(request.getSender());
        String intent = sanitizeText(request.getIntent(), 80);
        String message = sanitizeText(request.getMessage(), 2000);

        LocalDateTime createdAt = LocalDateTime.now();

        String sql = """
                INSERT INTO chat_messages (session_id, user_id, sender, intent, message, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                RETURNING message_id
                """;

        Long messageId = jdbcTemplate.queryForObject(
                sql,
                Long.class,
                sessionId,
                userId,
                sender,
                intent,
                message,
                Timestamp.valueOf(createdAt)
        );

        ChatMessageResponse response = new ChatMessageResponse();
        response.setMessageId(messageId);
        response.setSessionId(sessionId);
        response.setUserId(userId);
        response.setSender(sender);
        response.setIntent(intent);
        response.setMessage(message);
        response.setCreatedAt(createdAt);
        return response;
    }

    public List<ChatMessageResponse> getMessages(String sessionId, Long userId) {
        ensureChatTable();

        String cleanedSessionId = sessionId.trim();
        RowMapper<ChatMessageResponse> rowMapper = this::mapRow;

        if (userId == null) {
            return jdbcTemplate.query(
                    """
                    SELECT message_id, session_id, user_id, sender, intent, message, created_at
                    FROM chat_messages
                    WHERE session_id = ?
                    ORDER BY created_at ASC, message_id ASC
                    """,
                    rowMapper,
                    cleanedSessionId
            );
        }

        return jdbcTemplate.query(
                """
                SELECT message_id, session_id, user_id, sender, intent, message, created_at
                FROM chat_messages
                WHERE session_id = ? AND user_id = ?
                ORDER BY created_at ASC, message_id ASC
                """,
                rowMapper,
                cleanedSessionId,
                userId
        );
    }

    private String normalizeSender(String sender) {
        String value = sender == null ? "user" : sender.trim().toLowerCase(Locale.ROOT);
        if (!"user".equals(value) && !"bot".equals(value)) {
            return "user";
        }
        return value;
    }

    private String sanitizeText(String value, int maxLength) {
        if (value == null) {
            return null;
        }

        String trimmed = value.trim();
        if (trimmed.length() <= maxLength) {
            return trimmed;
        }
        return trimmed.substring(0, maxLength);
    }

    private ChatMessageResponse mapRow(ResultSet rs, int rowNum) throws SQLException {
        ChatMessageResponse response = new ChatMessageResponse();
        response.setMessageId(rs.getLong("message_id"));
        response.setSessionId(rs.getString("session_id"));
        response.setUserId((Long) rs.getObject("user_id"));
        response.setSender(rs.getString("sender"));
        response.setIntent(rs.getString("intent"));
        response.setMessage(rs.getString("message"));
        Timestamp createdAt = rs.getTimestamp("created_at");
        response.setCreatedAt(createdAt == null ? null : createdAt.toLocalDateTime());
        return response;
    }

    private void ensureChatTable() {
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS chat_messages (
                    message_id BIGSERIAL PRIMARY KEY,
                    session_id VARCHAR(120) NOT NULL,
                    user_id BIGINT,
                    sender VARCHAR(20) NOT NULL,
                    intent VARCHAR(80),
                    message TEXT NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT NOW()
                )
                """);
        jdbcTemplate.execute("""
                CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
                ON chat_messages (session_id, created_at)
                """);
        jdbcTemplate.execute("""
                CREATE INDEX IF NOT EXISTS idx_chat_messages_user_session_created
                ON chat_messages (user_id, session_id, created_at)
                """);
    }
}
