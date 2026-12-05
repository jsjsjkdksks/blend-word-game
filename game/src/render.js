// render.js — turns the world state into a screen. It owns the DOM and
// nothing else: no rules (blend.js), no state transitions (world.js).
// The timer ticks once a second, and re-rendering the whole screen on every
// tick would steal the keyboard focus from the answer box — so the tick
// updates only the timer bar, while state changes re-render the screen.

import { gradeFor } from './blend.js';

const $ = (id) => document.getElementById(id);

// One word, each letter coloured by where it came from: the start of A in
// amber, the end of B in teal, the letters both parents share in violet.
export function breakdownHTML(word, split) {
  const w = word.toUpperCase();
  const { p, s } = split;
  let out = '';
  for (let i = 0; i < w.length; i++) {
    const fromA = i < p;
    const fromB = i >= w.length - s;
    const cls = fromA && fromB ? 'overlap' : fromA ? 'from-a' : fromB ? 'from-b' : 'plain';
    out += `<span class="letter ${cls}">${w[i]}</span>`;
  }
  return `<span class="blend-word">${out}</span>`;
}

// A parent word with the chunk the blend used lit up, the rest dimmed.
function parentHTML(word, used, side) {
  const w = word.toUpperCase();
  let out = '';
  for (let i = 0; i < w.length; i++) {
    const usedLetter = side === 'a' ? i < used : i >= w.length - used;
    out += `<span class="letter ${usedLetter ? (side === 'a' ? 'from-a' : 'from-b') : 'unused'}">${w[i]}</span>`;
  }
  return `<span class="parent-word">${out}</span>`;
}

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function timerHTML(world) {
  const pct = Math.round((world.timeLeft / 30) * 100);
  const danger = world.timeLeft <= 10 ? ' danger' : '';
  return `<div class="timer${danger}" role="timer" aria-label="${world.timeLeft} seconds left">
    <div class="timer-fill" id="timer-fill" style="width:${pct}%"></div>
    <span class="timer-text" id="timer-text">${world.timeLeft}s</span>
  </div>`;
}

// The tick handler: move the bar, change the number, nothing else.
export function updateTimer(world) {
  const fill = $('timer-fill');
  const text = $('timer-text');
  if (!fill || !text) return;
  fill.style.width = `${Math.round((world.timeLeft / 30) * 100)}%`;
  text.textContent = `${world.timeLeft}s`;
  const timer = fill.closest('.timer');
  if (timer) timer.classList.toggle('danger', world.timeLeft <= 10);
}

function feedbackHTML(game) {
  const { world } = game;
  const fb = world.feedback;
  if (!fb) {
    return `<div class="feedback" aria-live="polite"><p class="feedback-hint">Type a word that starts with the start of one and ends with the end of the other.</p></div>`;
  }
  if (fb.kind === 'wrong') {
    const word = esc(fb.word.toUpperCase());
    const msg =
      fb.reason === 'not-word'
        ? `<strong>${word}</strong> isn’t in the dictionary. Try a real word.`
        : fb.reason === 'is-parent'
          ? `<strong>${word}</strong> is one of the two words — the blend has to be a <em>new</em> word.`
          : `<strong>${word}</strong> is a real word, but it doesn’t blend these two. It has to start with the start of one and end with the end of the other.`;
    return `<div class="feedback wrong" aria-live="polite"><p>${msg}</p></div>`;
  }
  if (fb.kind === 'solved') {
    const p = game.pair();
    return `<div class="feedback solved" aria-live="polite">
      <p class="feedback-big">${breakdownHTML(fb.word, fb.split)}</p>
      <p class="feedback-detail">${parentHTML(p.a, fb.split.p, 'a')} + ${parentHTML(p.b, fb.split.s, 'b')}</p>
      <p class="feedback-points">+${fb.points} points${world.streak > 1 ? ` · ${world.streak} in a row` : ''}</p>
    </div>`;
  }
  // skipped or timed out: show one blend that works, with the breakdown.
  const sol = fb.solutions[0];
  const p = game.pair();
  const headline = fb.kind === 'timeout' ? 'Time’s up!' : 'Skipped.';
  return `<div class="feedback missed" aria-live="polite">
    <p class="feedback-big">${headline} One blend that works:</p>
    <p class="feedback-big">${breakdownHTML(sol.w, sol)}</p>
    <p class="feedback-detail">${parentHTML(p.a, sol.p, 'a')} + ${parentHTML(p.b, sol.s, 'b')}</p>
  </div>`;
}

