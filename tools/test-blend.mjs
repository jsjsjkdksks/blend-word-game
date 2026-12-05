// test-blend.mjs — unit tests for the game's rules. Run: node tools/test-blend.mjs
// Exit code 0 means every check passed. These are the same checks the
// generator relied on when it built the pair list: if the game and the
// generator ever disagree about what counts as a blend, this fails first.
import { validateGuess, blendSplit, scoreFor, gradeFor } from '../game/src/blend.js';
import { buildDeck } from '../game/src/world.js';
import { WORDS } from '../game/data/words.js';
import { PAIRS } from '../game/data/pairs.js';

let passed = 0;
let failed = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) passed++;
  else {
    failed++;
    console.log(`FAIL ${name}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`);
  }
}
function isBlend(word, a, b) {
  return validateGuess(word, a, b, WORDS).ok;
}

// The classics every player knows must count.
check('brunch blends breakfast+lunch', isBlend('brunch', 'breakfast', 'lunch'), true);
check('brunch split', blendSplit('brunch', 'breakfast', 'lunch'), { p: 2, s: 4 });
check('motel blends motor+hotel', isBlend('motel', 'motor', 'hotel'), true);
check('spork blends spoon+fork', isBlend('spork', 'spoon', 'fork'), true);
check('frenemy blends friend+enemy', isBlend('frenemy', 'friend', 'enemy'), true);
check('chortle blends choose+turtle', isBlend('chortle', 'choose', 'turtle'), true);
check('advertorial blends advertise+editorial', isBlend('advertorial', 'advertise', 'editorial'), true);

// Compounds are not blends: they just stick the two words together.
check('butterfly is not a blend', isBlend('butterfly', 'butter', 'fly'), false);
check('driveway is not a blend', isBlend('driveway', 'drive', 'way'), false);
check('teacher is not a blend', isBlend('teacher', 'teach', 'er'), false);
check('weblog is not a blend', isBlend('weblog', 'web', 'log'), false);

// Plurals and noun forms of a parent are not blends either.
check('affairs is not a blend', isBlend('affairs', 'affair', 'chairs'), false);
check('answers is not a blend', isBlend('answers', 'answer', 'powers'), false);
check('activation is not a blend', isBlend('activation', 'activated', 'elevation'), false);

// Guessing a parent, a non-word, or a word that fits another pair fails.
check('a parent word is rejected', validateGuess('lunch', 'breakfast', 'lunch', WORDS).reason, 'is-parent');
check('a non-word is rejected', validateGuess('zzzznonsense', 'breakfast', 'lunch', WORDS).reason, 'not-word');
check('a real word that does not fit is rejected', validateGuess('brunch', 'smoke', 'fog', WORDS).reason, 'not-blend');
check('empty guess is rejected', validateGuess('', 'breakfast', 'lunch', WORDS).reason, 'empty');

// Every pair the generator shipped must have at least one solution the game
// itself accepts — and every listed solution must validate.
let badPairs = 0;
for (const pair of PAIRS) {
  for (const sol of pair.solutions) {
    const result = validateGuess(sol.w, pair.a, pair.b, WORDS);
    if (!result.ok) {
      badPairs++;
      console.log(`FAIL pair ${pair.a}+${pair.b}: listed solution ${sol.w} rejected (${result.reason})`);
    }
  }
  if (!pair.solutions.length) badPairs++;
}
check('all listed solutions validate', badPairs, 0);
check('180 pairs shipped', PAIRS.length, 180);

// Scoring: base 100, length pays, overlap pays, streak pays, time pays.
check('brunch with 30s left, no streak', scoreFor('brunch', { p: 2, s: 4 }, 0, 30), 170);
check('overlap bonus', scoreFor('advertorial', { p: 6, s: 6 }, 0, 0) > scoreFor('brunch', { p: 2, s: 4 }, 0, 0), true);
check('streak bonus grows', scoreFor('brunch', { p: 2, s: 4 }, 3, 0) - scoreFor('brunch', { p: 2, s: 4 }, 0, 0), 75);
check('grades', [gradeFor(1600), gradeFor(1300), gradeFor(1000), gradeFor(700), gradeFor(100)], ['S', 'A', 'B', 'C', 'D']);

// The deck: ten rounds, brunch first, all four classics inside, deterministic.
const deckA = buildDeck(PAIRS, 1);
const deckB = buildDeck(PAIRS, 1);
check('deck has 10 rounds', deckA.length, 10);
check('round 1 is breakfast+lunch', `${deckA[0].a}|${deckA[0].b}`, 'breakfast|lunch');
check('deck holds all four classics', CLASSICS_IN(deckA), true);
check('same seed, same deck', JSON.stringify(deckA), JSON.stringify(deckB));
check('different seed, different deck', JSON.stringify(deckA) !== JSON.stringify(buildDeck(PAIRS, 2)), true);
function CLASSICS_IN(deck) {
  const keys = new Set(deck.map((p) => `${p.a}|${p.b}`));
  return ['breakfast|lunch', 'motor|hotel', 'spoon|fork', 'friend|enemy'].every((k) => keys.has(k));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
