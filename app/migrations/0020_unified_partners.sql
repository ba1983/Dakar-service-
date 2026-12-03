-- Unified professional directory: one account model for every activity.
CREATE TABLE IF NOT EXISTS partner_accounts (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  owner_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  category TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','suspended')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_accounts_status ON partner_accounts(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_accounts_phone ON partner_accounts(phone);
CREATE TABLE IF NOT EXISTS partner_listings (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partner_accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_xof INTEGER,
  area TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','suspended')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_listings_partner ON partner_listings(partner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_listings_public ON partner_listings(status,created_at DESC);
