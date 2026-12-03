import { Router } from 'express';
import { z } from 'zod';
import { one, q, tx } from '../db.js';
import { ah, bad, conflict, notFound, parse, uuid } from '../lib/http.js';
import { requireAuth, requireSeller } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/limits.js';

/** Seller-only stock management: locations (godams) and quantity per item per location. */
const r = Router();
r.use(requireAuth, requireSeller);

const MAX_LOCATIONS = 20;
const nameSchema = z.object({ name: z.string().trim().min(1, 'Enter a location name.').max(60) });

/** Total stock of a listing = sum over its locations (only when it has any location rows). */
async function recompute(listingId: string) {
  await q(
    `UPDATE listings SET stock_qty = (SELECT COALESCE(sum(qty),0)::int FROM listing_stock WHERE listing_id=$1)
      WHERE id=$1 AND EXISTS (SELECT 1 FROM listing_stock WHERE listing_id=$1)`,
    [listingId],
  );
}

r.get('/', ah(async (req, res) => {
  const uid = req.user!.id;
  const [locations, items, cells] = await Promise.all([
    q<any>('SELECT id, name FROM stock_locations WHERE seller_id=$1 ORDER BY created_at, name', [uid]),
    q<any>(
      `SELECT l.id, l.slug, l.title, l.sku, l.stock_qty, l.price, l.currency, l.status
         FROM listings l WHERE l.seller_id=$1 AND l.deleted_at IS NULL AND l.status <> 'archived' ORDER BY l.title ASC LIMIT 5000`,
      [uid],
    ),
    q<any>(`SELECT s.listing_id, s.location_id, s.qty FROM listing_stock s JOIN stock_locations x ON x.id=s.location_id WHERE x.seller_id=$1`, [uid]),
  ]);
  const by = new Map<string, Record<string, number>>();
  for (const c of cells) { const m = by.get(c.listing_id) ?? {}; m[c.location_id] = c.qty; by.set(c.listing_id, m); }
  res.json({ locations, items: items.map((i) => ({ ...i, by_location: by.get(i.id) ?? null })) });
}));

r.get('/locations', ah(async (req, res) => {
  res.json({ items: await q('SELECT id, name FROM stock_locations WHERE seller_id=$1 ORDER BY created_at, name', [req.user!.id]) });
}));

r.post('/locations', writeLimiter, ah(async (req, res) => {
  const { name } = parse(nameSchema, req.body);
  const n = await one<{ n: number }>('SELECT count(*)::int AS n FROM stock_locations WHERE seller_id=$1', [req.user!.id]);
  if ((n?.n ?? 0) >= MAX_LOCATIONS) throw bad(`You can add up to ${MAX_LOCATIONS} locations.`);
  const dup = await one('SELECT 1 FROM stock_locations WHERE seller_id=$1 AND lower(name)=lower($2)', [req.user!.id, name]);
  if (dup) throw conflict('You already have a location with this name.');
  const row = await one<any>('INSERT INTO stock_locations (seller_id, name) VALUES ($1,$2) RETURNING id, name', [req.user!.id, name]);
  res.status(201).json(row);
}));

r.patch('/locations/:id', writeLimiter, ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const { name } = parse(nameSchema, req.body);
  const dup = await one('SELECT 1 FROM stock_locations WHERE seller_id=$1 AND lower(name)=lower($2) AND id<>$3', [req.user!.id, name, id]);
  if (dup) throw conflict('You already have a location with this name.');
  const row = await one<any>('UPDATE stock_locations SET name=$3 WHERE id=$1 AND seller_id=$2 RETURNING id, name', [id, req.user!.id, name]);
  if (!row) throw notFound('Location not found.');
  res.json(row);
}));

r.delete('/locations/:id', writeLimiter, ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const loc = await one('SELECT id FROM stock_locations WHERE id=$1 AND seller_id=$2', [id, req.user!.id]);
  if (!loc) throw notFound('Location not found.');
  const affected = await q<{ listing_id: string }>('SELECT listing_id FROM listing_stock WHERE location_id=$1', [id]);
  await tx(async (c) => { await q('DELETE FROM stock_locations WHERE id=$1', [id], c); });
  for (const a of affected) await recompute(a.listing_id);
  res.json({ ok: true });
}));

/** Set the quantity of one item in one location. */
r.put('/items/:listingId/locations/:locationId', writeLimiter, ah(async (req, res) => {
  const listingId = parse(uuid, req.params.listingId);
  const locationId = parse(uuid, req.params.locationId);
  const { qty } = parse(z.object({ qty: z.coerce.number().int().min(0).max(1_000_000) }), req.body);
  const ok = await one(
    `SELECT 1 FROM listings l, stock_locations x WHERE l.id=$1 AND l.seller_id=$3 AND l.deleted_at IS NULL AND x.id=$2 AND x.seller_id=$3`,
    [listingId, locationId, req.user!.id],
  );
  if (!ok) throw notFound('Item or location not found.');
  await q(
    `INSERT INTO listing_stock (listing_id, location_id, qty) VALUES ($1,$2,$3)
     ON CONFLICT (listing_id, location_id) DO UPDATE SET qty = EXCLUDED.qty`,
    [listingId, locationId, qty],
  );
  await recompute(listingId);
  const t = await one<{ stock_qty: number }>('SELECT stock_qty FROM listings WHERE id=$1', [listingId]);
  res.json({ qty, total: t?.stock_qty ?? qty });
}));

export default r;
