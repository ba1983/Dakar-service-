-- Food ordering and direct-to-merchant payment foundation.
-- No payment is considered successful until a verified provider webhook/server check.
CREATE TABLE IF NOT EXISTS food_merchants (
  id TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  area TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','paused','rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS food_merchant_payment_profiles (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES food_merchants(id),
  provider TEXT NOT NULL CHECK (provider IN ('wave','orange_money')),
  merchant_reference TEXT,
  onboarding_status TEXT NOT NULL DEFAULT 'pending' CHECK (onboarding_status IN ('pending','under_review','verified','rejected')),
  direct_settlement_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (direct_settlement_confirmed IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(merchant_id, provider)
);

CREATE TABLE IF NOT EXISTS food_menu_items (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES food_merchants(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_xof INTEGER NOT NULL CHECK (price_xof > 0),
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS food_orders (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES food_merchants(id),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  delivery_fee_xof INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_xof >= 0),
  subtotal_xof INTEGER NOT NULL CHECK (subtotal_xof > 0),
  total_xof INTEGER NOT NULL CHECK (total_xof > 0),
  status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment','paid','accepted','preparing','ready','out_for_delivery','delivered','cancelled','refunded')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS food_order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES food_orders(id),
  menu_item_id TEXT REFERENCES food_menu_items(id),
  item_name TEXT NOT NULL,
  unit_price_xof INTEGER NOT NULL CHECK (unit_price_xof > 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_xof INTEGER NOT NULL CHECK (line_total_xof > 0)
);

CREATE TABLE IF NOT EXISTS food_payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES food_orders(id),
  provider TEXT NOT NULL CHECK (provider IN ('wave','orange_money')),
  provider_transaction_id TEXT,
  amount_xof INTEGER NOT NULL CHECK (amount_xof > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','failed','refunded')),
  merchant_settlement_reference TEXT,
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(provider, provider_transaction_id)
);

CREATE INDEX IF NOT EXISTS idx_food_menu_merchant ON food_menu_items(merchant_id, is_available);
CREATE INDEX IF NOT EXISTS idx_food_orders_merchant ON food_orders(merchant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_food_orders_status ON food_orders(status, created_at);
