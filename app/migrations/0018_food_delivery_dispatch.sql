-- Link restaurant delivery orders to the existing opt-in driver dispatch and GPS tracking.
ALTER TABLE food_orders ADD COLUMN delivery_latitude REAL;
ALTER TABLE food_orders ADD COLUMN delivery_longitude REAL;
ALTER TABLE food_orders ADD COLUMN dispatch_job_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_food_orders_dispatch_job ON food_orders(dispatch_job_id) WHERE dispatch_job_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_food_orders_one_dispatch ON food_orders(id) WHERE dispatch_job_id IS NOT NULL;
