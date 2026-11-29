-- 009_listing_sku.sql — seller-only product code (SKU). Never sent to buyers.
ALTER TABLE listings ADD COLUMN IF NOT EXISTS sku text;
