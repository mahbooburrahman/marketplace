-- Buyers can rate sellers they have messaged (1 rating per buyer per seller, editable).
CREATE TABLE IF NOT EXISTS seller_ratings (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id  UUID NOT NULL REFERENCES users(id),
  buyer_id   UUID NOT NULL REFERENCES users(id),
  stars      SMALLINT NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment    TEXT NOT NULL DEFAULT '' CHECK (char_length(comment) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  CHECK (seller_id <> buyer_id),
  UNIQUE (seller_id, buyer_id)
);
CREATE INDEX IF NOT EXISTS seller_ratings_seller_idx ON seller_ratings (seller_id) WHERE deleted_at IS NULL;
