/**
 * SEO-friendly listing text, rule-based (no external AI, no cost, same result every time).
 * Used for: (1) the one-off clean-up of existing listings, (2) the <title>/meta description Google sees,
 * (3) suggestions shown to sellers in the "New listing" form.
 */

export const CONDITION_LABEL: Record<string, string> = {
  new: 'Brand new',
  like_new: 'Like new',
  good: 'Good condition',
  fair: 'Fair condition',
  for_parts: 'For parts or repair',
};

const TAIL_WORDS = /\s+(and|with|for|of|the|a|an|to|in|on|by|fit|fits|or)$/i;
const SEPARATORS = [', ', ' - ', ' – ', ' | '];
const BRANDS: Record<string, string> = { iphone: 'iPhone', ipad: 'iPad', ipod: 'iPod', macbook: 'MacBook', tv: 'TV', usb: 'USB', led: 'LED', pc: 'PC', ps5: 'PS5', ps4: 'PS4', xbox: 'Xbox', hdmi: 'HDMI', bmw: 'BMW', hp: 'HP', lg: 'LG', gb: 'GB', tb: 'TB' };

export const cityOf = (location: string) => (location ?? '').split(',')[0]!.trim();

const capFirst = (s: string) => (!s || /^(iPhone|iPad|iPod|eBay)\b/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Remove emoji and shouty punctuation that make a title look spammy. */
function tidy(raw: string) {
  let t = squash(raw)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/([!?*~#=_])\1+/g, '$1')
    .replace(/\s+([,;:!?])/g, '$1');
  const letters = t.replace(/[^A-Za-z]/g, '');
  const upper = t.replace(/[^A-Z]/g, '');
  if (letters.length >= 6 && upper.length / letters.length > 0.7) {
    // ALL CAPS -> Title Case, keeping well-known brand spellings
    t = t.toLowerCase().replace(/[a-z][a-z0-9]*/g, (w) => BRANDS[w] ?? w.charAt(0).toUpperCase() + w.slice(1));
  }
  t = t.replace(/[!?.]+$/, '');
  return squash(t);
}

/** A title of at most `max` characters, cut at a natural break so it never ends mid-phrase. */
export function shortTitle(raw: string, max = 70): string {
  const t = tidy(raw);
  if (t.length <= max) return capFirst(t);
  const window = t.slice(0, max + 1);
  let best = -1;
  for (const s of SEPARATORS) {
    const i = window.lastIndexOf(s);
    if (i >= Math.min(30, Math.floor(max * 0.45)) && i > best) best = i;
  }
  if (best === -1) best = window.lastIndexOf(' ');
  if (best < 20) best = max;
  let out = t.slice(0, best).replace(/[\s,;:\-–|&]+$/, '');
  for (let k = 0; k < 3 && TAIL_WORDS.test(out); k++) out = out.replace(TAIL_WORDS, '');
  return capFirst(out.replace(/[\s,;:\-–|&]+$/, ''));
}

const titleCase = (s: string) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
/** Drop a copy of the title from the start of the description, but only when a new sentence follows. */
const stripTitlePrefix = (text: string, title: string) => {
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (!text || norm(title).length < 12 || !norm(text).startsWith(norm(title))) return text;
  const a = text.toLowerCase();
  const b = title.toLowerCase();
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (!/[a-z0-9]/.test(a[i]!)) { i++; continue; }
    if (!/[a-z0-9]/.test(b[j]!)) { j++; continue; }
    return text;
  }
  const rest = text.slice(i);
  if (!rest.trim()) return '';
  // A new sentence must follow (full stop, line break or similar), otherwise the title was part of a longer phrase.
  if (/^\s*([.!?\n]|\s{2,})/.test(rest) || /^[.!?]/.test(rest)) return rest.replace(/^[\s.!?,;:\-–]+/, '');
  return text;
};

type Parsed = { condition: string[]; availability: string[]; pickup: string; priceNote: string; notes: string[] };

/** Pull the repeated seller boilerplate ("Open box, never used! Pickup is close to…") into structured facts. */
function parse(desc: string): Parsed {
  const out: Parsed = { condition: [], availability: [], pickup: '', priceNote: '', notes: [] };
  const sentences = desc.replace(/\r/g, '').split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const price: string[] = [];
  for (const s of sentences) {
    const clean = s.replace(/[.!]+$/, '').trim();
    if (!clean) continue;
    if (/please check (the )?(pics|pictures|photos)/i.test(clean)) continue;
    if (/\bpickup\b.*\b(close to|near|at|in)\b/i.test(clean) && !/price is firm/i.test(clean)) {
      const m = /(?:close to|near|at|in)\s+(.+)$/i.exec(clean);
      out.pickup = m ? titleCase(m[1]!.replace(/[.!]+$/, '').trim()) : '';
      continue;
    }
    if (/price is firm|\bcash\b|no (lowball|offers)/i.test(clean)) {
      if (/firm/i.test(clean)) price.push('firm');
      if (/cash/i.test(clean)) price.push('cash preferred');
      continue;
    }
    if (/only one\b.*\bavailable|first come first serve|available as posted|only .* (is|are) available/i.test(clean)) {
      out.availability.push(clean);
      continue;
    }
    if (/^(open box|brand new|never used|no (damage|issues?|missing|any)|nothing broken|excellent condition|still in (the )?manufacturer|like new|new in box)/i.test(clean)) {
      out.condition.push(clean);
      continue;
    }
    out.notes.push(s);
  }
  out.priceNote = [...new Set(price)].join(', ');
  return out;
}

export type Details = { brand?: string; size?: string; colour?: string; included?: string; reason?: string };
export type ListingText = { title: string; description: string; condition: string; location: string; category?: string | null; details?: Details };

/** Descriptions we have already rewritten carry this marker, so the clean-up never runs twice. */
export const OPTIMISED_MARK = 'Key details:';

export function buildDescription(l: ListingText): string {
  const original = (l.description ?? '').trim();
  if (original.includes(OPTIMISED_MARK)) return original;
  const city = cityOf(l.location) || 'your area';
  const cond = CONDITION_LABEL[l.condition] ?? 'Used';
  const short = shortTitle(l.title, 80);
  const body = stripTitlePrefix(original, l.title);
  const p = parse(body);
  const lines: string[] = [];
  lines.push(`${short} for sale in ${city}. ${cond}.`);
  lines.push('');
  lines.push(OPTIMISED_MARK);
  const nn = (x: string) => x.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  const condNotes = p.condition.filter((c) => nn(c) !== nn(cond) && nn(c) !== 'brand new' && nn(c) !== 'new');
  lines.push(`- Condition: ${cond}${condNotes.length ? ` (${condNotes.join('. ').replace(/[.!]+$/, '')})` : ''}`);
  const d = l.details ?? {};
  if (d.brand?.trim()) lines.push(`- Brand: ${squash(d.brand)}`);
  if (d.size?.trim()) lines.push(`- Size / model: ${squash(d.size)}`);
  if (d.colour?.trim()) lines.push(`- Colour: ${squash(d.colour)}`);
  if (d.included?.trim()) lines.push(`- What's included: ${squash(d.included)}`);
  if (d.reason?.trim()) lines.push(`- Reason for selling: ${squash(d.reason)}`);
  if (p.availability.length) lines.push(`- Availability: ${p.availability.map((a) => capFirst(a.replace(/\s+on first come first serve basis/i, '').replace(/,\s*$/, ''))).join('. ')}`);
  if (short.toLowerCase() !== squash(l.title).toLowerCase()) lines.push(`- Full product name: ${squash(l.title)}`);
  lines.push(`- Pickup: ${p.pickup ? `${p.pickup}, ${city}` : `${city}`}`);
  if (p.priceNote) lines.push(`- Price: ${capFirst(p.priceNote)}`);
  const notes = p.notes.join(' ').trim();
  if (notes) {
    lines.push('');
    lines.push('About this item:');
    lines.push(notes);
  }
  lines.push('');
  lines.push(`Message the seller on SaudaGo to ask questions or arrange pickup in ${city}. Please check the photos for size and details.`);
  return lines.join('\n').slice(0, 5000);
}

const stripText = (s: string, n: number) => {
  const t = squash(s);
  return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
};

/** What Google shows as the blue link: keyword-first, with the place and price. */
export function pageTitle(l: ListingText & { price: string }, site: string) {
  return `${shortTitle(l.title, 52)} for Sale in ${cityOf(l.location)} – ${l.price} | ${site}`;
}

/** The grey snippet under the blue link (aim ≤ 160 characters). */
export function metaDescription(l: ListingText & { price: string }, site: string) {
  const cond = CONDITION_LABEL[l.condition] ?? 'Used';
  const city = cityOf(l.location);
  const lead = `${cond} ${shortTitle(l.title, 70)} for sale in ${city} for ${l.price}.`;
  const p = parse(stripTitlePrefix((l.description ?? '').replace(new RegExp(OPTIMISED_MARK + '[\\s\\S]*?(About this item:|Message the seller)', 'i'), '$1').replace(/About this item:/i, ''), l.title));
  let detail = squash(p.notes.join(' ').replace(/Message the seller[\s\S]*$/i, ''));
  const nn = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (nn(detail).startsWith(nn(l.title).slice(0, 25))) detail = '';
  const tail = ` Local pickup. Message the seller on ${site}.`;
  const room = 160 - lead.length - tail.length - 1;
  return squash(`${lead}${room > 25 && detail ? ' ' + stripText(detail, room) : ''}${tail}`).slice(0, 200);
}

export type Suggestion = { title: string; titles: string[]; description: string; tips: string[]; titleChanged: boolean; descriptionChanged: boolean; ai: boolean };

/** A few different, valid title options (used when no AI is configured). */
export function titleOptions(l: ListingText): string[] {
  const base = shortTitle(l.title, 70);
  const prefix: Record<string, string> = { new: 'Brand New', like_new: 'Like New', for_parts: 'For Parts' };
  const out = [base];
  if (prefix[l.condition] && !new RegExp(prefix[l.condition]!, 'i').test(base)) out.push(shortTitle(`${prefix[l.condition]} ${base}`, 70));
  const city = cityOf(l.location);
  if (city) out.push(shortTitle(`${shortTitle(base, 60)} – ${city}`, 70));
  if (l.category && !new RegExp(l.category, 'i').test(base)) out.push(shortTitle(`${shortTitle(base, 55)} | ${l.category}`, 70));
  return [...new Set(out.filter((t) => t.length >= 3))];
}

/** Suggestions for a seller who is typing a new listing. */
export function suggestListing(l: ListingText): Suggestion {
  const tips: string[] = [];
  const rawTitle = squash(l.title ?? '');
  const title = shortTitle(rawTitle, 70);
  if (rawTitle.length < 25) tips.push('Make the title more specific: brand + product + size or model (e.g. "Bedsure Queen Blanket, Green, 90x90 in").');
  if (rawTitle.length > 70) tips.push('Long titles get cut off on Google. Put the main keywords in the first 60 characters.');
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(rawTitle) || /([!?*])\1/.test(rawTitle)) tips.push('Skip emoji and repeated punctuation in the title; it looks spammy and Google may rewrite it.');
  if (title !== rawTitle && rawTitle.length > 0 && rawTitle.length <= 70) tips.push('We tidied the capital letters in your title.');
  const rawDesc = (l.description ?? '').trim();
  if (rawDesc.length < 120) tips.push('Longer descriptions rank better and sell faster. Add brand, size or model, colour, age, what is included and why you are selling.');
  if (!/\b\d/.test(rawTitle + ' ' + rawDesc)) tips.push('Add at least one measurement or model number; buyers search for those.');
  const description = (rawDesc.length >= 3 || title.length >= 3) ? buildDescription({ ...l, title }) : '';
  return { title, titles: titleOptions({ ...l, title }), description, tips, titleChanged: title !== rawTitle, descriptionChanged: description !== rawDesc && description !== '', ai: false };
}
