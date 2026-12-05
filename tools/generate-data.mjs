// generate-data.mjs — builds the word data BLEND ships with.
//
// Reads the google-10000-english frequency list (public, common English words)
// plus a hand list of classic portmanteau words, then:
//   1. writes game/data/words.js — the validation dictionary (one space-separated string)
//   2. writes game/data/pairs.json — the puzzle pairs, each with every blend that solves it
//
// A blend is valid when the guessed word W is in the dictionary and:
//   * W starts with at least 2 letters of the first word A and ends with at
//     least 2 letters of the second word B;
//   * the two chunks together cover the whole word (at most 2 letters of overlap);
//   * at least one chunk is 3+ letters;
//   * W is not a trivial mutation of a parent: it may not contain A or B whole
//     unless the other parent is truncated by 3+ letters (so "frenemy" counts
//     but "butterfly" and "teacher" do not), and it may not share all but two
//     letters of a parent's start or end (so plurals like "affairs" and noun
//     forms like "activation" do not count).
// That is the same rule the game itself enforces in src/blend.js — the
// generator and the game agree, so any blend a player finds that follows the
// rule is accepted even if it is not in the precomputed list.
//
// The full pair space is millions wide, so the generator never holds it: for
// each blend word it keeps only its best few pairs, then recomputes every
// solution for the 180 pairs it finally picks.
//
// Run: node tools/generate-data.mjs   (from the repository root)
// Inputs it reads: /tmp/google10k.txt (downloaded once; see README for the source)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Classic portmanteau words that are real English but too rare for a top-10000
// frequency list. Every one of them is a genuine word, not invented.
const EXTRA_WORDS = [
  'brunch', 'smog', 'spork', 'motel', 'frenemy', 'glamping', 'bromance',
  'webinar', 'vlog', 'chortle', 'ginormous', 'hangry', 'mansplain', 'selfie',
  'emoticon', 'workaholic', 'infomercial', 'docudrama', 'mockumentary',
  'edutainment', 'advertorial', 'podcast', 'blog', 'blurb', 'guesstimate',
  'romcom', 'dramedy', 'biopic', 'telethon', 'sitcom', 'animatronics',
  'cyborg', 'modem', 'pixel', 'malware', 'netiquette', 'netizen',
  'brangelina', 'chillax', 'staycation', 'infotainment', 'docuseries',
  'shopaholic', 'chocoholic', 'alcopop', 'fanzine', 'webisode',
  'blogosphere', 'cyberspace', 'bitcoin', 'username', 'download', 'upload',
  'screenshot', 'keyboard', 'laptop', 'desktop', 'software', 'hardware',
  'firmware', 'vaporware', 'shareware', 'freeware', 'groupware',
  'middleware', 'bloatware', 'spambot', 'chatbot', 'robocall', 'robocop',
  'biotech', 'nanotech',
  // Prompt words for the classic pairs that sit outside the top-10000 list.
  'spoon',
];

