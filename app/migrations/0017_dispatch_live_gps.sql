-- Private customer tracking link and live GPS position for every automatically dispatched ride.
ALTER TABLE mobility_dispatch_jobs ADD COLUMN share_token_hash TEXT;
ALTER TABLE mobility_dispatch_jobs ADD COLUMN latitude REAL;
ALTER TABLE mobility_dispatch_jobs ADD COLUMN longitude REAL;
ALTER TABLE mobility_dispatch_jobs ADD COLUMN accuracy REAL;
ALTER TABLE mobility_dispatch_jobs ADD COLUMN location_updated_at TEXT;
ALTER TABLE mobility_dispatch_jobs ADD COLUMN started_at TEXT;
ALTER TABLE mobility_dispatch_jobs ADD COLUMN finished_at TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_dispatch_share_token ON mobility_dispatch_jobs(share_token_hash) WHERE share_token_hash IS NOT NULL;
ALTER TABLE mobility_dispatch_jobs ADD COLUMN scheduled_at TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_dispatch_one_pending_offer ON mobility_dispatch_offers(job_id) WHERE status='pending';
ALTER TABLE mobility_dispatch_jobs ADD COLUMN vehicle_class TEXT NOT NULL DEFAULT 'Standard';
ALTER TABLE mobility_dispatch_jobs ADD COLUMN passengers INTEGER NOT NULL DEFAULT 1;
