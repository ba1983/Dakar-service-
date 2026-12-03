-- Mobility accounting foundation. Amounts are integer XOF; 300 basis points = 3%.
-- Additive only. Payment settlement and automatic suspension require authenticated
-- driver/admin endpoints and a verified Wave/Orange Money payment provider.
CREATE TABLE IF NOT EXISTS mobility_drivers (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL UNIQUE REFERENCES driver_applications(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended','rejected')),
  commission_bps INTEGER NOT NULL DEFAULT 300 CHECK (commission_bps BETWEEN 0 AND 10000),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS mobility_rides (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL REFERENCES mobility_drivers(id),
  fare_xof INTEGER NOT NULL CHECK (fare_xof > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash','wave','orange_money')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('requested','accepted','in_progress','completed','cancelled','disputed')),
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_mobility_rides_driver_date ON mobility_rides(driver_id, created_at DESC);
CREATE TABLE IF NOT EXISTS mobility_commission_ledger (
  id TEXT PRIMARY KEY,
  ride_id TEXT NOT NULL UNIQUE REFERENCES mobility_rides(id),
  driver_id TEXT NOT NULL REFERENCES mobility_drivers(id),
  commission_bps INTEGER NOT NULL CHECK (commission_bps BETWEEN 0 AND 10000),
  commission_xof INTEGER NOT NULL CHECK (commission_xof >= 0),
  state TEXT NOT NULL CHECK (state IN ('due','paid','waived','disputed')),
  due_at TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_mobility_ledger_driver_state ON mobility_commission_ledger(driver_id, state, created_at DESC);
CREATE TABLE IF NOT EXISTS mobility_commission_payments (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL REFERENCES mobility_drivers(id),
  amount_xof INTEGER NOT NULL CHECK (amount_xof > 0),
  method TEXT NOT NULL CHECK (method IN ('wave','orange_money','cash_to_admin')),
  provider_reference TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected')),
  confirmed_by TEXT REFERENCES users(id),
  confirmed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_mobility_payments_driver_status ON mobility_commission_payments(driver_id, status, created_at DESC);
CREATE TABLE IF NOT EXISTS mobility_payment_allocations (
  payment_id TEXT NOT NULL REFERENCES mobility_commission_payments(id),
  ledger_id TEXT NOT NULL REFERENCES mobility_commission_ledger(id),
  amount_xof INTEGER NOT NULL CHECK (amount_xof > 0),
  PRIMARY KEY (payment_id, ledger_id)
);