// Names and brand words that sneak into a frequency list but make bad prompts.
const DENY = new Set([
  'ambien', 'andrew', 'andrea', 'andreas', 'anderson', 'alexander', 'alexandra',
  'michael', 'jennifer', 'jessica', 'matthew', 'daniel', 'anthony', 'robert',
  'william', 'richard', 'charles', 'thomas', 'donald', 'ronald', 'james',
  'john', 'mary', 'patricia', 'linda', 'elizabeth', 'barbara', 'susan',
  'joseph', 'david', 'sarah', 'karen', 'nancy', 'lisa', 'betty', 'margaret',
  'sandra', 'ashley', 'kimberly', 'emily', 'michelle', 'amanda', 'melissa',
  'stephanie', 'rebecca', 'sharon', 'laura', 'cynthia', 'kathleen', 'amy',
  'angela', 'ruth', 'anna', 'brenda', 'pamela', 'nicole', 'emma', 'samantha',
  'katherine', 'christine', 'debra', 'rachel', 'carolyn', 'janet', 'virginia',
  'maria', 'olivia', 'heather', 'helen', 'diane', 'julie', 'joyce', 'victoria',
  'kelly', 'christina', 'lauren', 'joan', 'evelyn', 'judith',
  'hannah', 'martha', 'jacqueline', 'frances', 'gloria', 'teresa',
  'madison', 'janice', 'grace', 'julia', 'judy', 'theresa', 'rose',
  'beverly', 'denise', 'amber', 'danielle', 'abigail', 'brittany', 'natalie',
  'diana', 'alexis', 'lori', 'george', 'kenneth', 'steven', 'edward', 'brian',
  'kevin', 'jason', 'jeffrey', 'ryan', 'jacob', 'gary', 'nicholas', 'eric',
  'jonathan', 'stephen', 'larry', 'justin', 'scott', 'brandon', 'benjamin',
  'samuel', 'gregory', 'frank', 'raymond', 'patrick', 'jack',
  'dennis', 'jerry', 'tyler', 'aaron', 'jose', 'adam', 'henry', 'nathan',
  'douglas', 'zachary', 'kyle', 'noah', 'ethan', 'jeremy', 'harold', 'keith',
  'christian', 'roger', 'gerald', 'carl', 'terry', 'sean', 'austin',
  'arthur', 'lawrence', 'jesse', 'jordan', 'bryan', 'billy', 'bruce',
  'gabriel', 'logan', 'alan', 'juan', 'albert', 'willie', 'philip',
  'russell', 'bobby', 'victor', 'martin', 'ernest', 'phillip',
  'craig', 'shawn', 'clarence', 'chris', 'johnny',
  'earl', 'jimmy', 'antonio', 'danny', 'tony', 'louis', 'mike',
  'stanley', 'leonard', 'dale', 'manuel', 'rodney', 'curtis',
  'norman', 'allen', 'marvin', 'vincent', 'glenn', 'jeffery', 'travis',
  'jeff', 'chad', 'lee', 'melvin', 'alfred', 'francis',
  'joel', 'edwin', 'mario', 'roscoe', 'troy', 'frederick', 'simon', 'donna',
  'graham', 'abraham', 'madonna', 'beatles', 'seattle', 'madrid', 'paraguay',
  'flickr', 'myspace', 'mysimon', 'abortion', 'anal', 'oliver', 'denver', 'denmark',
  // Months, weekdays, big brands and cities.
  'january', 'february', 'march', 'april', 'june', 'july', 'august',
  'september', 'october', 'november', 'december',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'google', 'facebook', 'youtube', 'twitter', 'instagram', 'amazon', 'apple',
  'microsoft', 'samsung', 'netflix', 'disney', 'london', 'paris', 'berlin',
  'tokyo', 'beijing', 'shanghai', 'york', 'boston', 'chicago', 'dallas',
]);

// Pairs that are mechanically valid but wrong for a casual game (loaded topic,
// or a solution that is just the noun form of a parent).
const PAIR_DENY = new Set([
  'transfer|sexual', // transexual — loaded topic, non-standard spelling
  'disabled|ability', // disability — just the noun form of the first parent
]);

const freq = readFileSync('/tmp/google10k.txt', 'utf8')
  .split('\n')
  .map((w) => w.trim())
  .filter((w) => /^[a-z]{3,10}$/.test(w) && !DENY.has(w));
const rank = new Map(freq.map((w, i) => [w, i]));
const dict = new Set(freq);
for (const w of EXTRA_WORDS) dict.add(w);
const words = [...dict].sort();
console.log(`dictionary: ${words.length} words`);

function lcp(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}
function lcs(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
}

// The blend rule, shared with src/blend.js (same constants, same checks).
// Returns the chunk split { p, s } for the best split, or null if invalid.
export function blendSplit(w, a, b) {
  if (w.length < 4 || w === a || w === b) return null;
  // Nearly a parent with a tail/head change: a plural ("affairs"), a noun
  // form ("activation"). Short parents share 2-3 letters with real blends
  // ("motel"/"motor"), so the gate is all-but-one or 7+ shared letters.
  if (lcp(w, a) >= a.length - 1 || lcp(w, a) >= 7) return null;
  if (lcp(w, b) >= b.length - 1 || lcp(w, b) >= 7) return null;
  if (lcs(w, a) >= a.length - 1 || lcs(w, a) >= 7) return null;
  // (LCS with B is NOT policed: real blends end with most of B, e.g. brunch/lunch.)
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
  return best;
}

