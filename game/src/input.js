// input.js — keyboard and buttons, and nothing else. It translates what the
// player does into calls on the world, then lets render.js show the result.
// One rule: submitting an empty box does nothing, and a guess is only ever
// submitted once per keypress or click.

export function wireInput(game) {
  const form = document.getElementById('answer-form');
  const input = document.getElementById('answer-input');
  const submitBtn = document.getElementById('submit-btn');
  const hintBtn = document.getElementById('hint-btn');
  const skipBtn = document.getElementById('skip-btn');
  const nextBtn = document.getElementById('next-btn');
  const playBtn = document.getElementById('play-btn');
  const againBtn = document.getElementById('again-btn');

  if (playBtn) playBtn.addEventListener('click', () => game.start());
  if (againBtn) againBtn.addEventListener('click', () => game.playAgain());
  if (nextBtn) nextBtn.addEventListener('click', () => game.next());
  if (hintBtn) hintBtn.addEventListener('click', () => game.hint());
  if (skipBtn) skipBtn.addEventListener('click', () => game.skip());

  if (form && input) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) return;
      game.submit(value);
      // The render that follows rebuilds the form; keep the box focused only
      // while the round is still open.
      const fresh = document.getElementById('answer-input');
      if (fresh && game.world.roundState === 'playing') fresh.focus();
    });
    // Letters only in the box; the rule only ever sees a-z.
    input.addEventListener('input', () => {
      const clean = input.value.replace(/[^a-zA-Z]/g, '');
      if (clean !== input.value) input.value = clean;
    });
    // Enter is the form submit; Escape clears the box without submitting.
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') input.value = '';
    });
  }

  // Buttons are wired by id after every render; this file is called again
  // after each render, so a button never keeps a stale listener.
  if (submitBtn) submitBtn.addEventListener('click', () => form?.requestSubmit());
}
