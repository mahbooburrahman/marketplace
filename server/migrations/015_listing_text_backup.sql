-- Original title/description, kept the first time a listing's text is rewritten by the SEO clean-up (so it can be reverted).
CREATE TABLE IF NOT EXISTS listing_text_backup (
  listing_id   UUID PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL,
  backed_up_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
