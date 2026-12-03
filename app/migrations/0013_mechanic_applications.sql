-- Mobile mechanic partner applications. Approval is manual; it does not certify identity or guarantee 24/7 coverage.
CREATE TABLE IF NOT EXISTS mechanic_applications (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  service_area TEXT NOT NULL,
  specialties TEXT NOT NULL,
  availability TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','approved','rejected','suspended')),
  privacy_consent INTEGER NOT NULL CHECK (privacy_consent = 1),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_mechanic_applications_status_created ON mechanic_applications(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mechanic_applications_phone ON mechanic_applications(phone);
