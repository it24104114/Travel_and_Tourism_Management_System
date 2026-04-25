CREATE TABLE IF NOT EXISTS financial_report_jobs (
    job_id VARCHAR(64) PRIMARY KEY,
    report_type VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    generated_by VARCHAR(255) NOT NULL,
    output_format VARCHAR(10) NOT NULL,
    status VARCHAR(50) NOT NULL,
    report_id BIGINT REFERENCES financial_reports(report_id) ON DELETE SET NULL,
    file_path TEXT,
    error_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fin_report_jobs_status ON financial_report_jobs(status);
CREATE INDEX IF NOT EXISTS idx_fin_report_jobs_created_at ON financial_report_jobs(created_at);
