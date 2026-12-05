// blend.js — the one rule of BLEND, and the scoring that goes with it.
//
// A guess W blends the two words A and B when:
//   * W is a real word (in the dictionary),
//   * W starts with at least 2 letters of A and ends with at least 2 letters of B,
//   * the two chunks together cover the whole word (at most 2 letters of overlap),
//   * at least one chunk is 3+ letters,
//   * W is not a trivial mutation of a parent: it may not share all but one
//     letter (or 7+ letters) of a parent's start, and it may not contain a
//     parent whole unless the other parent is truncated by 3+ letters.
// So BREAKFAST + LUNCH = BRUNCH, but BUTTER + FLY is not BUTTERFLY, and
// AFFAIR + CHAIRS is not AFFAIRS. The same rule lives in
// tools/generate-data.mjs, which built the pair list — the two must agree,
// and tools/test-blend.mjs checks that they do.
//
// This module is pure logic: no DOM, no timers, no state. It is the part of
// the game that can be unit-tested without a browser.

export function lcp(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

export function lcs(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
}

// The best chunk split of W against parents A and B, or null when W is not a
// blend of them. "Best" means the split that explains the most letters.
export function blendSplit(word, a, b) {
  const w = word.toLowerCase();
  if (w.length < 4 || w === a || w === b) return null;
  // Nearly a parent with a tail/head change: a plural ("affairs"), a noun
  // form ("activation"). Short parents share 2-3 letters with real blends
  // ("motel"/"motor"), so the gate is all-but-one or 7+ shared letters.
  if (lcp(w, a) >= a.length - 1 || lcp(w, a) >= 7) return null;
  if (lcp(w, b) >= b.length - 1 || lcp(w, b) >= 7) return null;
  if (lcs(w, a) >= a.length - 1 || lcs(w, a) >= 7) return null;
  // (The shared tail with B is NOT policed: real blends end with most of B,
  // e.g. brunch ends with "unch" from lunch.)
  let best = null;
  for (let p = 2; p <= a.length; p++) {
    if (w.slice(0, p) !== a.slice(0, p)) break;
    for (let s = 2; s <= b.length; s++) {
      if (w.slice(w.length - s) !== b.slice(b.length - s)) break;
      if (p + s < w.length || p + s > w.length + 2) continue; // chunks cover the word
      if (p < 3 && s < 3) continue; // at least one meaty chunk
      // Containing a parent whole is allowed only when the other parent is
      // truncated by 3+ letters: frenemy yes, butterfly/teacher no.
      if (p === a.length && b.length - s < 3) continue;
      if (s === b.length && a.length - p < 3) continue;
      const score = p + s + Math.min(p, s);
      if (!best || score > best.score) best = { p, s, score };
    }
  }
  return best ? { p: best.p, s: best.s } : null;
}

// Validate one guess against a pair. Returns one of:
//   { ok: true, split } — a real blend, with its chunk split.
//   { ok: false, reason: 'empty' | 'not-word' | 'is-parent' | 'not-blend' }
export function validateGuess(word, a, b, dict) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return { ok: false, reason: 'empty' };
  if (w === a || w === b) return { ok: false, reason: 'is-parent' };
  if (!dict.has(w)) return { ok: false, reason: 'not-word' };
  const split = blendSplit(w, a, b);
  if (!split) return { ok: false, reason: 'not-blend' };
  return { ok: true, split };
}

// Points for a solved round. Base 100, longer blends pay more, a blend whose
// chunks overlap in the middle pays a bonus (the two words genuinely fuse),
// a streak pays more the longer it runs, and fast answers pay for the seconds
// left on the clock.
export function scoreFor(word, split, streakBefore, secondsLeft) {
  const lengthBonus = Math.max(0, word.length - 4) * 20;
  const overlapBonus = split.p + split.s > word.length ? 30 : 0;
  const streakBonus = streakBefore * 25;
  const timeBonus = Math.max(0, Math.round(secondsLeft));
  return 100 + lengthBonus + overlapBonus + streakBonus + timeBonus;
}

// The grade for a finished game of 10 rounds.
export function gradeFor(score) {
  if (score >= 1500) return 'S';
  if (score >= 1200) return 'A';
  if (score >= 900) return 'B';
  if (score >= 600) return 'C';
  return 'D';
}
