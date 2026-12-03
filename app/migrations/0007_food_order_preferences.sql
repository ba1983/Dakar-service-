ALTER TABLE food_orders ADD COLUMN spice_level TEXT NOT NULL DEFAULT 'none' CHECK (spice_level IN ('none','mild','medium','hot'));
ALTER TABLE food_orders ADD COLUMN meat_choice TEXT NOT NULL DEFAULT 'not_applicable' CHECK (meat_choice IN ('not_applicable','meat','chicken','liver'));
ALTER TABLE food_orders ADD COLUMN customer_notes TEXT NOT NULL DEFAULT '';
