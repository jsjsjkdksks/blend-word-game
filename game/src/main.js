// main.js — boot. Loads the data, builds the world, renders the first screen,
// owns the one-second clock, and re-wires the input after every render.
// URL parameters: ?shot=start|play|end stages a screenshot scene (see
// shots.js); ?seed=N fixes the deck shuffle (default: the clock).

import { WORDS } from '../data/words.js';
import { PAIRS } from '../data/pairs.js';
import { createWorld, ROUND_SECONDS } from './world.js';
import { render, updateTimer } from './render.js';
import { wireInput } from './input.js';
import { stageShot, markReady } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? Date.now() % 2147483647) || 1;
const shot = params.get('shot');

const game = createWorld(PAIRS, WORDS, seed);
const { world } = game;

world.onChange = () => {
  render(game);
  wireInput(game);
  if (shot) markReady();
};
world.onTick = () => updateTimer(world);

render(game);
wireInput(game);

// The clock: one tick a second, owned here so the world stays DOM-free.
setInterval(() => game.tick(), 1000);

// A screenshot scene plays the real game, then the first render marks ready.
if (shot) {
  stageShot(game, shot, seed);
  render(game);
  wireInput(game);
  markReady();
} else {
  markReady();
}

// Keep the answer box focused while the round is open; a click anywhere on
// the play screen that is not a button brings the focus back.
document.addEventListener('click', (event) => {
  const input = document.getElementById('answer-input');
  if (input && world.screen === 'play' && world.roundState === 'playing' && !event.target.closest('button, input, a')) {
    input.focus();
  }
});