// Index words by every prefix (length >= 2) and suffix (length >= 2).
const byPrefix = new Map();
const bySuffix = new Map();
for (const w of words) {
  for (let p = 2; p <= w.length; p++) {
    const pre = w.slice(0, p);
    if (!byPrefix.has(pre)) byPrefix.set(pre, []);
    byPrefix.get(pre).push(w);
  }
  for (let s = 2; s <= w.length; s++) {
    const suf = w.slice(w.length - s);
    if (!bySuffix.has(suf)) bySuffix.set(suf, []);
    bySuffix.get(suf).push(w);
  }
}
const commonness = (w) => rank.get(w) ?? 10000;

// For one candidate blend W, the best few (A, B) it solves.
function bestPairsFor(w, limit = 3) {
  const out = [];
  for (let p = 2; p < w.length; p++) {
    const pre = w.slice(0, p);
    const candidatesA = (byPrefix.get(pre) ?? [])
      .filter((a) => a !== w && a.length >= 4 && a.length <= 9)
      .sort((x, y) => commonness(x) - commonness(y))
      .slice(0, 2);
    if (!candidatesA.length) continue;
    for (let s = 2; s < w.length; s++) {
      const suf = w.slice(w.length - s);
      const candidatesB = (bySuffix.get(suf) ?? [])
        .filter((b) => b !== w && b.length >= 4 && b.length <= 9)
        .sort((x, y) => commonness(x) - commonness(y))
        .slice(0, 2);
      if (!candidatesB.length) continue;
      for (const a of candidatesA) {
        for (const b of candidatesB) {
          if (a === b) continue;
          const split = blendSplit(w, a, b);
          if (!split) continue;
          out.push({ a, b, w, p: split.p, s: split.s, score: w.length * 2 + split.p + split.s });
        }
      }
    }
  }
  out.sort((x, y) => y.score - x.score);
  return out.slice(0, limit);
}

// Collect pairs: key "a|b" -> { a, b, bestW, score }. One pass over blend words,
// keeping only the best few pairs per word — the full pair space is millions.
const pairs = new Map();
let blendWords = 0;
for (const w of words) {
  if (w.length < 4) continue;
  const sols = bestPairsFor(w);
  if (!sols.length) continue;
  blendWords += 1;
  for (const sol of sols) {
    const key = `${sol.a}|${sol.b}`;
    const prev = pairs.get(key);
    if (!prev || sol.score > prev.score) {
      pairs.set(key, { a: sol.a, b: sol.b, bestW: sol.w, bestP: sol.p, bestS: sol.s, score: sol.score });
    }
  }
}
console.log(`blend words: ${blendWords}; distinct pairs (capped): ${pairs.size}`);

// Every blend that solves one pair: recompute fully, but only for the pairs we keep.
function allSolutionsFor(a, b) {
  const found = new Map();
  for (const w of words) {
    if (w.length < 4 || w === a || w === b) continue;
    const split = blendSplit(w, a, b);
    if (!split) continue;
    const prev = found.get(w);
    if (!prev || split.p + split.s > prev.p + prev.s) found.set(w, { w, ...split });
  }
  const out = [...found.values()]
    .sort((x, y) => y.w.length + y.p + y.s - (x.w.length + x.p + x.s));
  // The famous blend is the one the reveal shows first: "breach" ties with
  // "brunch" on every chunk metric, but brunch is the answer players know.
  const first = FIRST_SOLUTION[`${a}|${b}`];
  if (first) {
    const i = out.findIndex((s) => s.w === first);
    if (i > 0) out.unshift(out.splice(i, 1)[0]);
  }
  return out.slice(0, 3);
}

// For pairs where two solutions tie on every chunk metric, the famous blend
// goes first in the reveal.
const FIRST_SOLUTION = {
  'breakfast|lunch': 'brunch',
  'motor|hotel': 'motel',
  'spoon|fork': 'spork',
  'friend|enemy': 'frenemy',
};

