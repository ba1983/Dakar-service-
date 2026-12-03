ALTER TABLE food_orders ADD COLUMN dibi_choice TEXT NOT NULL DEFAULT 'not_applicable' CHECK (dibi_choice IN ('not_applicable','viande','chicken','liver','lakass'));
