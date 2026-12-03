CREATE TABLE IF NOT EXISTS partner_listing_images (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES partner_listings(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_listing_images_listing ON partner_listing_images(listing_id,created_at);
