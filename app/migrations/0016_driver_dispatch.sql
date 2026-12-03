-- Driver opt-in availability and 30-second sequential dispatch.
ALTER TABLE mobility_drivers ADD COLUMN service_type TEXT NOT NULL DEFAULT 'taxi';
ALTER TABLE mobility_drivers ADD COLUMN is_online INTEGER NOT NULL DEFAULT 0;
ALTER TABLE mobility_drivers ADD COLUMN latitude REAL;
ALTER TABLE mobility_drivers ADD COLUMN longitude REAL;
ALTER TABLE mobility_drivers ADD COLUMN location_updated_at TEXT;
CREATE TABLE IF NOT EXISTS mobility_driver_sessions (
  token_hash TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES driver_applications(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_driver_sessions_expiry ON mobility_driver_sessions(expires_at);
CREATE TABLE IF NOT EXISTS mobility_dispatch_jobs (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  pickup TEXT NOT NULL,
  destination TEXT NOT NULL,
  pickup_latitude REAL NOT NULL,
  pickup_longitude REAL NOT NULL,
  service_type TEXT NOT NULL CHECK (service_type IN ('taxi','delivery','chauffeur')),
  status TEXT NOT NULL DEFAULT 'searching' CHECK (status IN ('searching','offered','accepted','in_progress','completed','cancelled','unassigned')),
  assigned_driver_id TEXT REFERENCES mobility_drivers(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS mobility_dispatch_offers (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES mobility_dispatch_jobs(id) ON DELETE CASCADE,
  driver_id TEXT NOT NULL REFERENCES mobility_drivers(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','expired','skipped')),
  offered_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  responded_at TEXT,
  UNIQUE(job_id, driver_id)
);
CREATE INDEX IF NOT EXISTS idx_dispatch_offers_driver ON mobility_dispatch_offers(driver_id,status,expires_at);
CREATE INDEX IF NOT EXISTS idx_dispatch_jobs_status ON mobility_dispatch_jobs(status,created_at);
ALTER TABLE driver_applications ADD COLUMN service_type TEXT NOT NULL DEFAULT 'taxi';
-- Bring previously approved applications into the dispatch roster.
INSERT OR IGNORE INTO mobility_drivers (id, application_id, status, service_type)
SELECT lower(hex(randomblob(16))), id, 'active', service_type FROM driver_applications WHERE status='approved';
