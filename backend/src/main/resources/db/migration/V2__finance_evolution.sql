-- Finance evolution: transaction integrity, idempotency, fraud signals, and insight persistence
CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE financial_transactions
    ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'COMPLETED',
    ADD COLUMN IF NOT EXISTS reference_uuid UUID NOT NULL DEFAULT gen_random_uuid(),
    ADD COLUMN IF NOT EXISTS metadata JSONB,
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'LKR';

ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128),
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'LKR';

CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_idempotency_key
    ON payments (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_financial_transactions_date
    ON financial_transactions (transaction_date);

CREATE INDEX IF NOT EXISTS idx_expenses_date
    ON expenses (expense_date);

CREATE INDEX IF NOT EXISTS idx_revenues_date
    ON revenues (revenue_date);

CREATE TABLE IF NOT EXISTS fraud_analysis_logs (
    analysis_id BIGSERIAL PRIMARY KEY,
    transaction_id BIGINT REFERENCES financial_transactions(transaction_id) ON DELETE SET NULL,
    risk_score NUMERIC(3,2) NOT NULL,
    flagged_features TEXT[],
    flagged_reason TEXT,
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    analyzed_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS financial_insights (
    insight_id BIGSERIAL PRIMARY KEY,
    insight_type VARCHAR(100) NOT NULL,
    target_date DATE,
    predicted_value NUMERIC(15,2),
    confidence_interval NUMERIC(3,2),
    summary TEXT,
    generated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
