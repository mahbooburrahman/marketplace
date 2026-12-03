-- 011_stock_locations.sql — sellers track stock per location (godam / warehouse / shop).
CREATE TABLE IF NOT EXISTS stock_locations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS stock_locations_seller_name ON stock_locations (seller_id, lower(name));
CREATE TABLE IF NOT EXISTS listing_stock (
  listing_id  uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES stock_locations(id) ON DELETE CASCADE,
  qty         int NOT NULL CHECK (qty >= 0),
  PRIMARY KEY (listing_id, location_id)
);
