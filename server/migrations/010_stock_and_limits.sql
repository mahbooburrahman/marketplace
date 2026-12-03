-- 010_stock_and_limits.sql
-- Seller stock quantity per listing (seller-only).
ALTER TABLE listings ADD COLUMN IF NOT EXISTS stock_qty int CHECK (stock_qty IS NULL OR stock_qty >= 0);
-- Free launch plan sellers whose admin raised the total limit but not the live limit: make the live limit match.
UPDATE seller_subscriptions SET max_active_listings = listing_limit
 WHERE plan_name = 'Free launch plan' AND status = 'active' AND max_active_listings < listing_limit;
