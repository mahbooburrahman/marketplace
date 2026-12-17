/**
 * "Words buyers search for": Google's public search-suggestion list for what the seller typed.
 * No API key. It is an unofficial endpoint, so every failure simply returns nothing and the form carries on without it.
 */
const cache = new Map<string, { at: number; words: string[] }>();
const TTL = 6 * 3600_000;

const IGNORE = new Set(`near me amazon walmart costco ikea canada canadian price prices cheap cheapest best review reviews how to vs for sale used free with and the of in on a an what is are where buy online store shop stores kijiji facebook marketplace ebay target home depot dollarama canadiantire lowes winners homesense reddit youtube pdf cost cvs sears bed bath beyond near should get size can does do my your you i it is be have has was were will would could which who why when how not no yes from at by to as or if so than then that this these those there their they them our his her its more most much many any all some other another new old good great like just only also into over under about up out off one two crystal washing wash fit fits cover covers`.split(/\s+/));

const normWords = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s'x.-]/g, ' ').split(/\s+/).filter(Boolean);

async function fetchSuggest(q: string): Promise<string[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=ca&q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
    if (!res.ok) return [];
    const j: any = await res.json();
    return Array.isArray(j?.[1]) ? j[1].filter((x: unknown) => typeof x === 'string') : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/** Up to `max` extra words that real searches use next to the seller's own words. */
export async function searchKeywords(title: string, max = 8): Promise<string[]> {
  const words = normWords(title).slice(0, 6);
  if (words.length < 2) return [];
  const key = words.join(' ');
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.words;
  const queries = [...new Set([words.join(' '), words.slice(0, 3).join(' ')])];
  const lists = await Promise.all(queries.map(fetchSuggest));
  const have = new Set(words);
  const count = new Map<string, number>();
  for (const s of lists.flat()) {
    for (const w of normWords(s)) {
      if (have.has(w) || IGNORE.has(w) || w.length < 3 || w.length > 15 || /^\d+$/.test(w)) continue;
      count.set(w, (count.get(w) ?? 0) + 1);
    }
  }
  const out = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, max);
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), words: out });
  return out;
}
