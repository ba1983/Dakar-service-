-- Temporary GPS sharing for a single active ride. Raw access tokens are never stored.
CREATE TABLE IF NOT EXISTS mobility_live_trips (
  id TEXT PRIMARY KEY,
  driver_name TEXT NOT NULL,
  driver_phone TEXT NOT NULL,
  pickup TEXT NOT NULL,
  destination TEXT NOT NULL,
  driver_token_hash TEXT NOT NULL UNIQUE,
  share_token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','active','completed','cancelled')),
  latitude REAL,
  longitude REAL,
  accuracy REAL,
  heading REAL,
  speed REAL,
  location_updated_at TEXT,
  started_at TEXT,
  finished_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_mobility_live_trips_status_created ON mobility_live_trips(status, created_at DESC);
