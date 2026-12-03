ALTER TABLE food_menu_items ADD COLUMN unit TEXT NOT NULL DEFAULT 'piece' CHECK (unit IN ('piece','kg'));
ALTER TABLE food_order_items ADD COLUMN unit TEXT NOT NULL DEFAULT 'piece' CHECK (unit IN ('piece','kg'));
CREATE INDEX IF NOT EXISTS idx_food_order_items_order ON food_order_items(order_id);
