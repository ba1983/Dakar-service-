-- Driver partner applications. Store only initial contact and vehicle details.
-- Identity documents are intentionally not accepted until the secure upload and
-- restricted admin review workflow is implemented.
CREATE TABLE IF NOT EXISTS driver_applications (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  service_area TEXT NOT NULL,
  vehicle_description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','approved','rejected')),
  privacy_consent INTEGER NOT NULL CHECK (privacy_consent = 1),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_driver_applications_status_created ON driver_applications(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_driver_applications_phone ON driver_applications(phone);
