import { pool, q } from './db.js';
import { shortTitle, buildDescription, OPTIMISED_MARK } from './lib/seoText.js';

/**
 * One-off SEO clean-up of live listings: shorter keyword-first titles and structured descriptions.
 *   node dist/optimize-listings.js            -> dry run: shows what would change, writes nothing
 *   node dist/optimize-listings.js --apply    -> rewrites live listings (originals saved in listing_text_backup)
 *   node dist/optimize-listings.js --revert   -> puts the original text back
 * URLs (slugs) never change.
 */
async function main() {
  const apply = process.argv.includes('--apply');
  const revert = process.argv.includes('--revert');

  if (revert) {
    const rows = await q<{ n: number }>(
      `WITH r AS (UPDATE listings l SET title = b.title, description = b.description, updated_at = now()
                    FROM listing_text_backup b WHERE b.listing_id = l.id RETURNING 1)
       SELECT count(*)::int AS n FROM r`,
    );
    console.log(`Restored the original text of ${rows[0]?.n ?? 0} listings.`);
    return;
  }

  const listings = await q<any>(
    `SELECT l.id, l.title, l.description, l.condition, l.location, c.name AS category
       FROM listings l JOIN categories c ON c.id = l.category_id
      WHERE l.status = 'published' AND l.deleted_at IS NULL ORDER BY l.published_at DESC`,
  );
  let changed = 0;
  let shown = 0;
  for (const l of listings) {
    const title = shortTitle(l.title, 70);
    const description = l.description.includes(OPTIMISED_MARK) ? l.description : buildDescription(l);
    if (title === l.title && description === l.description) continue;
    changed++;
    if (!apply) {
      if (shown++ < 6) console.log(`\n--- ${l.title}\n=> ${title}\n${description}`);
      continue;
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('INSERT INTO listing_text_backup (listing_id, title, description) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [l.id, l.title, l.description]);
      await client.query('UPDATE listings SET title = $2, description = $3, updated_at = now() WHERE id = $1', [l.id, title, description]);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
  console.log(apply ? `\nUpdated ${changed} of ${listings.length} live listings.` : `\nDry run: ${changed} of ${listings.length} live listings would change. Run again with --apply to save.`);
}

main().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
