/**
 * Ear-tag number extraction from raw OCR text.
 *
 * Tags carry digits, sometimes with a country prefix ("TR") and spaces between
 * groups ("TR 34 0012 3456"). OCR often reads digits as look-alike letters, so
 * tokens that are mostly digits get those letters mapped back.
 */

const LOOKALIKE: Record<string, string> = {
  O: '0', D: '0', Q: '0', U: '0',
  I: '1', L: '1', '|': '1', '!': '1', T: '1',
  Z: '2',
  S: '5',
  G: '6',
  B: '8',
};

export const MIN_TAG_DIGITS = 3;
export const MAX_TAG_DIGITS = 15;

function fixToken(token: string) {
  const digits = (token.match(/\d/g) ?? []).length;
  if (digits === 0 || digits * 2 < token.length) return token;
  return token.replace(/[A-Z|!]/g, (ch) => LOOKALIKE[ch] ?? ch);
}

/** "TR34" -> "34". Must run before `fixToken`, which would turn the T into a 1. */
function dropCountry(token: string) {
  if (!token.startsWith('TR')) return token;
  const rest = token.slice(2);
  const digits = (rest.match(/\d/g) ?? []).length;
  return digits * 2 >= rest.length ? rest : token;
}

export function extractCandidates(text: string): string[] {
  const out = new Set<string>();
  for (const raw of text.split(/\n+/)) {
    const line = raw.toUpperCase().replace(/[.,:;\-_/]/g, ' ');
    const tokens = line.split(/\s+/).filter(Boolean).map(dropCountry).map(fixToken);
    // digit groups on one line belong together ("0012 3456" -> "00123456")
    const joined = tokens.map((t) => t.replace(/\D/g, '')).join('');
    if (joined.length >= MIN_TAG_DIGITS && joined.length <= MAX_TAG_DIGITS) out.add(joined);
    for (const t of tokens) {
      const d = t.replace(/\D/g, '');
      if (d.length >= MIN_TAG_DIGITS && d.length <= MAX_TAG_DIGITS) out.add(d);
    }
  }
  return [...out].sort((a, b) => b.length - a.length);
}

/**
 * Picks the most likely tag. A candidate that matches an existing animal wins,
 * also when OCR only caught the tag's tail (the big printed digits).
 */
export function pickTag(text: string, known: Set<string>): { tag: string; known: boolean } | null {
  const cands = extractCandidates(text);
  if (cands.length === 0) return null;
  for (const c of cands) if (known.has(c)) return { tag: c, known: true };
  for (const c of cands) {
    if (c.length < 4) continue;
    let match: string | null = null;
    let count = 0;
    for (const k of known) {
      if (k.endsWith(c)) {
        match = k;
        count++;
        if (count > 1) break;
      }
    }
    if (count === 1 && match) return { tag: match, known: true };
  }
  return { tag: cands[0], known: false };
}

/**
 * Locks a reading only after it repeats, so a single misread frame never opens
 * the wrong animal. Known tags need fewer confirmations.
 */
export class TagVoter {
  private hits = new Map<string, { n: number; last: number; voted: number }>();
  private need: number;
  private needKnown: number;
  private windowMs: number;

  constructor(need = 3, needKnown = 2, windowMs = 1500) {
    this.need = need;
    this.needKnown = needKnown;
    this.windowMs = windowMs;
  }

  push(tag: string, known: boolean, now = Date.now()): boolean {
    for (const [k, v] of this.hits) if (now - v.last > this.windowMs) this.hits.delete(k);
    const h = this.hits.get(tag) ?? { n: 0, last: 0, voted: -Infinity };
    // the OCR plugin may hand back the same result for consecutive frames;
    // count at most one vote per 80 ms
    if (now - h.voted >= 80) {
      h.n++;
      h.voted = now;
    }
    h.last = now;
    this.hits.set(tag, h);
    return h.n >= (known ? this.needKnown : this.need);
  }

  reset() {
    this.hits.clear();
  }
}

/**
 * Animals whose tag contains the digits typed so far. The whole number comes
 * first, then matches at the end: people remember the last digits of a tag.
 */
export function completeTag<A extends { tag: string }>(typed: string, animals: A[], limit: number): A[] {
  if (!typed) return [];
  const rank = (tag: string) => (tag === typed ? 0 : tag.endsWith(typed) ? 1 : tag.startsWith(typed) ? 2 : 3);
  return animals
    .filter((a) => a.tag.includes(typed))
    .sort((a, b) => rank(a.tag) - rank(b.tag))
    .slice(0, limit);
}
