-- Consent-based temporary location sharing from the renter's phone during a car rental.
CREATE TABLE IF NOT EXISTS car_rental_tracking_sessions (
  id TEXT PRIMARY KEY,
  owner_name TEXT NOT NULL,
  owner_phone TEXT NOT NULL,
  vehicle_description TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  client_token_hash TEXT NOT NULL UNIQUE,
  owner_token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','completed','cancelled','expired')),
  latitude REAL,
  longitude REAL,
  accuracy REAL,
  location_updated_at TEXT,
  started_at TEXT,
  finished_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_car_rental_tracking_status_end ON car_rental_tracking_sessions(status, ends_at);
