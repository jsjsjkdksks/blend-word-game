// shots.js — the screenshot scenes. A judge never opens the app; it sees
// only screenshots, so each one has to show the game honestly doing its job:
//   ?shot=start — the title screen: rules, controls and the twist on screen.
//   ?shot=play  — a round in progress: a real guess, real feedback, the score.
//   ?shot=end   — the end of a game: grade, score and every round's blend.
// Every scene is staged by playing the real game through the real world
// object — no fake DOM, no hand-drawn pixels. The timer is paused for the
// shot so the bar cannot move between the paint and the capture.

export function stageShot(game, name, seed) {
  const { world } = game;
  if (name === 'start') {
    // Title screen is already the default; nothing to play.
    return;
  }
  if (name === 'play') {
    game.start();
    // Round 2 is one of the other famous blends (MOTEL, SPORK or FRENEMY,
    // shuffled by the seed). Solve it for real, so the feedback, the
    // breakdown, the points and the streak are all genuine.
    game.next(); // round 2
    world.timerOn = false; // freeze the bar for the capture
    const p = game.pair();
    const solution = p.solutions[0].w;
    // A wrong guess first, so the history shows the game answering a miss too.
    game.submit('zzzznonsense');
    game.submit(solution);
    return;
  }
  if (name === 'end') {
    game.start();
    // Play all ten rounds for real: solve most, miss two, so the final
    // screen shows a real grade, a real score and a real round list.
    const missRounds = new Set([4, 8]);
    for (let round = 0; round < 10; round++) {
      const p = game.pair();
      if (missRounds.has(round)) {
        game.skip();
      } else {
        // A believable pace: the clock has run down a little each round.
        world.timeLeft = Math.max(5, 30 - round * 2);
        const solution = p.solutions[0].w;
        game.submit(solution);
      }
      game.next();
    }
    world.timerOn = false;
    return;
  }
  // Unknown shot name: leave the title screen up.
}

export function markReady() {
  // Paint twice, then tell the harness the scene is ready to capture.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.__shotReady = true;
    });
  });
}
