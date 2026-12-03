-- Additional onboarding details for restaurant and dibiterie partner applications.
ALTER TABLE food_merchants ADD COLUMN owner_name TEXT NOT NULL DEFAULT '';
ALTER TABLE food_merchants ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE food_merchants ADD COLUMN business_type TEXT NOT NULL DEFAULT 'restaurant' CHECK (business_type IN ('restaurant','dibiterie','fast_food','other'));
ALTER TABLE food_merchants ADD COLUMN accepts_delivery INTEGER NOT NULL DEFAULT 0 CHECK (accepts_delivery IN (0,1));
ALTER TABLE food_merchants ADD COLUMN opening_hours TEXT NOT NULL DEFAULT '';
ALTER TABLE food_merchants ADD COLUMN description TEXT NOT NULL DEFAULT '';
