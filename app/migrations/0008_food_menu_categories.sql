ALTER TABLE food_menu_items ADD COLUMN category TEXT NOT NULL DEFAULT 'meal' CHECK (category IN ('meal','drink'));
CREATE INDEX IF NOT EXISTS idx_food_menu_category ON food_menu_items(merchant_id, category, is_available);
