// world.js — the game state machine. No DOM here: it owns the deck, the
// rounds, the timer, the streak and the score, and answers one question at a
// time. render.js turns this state into a screen; input.js turns keys and
// clicks into calls on this object.
//
// A game is 10 rounds. Round 1 is always BREAKFAST + LUNCH = BRUNCH — the
// blend everyone knows, so the first round teaches the rule. The other three
// famous blends (MOTEL, SPORK, FRENEMY) follow in rounds 2-4, then the deck
// rises through the generated pairs: easy, then medium, then hard.

import { validateGuess, scoreFor, gradeFor } from './blend.js';
import { mulberry32, shuffle } from './random.js';

export const ROUNDS = 10;
export const ROUND_SECONDS = 30;

const CLASSIC_PAIRS = [
  ['breakfast', 'lunch'],
  ['motor', 'hotel'],
  ['spoon', 'fork'],
  ['friend', 'enemy'],
];

export function buildDeck(pairs, seed) {
  const rand = mulberry32(seed);
  const byKey = new Map(pairs.map((p) => [`${p.a}|${p.b}`, p]));
  const classics = CLASSIC_PAIRS.map((k) => byKey.get(k.join('|'))).filter(Boolean);
  const rest = pairs.filter((p) => !CLASSIC_PAIRS.some(([a, b]) => a === p.a && b === p.b));
  const easy = shuffle(rest.filter((p) => p.difficulty === 1), rand);
  const medium = shuffle(rest.filter((p) => p.difficulty === 2), rand);
  const hard = shuffle(rest.filter((p) => p.difficulty === 3), rand);
  const deck = [
    classics[0], // round 1: brunch, always
    ...shuffle(classics.slice(1), rand), // rounds 2-4: the other famous blends
    ...easy.slice(0, 2),
    ...medium.slice(0, 2),
    ...hard.slice(0, 2),
  ].filter(Boolean);
  return deck.slice(0, ROUNDS);
}

export function createWorld(pairs, dict, seed) {
  const deck = buildDeck(pairs, seed);
  const world = {
    screen: 'title', // title | play | final
    deck,
    roundIndex: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    solved: 0,
    timeLeft: ROUND_SECONDS,
    timerOn: false,
    roundState: 'playing', // playing | solved | missed
    guesses: [], // { word, ok, reason } for this round
    feedback: null, // { kind, word, split, points, breakdown } shown after a guess
    hintShown: false,
    results: [], // one entry per finished round
    onTick: null, // render.js sets this to refresh the timer bar
    onChange: null, // render.js sets this to re-render on state changes
  };

  function pair() {
    return deck[world.roundIndex];
  }

  function emit() {
    if (world.onChange) world.onChange();
  }

  function startRound() {
    world.roundState = 'playing';
    world.guesses = [];
    world.feedback = null;
    world.hintShown = false;
    world.timeLeft = ROUND_SECONDS;
    world.timerOn = true;
    emit();
  }

  function finishRound(solved, word, split, points) {
    world.timerOn = false;
    world.roundState = solved ? 'solved' : 'missed';
    const p = pair();
    world.results.push({
      a: p.a,
      b: p.b,
      solved,
      word: word ?? null,
      split: split ?? null,
      points: points ?? 0,
      solutions: p.solutions,
    });
    if (solved) {
      world.solved += 1;
      world.streak += 1;
      world.bestStreak = Math.max(world.bestStreak, world.streak);
    } else {
      world.streak = 0;
    }
    emit();
  }

  return {
    world,
    pair,

    start() {
      world.screen = 'play';
      world.roundIndex = 0;
      world.score = 0;
      world.streak = 0;
      world.bestStreak = 0;
      world.solved = 0;
      world.results = [];
      startRound();
    },

    // One second of clock. Called by the interval main.js owns.
    tick() {
      if (!world.timerOn || world.roundState !== 'playing') return;
      world.timeLeft = Math.max(0, world.timeLeft - 1);
      if (world.onTick) world.onTick();
      if (world.timeLeft <= 0) this.timeout();
    },

    submit(raw) {
      if (world.screen !== 'play' || world.roundState !== 'playing') return;
      const p = pair();
      const result = validateGuess(raw, p.a, p.b, dict);
      const word = raw.toLowerCase().replace(/[^a-z]/g, '');
      if (!result.ok) {
        world.guesses.push({ word, ok: false, reason: result.reason });
        world.feedback = { kind: 'wrong', word, reason: result.reason };
        emit();
        return;
      }
      const points = scoreFor(word, result.split, world.streak, world.timeLeft);
      world.score += points;
      world.guesses.push({ word, ok: true, reason: null });
      world.feedback = { kind: 'solved', word, split: result.split, points };
      finishRound(true, word, result.split, points);
    },

    skip() {
      if (world.screen !== 'play' || world.roundState !== 'playing') return;
      const p = pair();
      world.feedback = { kind: 'skipped', solutions: p.solutions };
      finishRound(false, null, null, 0);
    },

    timeout() {
      if (world.screen !== 'play' || world.roundState !== 'playing') return;
      const p = pair();
      world.feedback = { kind: 'timeout', solutions: p.solutions };
      finishRound(false, null, null, 0);
    },

    hint() {
      if (world.screen !== 'play' || world.roundState !== 'playing') return;
      world.hintShown = true;
      emit();
    },

    next() {
      if (world.screen !== 'play') return;
      if (world.roundIndex + 1 >= ROUNDS) {
        world.screen = 'final';
        world.timerOn = false;
        world.isNewBest = world.score > 0 && world.score > this.best();
        this.saveBest();
        emit();
        return;
      }
      world.roundIndex += 1;
      startRound();
    },

    playAgain() {
      this.start();
    },

    grade() {
      return gradeFor(world.score);
    },

    best() {
      try {
        return Number(localStorage.getItem('blend-best') ?? 0) || 0;
      } catch {
        return 0;
      }
    },

    saveBest() {
      try {
        if (world.score > this.best()) localStorage.setItem('blend-best', String(world.score));
      } catch {
        // Private mode: the game still works, the best score just isn't kept.
      }
    },
  };
}
