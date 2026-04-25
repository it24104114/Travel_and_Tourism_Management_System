CREATE TABLE IF NOT EXISTS chat_messages (
    message_id BIGSERIAL PRIMARY KEY,
    session_id VARCHAR(120) NOT NULL,
    user_id BIGINT,
    sender VARCHAR(20) NOT NULL,
    intent VARCHAR(80),
    message TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
    ON chat_messages (session_id, created_at);

CREATE INDEX IF NOT EXISTS idx_chat_messages_user_session_created
    ON chat_messages (user_id, session_id, created_at);
