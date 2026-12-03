-- Vehicle rental partner applications. Approval is manual; no booking or payment is implied.
CREATE TABLE IF NOT EXISTS car_rental_applications (
  id TEXT PRIMARY KEY,
  owner_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  service_area TEXT NOT NULL,
  vehicle_description TEXT NOT NULL,
  pricing_availability TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','approved','rejected','suspended')),
  privacy_consent INTEGER NOT NULL CHECK (privacy_consent = 1),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_car_rental_applications_status_created ON car_rental_applications(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_car_rental_applications_phone ON car_rental_applications(phone);
