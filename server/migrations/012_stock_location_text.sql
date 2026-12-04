-- 012_stock_location_text.sql — replace the multi-godam feature with one simple seller-only text field.
ALTER TABLE listings ADD COLUMN IF NOT EXISTS stock_location text;
DO $$
BEGIN
  IF to_regclass('public.listing_stock') IS NOT NULL AND to_regclass('public.stock_locations') IS NOT NULL THEN
    UPDATE listings l SET stock_location = left(x.names, 80)
      FROM (SELECT s.listing_id, string_agg(sl.name, ', ' ORDER BY sl.name) AS names
              FROM listing_stock s JOIN stock_locations sl ON sl.id = s.location_id GROUP BY s.listing_id) x
     WHERE x.listing_id = l.id AND l.stock_location IS NULL;
  END IF;
END $$;
DROP TABLE IF EXISTS listing_stock;
DROP TABLE IF EXISTS stock_locations;
