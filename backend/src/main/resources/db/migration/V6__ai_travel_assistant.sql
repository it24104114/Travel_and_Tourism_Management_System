-- ============================================================
-- V6: AI Travel Assistant — pgvector + knowledge + preferences
-- NOTE: The 'vector' extension must be enabled in Supabase first:
--   Dashboard → Database → Extensions → enable "vector"
-- Then run this migration in the Supabase SQL Editor.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS vector;

-- Travel knowledge base for RAG
CREATE TABLE IF NOT EXISTS travel_knowledge (
    id          BIGSERIAL PRIMARY KEY,
    title       TEXT NOT NULL,
    content     TEXT NOT NULL,
    embedding   VECTOR(1536),
    metadata    JSONB    NOT NULL DEFAULT '{}',
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- HNSW index for fast cosine similarity search (works on empty tables)
CREATE INDEX IF NOT EXISTS idx_travel_knowledge_hnsw
    ON travel_knowledge USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- User AI preferences for personalization
CREATE TABLE IF NOT EXISTS user_ai_preferences (
    user_id     BIGINT    PRIMARY KEY,
    preferences JSONB     NOT NULL DEFAULT '{}',
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);