function playScreen(game) {
  const { world } = game;
  const p = game.pair();
  const done = world.roundState !== 'playing';
  const history = world.guesses
    .map((g) => `<span class="guess-chip ${g.ok ? 'good' : 'bad'}">${esc(g.word.toUpperCase())}${g.ok ? ' ✓' : ''}</span>`)
    .join('');
  const hint = world.hintShown
    ? `<p class="hint-text">One blend that works starts with <strong>${esc(p.solutions[0].w.slice(0, 2).toUpperCase())}</strong>…</p>`
    : '';
  return `<main class="screen play">
    <header class="hud">
      <span class="hud-item">Round <strong>${world.roundIndex + 1}/10</strong></span>
      <span class="hud-item">Score <strong>${world.score}</strong></span>
      <span class="hud-item">Streak <strong>${world.streak > 0 ? `🔥 ${world.streak}` : '—'}</strong></span>
    </header>
    ${timerHTML(world)}
    <section class="pair" aria-label="Blend these two words">
      <div class="parent-card a"><span class="parent-label">word one</span><span class="parent-big">${esc(p.a.toUpperCase())}</span></div>
      <div class="plus">+</div>
      <div class="parent-card b"><span class="parent-label">word two</span><span class="parent-big">${esc(p.b.toUpperCase())}</span></div>
    </section>
    <form class="answer" id="answer-form" autocomplete="off">
      <label class="answer-label" for="answer-input">Your blend</label>
      <input id="answer-input" type="text" maxlength="12" placeholder="type a word…" ${done ? 'disabled' : ''} autocapitalize="characters" spellcheck="false" />
      <div class="answer-buttons">
        <button type="submit" class="btn primary" id="submit-btn" ${done ? 'disabled' : ''}>Blend it</button>
        <button type="button" class="btn" id="hint-btn" ${done || world.hintShown ? 'disabled' : ''}>Hint</button>
        <button type="button" class="btn" id="skip-btn" ${done ? 'disabled' : ''}>Skip</button>
      </div>
    </form>
    ${hint}
    ${history ? `<div class="guess-history">${history}</div>` : ''}
    ${feedbackHTML(game)}
    ${done ? `<button class="btn primary big" id="next-btn">${world.roundIndex + 1 >= 10 ? 'See my score' : 'Next round'}</button>` : ''}
  </main>`;
}

function titleScreen(game) {
  const { world } = game;
  const best = game.best();
  return `<main class="screen title">
    <h1 class="logo">BLEND</h1>
    <p class="tagline">Fuse two words. Make a new one.</p>
    <section class="howto">
      <h2>How to play</h2>
      <ol>
        <li>You get two words. <strong>Smash them together</strong> into one real word.</li>
        <li>Your word must <strong>start with the start</strong> of the first word and <strong>end with the end</strong> of the second.</li>
        <li>Any real word that fits scores. Longer blends, overlaps and streaks pay more.</li>
      </ol>
      <div class="example">
        <p class="example-pair">${parentHTML('breakfast', 2, 'a')} + ${parentHTML('lunch', 4, 'b')}</p>
        <p class="example-arrow">↓</p>
        <p class="example-word">${breakdownHTML('brunch', { p: 2, s: 4 })}</p>
        <p class="example-note">BR from BREAKFAST, UNCH from LUNCH — a brand-new word.</p>
      </div>
    </section>
    <button class="btn primary big" id="play-btn">Play — 10 rounds, 30 seconds each</button>
    ${best > 0 ? `<p class="best-line">Best score so far: <strong>${best}</strong></p>` : ''}
    <p class="fineprint">180 pairs. Any real blend counts — the game checks the rule, not a list.</p>
  </main>`;
}

function finalScreen(game) {
  const { world } = game;
  const grade = gradeFor(world.score);
  const best = Math.max(game.best(), world.score);
  const longest = world.results.reduce((top, r) => (r.word && r.word.length > (top?.length ?? 0) ? r.word : top), null);
  const rows = world.results
    .map((r, i) => {
      const sol = r.solved ? r.word : r.solutions[0].w;
      const split = r.solved ? r.split : r.solutions[0];
      return `<li class="result-row ${r.solved ? 'solved' : 'missed'}">
        <span class="result-round">${i + 1}</span>
        <span class="result-pair">${esc(r.a.toUpperCase())} + ${esc(r.b.toUpperCase())}</span>
        <span class="result-word">${breakdownHTML(sol, split)}</span>
        <span class="result-points">${r.solved ? `+${r.points}` : '—'}</span>
      </li>`;
    })
    .join('');
  return `<main class="screen final">
    <p class="grade-label">Your grade</p>
    <p class="grade">${grade}</p>
    <p class="final-score">${world.score} points</p>
    <p class="final-stats">${world.solved}/10 blends found · best streak ${world.bestStreak}${longest ? ` · longest blend ${esc(longest.toUpperCase())}` : ''}</p>
    ${world.isNewBest ? '<p class="new-best">New best score!</p>' : `<p class="best-line">Best: <strong>${best}</strong></p>`}
    <ol class="results">${rows}</ol>
    <button class="btn primary big" id="again-btn">Play again — new deck</button>
    <p class="fineprint">Every round had at least one blend. The ones you missed are above, in violet and teal.</p>
  </main>`;
}

export function render(game) {
  const { world } = game;
  const app = $('app');
  if (!app) return;
  if (world.screen === 'title') app.innerHTML = titleScreen(game);
  else if (world.screen === 'play') app.innerHTML = playScreen(game);
  else app.innerHTML = finalScreen(game);
  const input = $('answer-input');
  if (input && world.screen === 'play' && world.roundState === 'playing') input.focus();
}