function pairDifficulty(pair) {
  return Math.max(pair.a.length, pair.b.length) <= 6 && pair.bestW.length <= 7 ? 1
    : Math.max(pair.a.length, pair.b.length) <= 8 ? 2 : 3;
}

// The famous blends every player already knows. These are seeded into the
// deck first (round 1 is always BREAKFAST + LUNCH = BRUNCH) so the game
// opens on a word everyone recognises, then the generated pairs take over.
const CLASSICS = [
  ['breakfast', 'lunch'],
  ['motor', 'hotel'],
  ['spoon', 'fork'],
  ['friend', 'enemy'],
];

const sorted = [...pairs.values()].sort((x, y) => y.score - x.score);
const picked = [];
const usedA = new Map();
const usedB = new Map();
const seen = new Set();
const want = { 1: 60, 2: 60, 3: 60 };
function takePair(a, b) {
  const key = `${a}|${b}`;
  if (seen.has(key)) return false;
  const solutions = allSolutionsFor(a, b);
  if (!solutions.length) return false;
  const best = solutions[0];
  const pair = { a, b, bestW: best.w, bestP: best.p, bestS: best.s, score: best.w.length * 2 + best.p + best.s, solutions, difficulty: pairDifficulty({ a, b, bestW: best.w }) };
  picked.push(pair);
  seen.add(key);
  usedA.set(a, (usedA.get(a) ?? 0) + 1);
  usedB.set(b, (usedB.get(b) ?? 0) + 1);
  want[pair.difficulty] -= 1;
  return true;
}
for (const [a, b] of CLASSICS) takePair(a, b);
for (const pair of sorted) {
  if (seen.has(`${pair.a}|${pair.b}`)) continue;
  const d = pairDifficulty(pair);
  if ((want[d] ?? 0) <= 0) continue;
  if (PAIR_DENY.has(`${pair.a}|${pair.b}`)) continue;
  if ((usedA.get(pair.a) ?? 0) >= 2 || (usedB.get(pair.b) ?? 0) >= 2) continue;
  pair.difficulty = d;
  pair.solutions = allSolutionsFor(pair.a, pair.b);
  if (!pair.solutions.length) continue; // cannot happen, but be safe
  picked.push(pair);
  seen.add(`${pair.a}|${pair.b}`);
  usedA.set(pair.a, (usedA.get(pair.a) ?? 0) + 1);
  usedB.set(pair.b, (usedB.get(pair.b) ?? 0) + 1);
  want[d] -= 1;
  if (want[1] <= 0 && want[2] <= 0 && want[3] <= 0) break;
}
console.log('picked:', picked.length, 'by difficulty:',
  [1, 2, 3].map((d) => `${d}:${picked.filter((p) => p.difficulty === d).length}`).join(' '));
for (const d of [1, 2, 3]) {
  console.log(`--- difficulty ${d} ---`);
  for (const p of picked.filter((x) => x.difficulty === d)) {
    console.log(`  ${p.a} + ${p.b} = ${p.solutions.map((s) => s.w).join(' / ')}`);
  }
}

// Write the dictionary as one compact string, and the pairs as a JS module
// (a module import, not a fetch, so the game works from any static host).
const wordsJs = `// The validation dictionary: common English words (google-10000-english,\n// 3-10 letters) plus classic portmanteau words. One space-separated string\n// so the file stays small; the game turns it into a Set at load time.\nexport const WORDS = new Set(${JSON.stringify(words.join(' '))}.split(' '));\n`;
writeFileSync(join(root, 'game', 'data', 'words.js'), wordsJs);
const pairsJson = picked.map(({ a, b, solutions, difficulty }) => ({ a, b, solutions, difficulty }));
const pairsJs = `// The puzzle pairs. Each pair has every blend that solves it (up to 3),\n// best first. Generated by tools/generate-data.mjs — do not edit by hand.\nexport const PAIRS = ${JSON.stringify(pairsJson, null, 1)};\n`;
writeFileSync(join(root, 'game', 'data', 'pairs.js'), pairsJs);
console.log('wrote game/data/words.js and game/data/pairs.js');
