# blend-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jsjsjkdksks/blend-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jsjsjkdksks/blend-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

BLEND is the portmanteau game: two words go in, one brand-new word comes out. BREAKFAST + LUNCH = BRUNCH. MOTOR + HOTEL = MOTEL. SPOON + FORK = SPORK. Ten rounds, thirty seconds each, and any real word that follows the rule scores — the game checks the rule, not a list, so a blend nobody precomputed still counts.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network: the game is plain static files under `game/`, and it runs from any static host.

## How to play

1. You get two words. Smash them together into one real word.
2. Your word must **start with the start** of the first word and **end with the end** of the second — at least two letters from each, and the two chunks together have to cover the whole word.
3. Longer blends, overlaps (where the two words genuinely fuse in the middle) and streaks pay more. A wrong guess costs nothing but the seconds it took.

The first round is always BREAKFAST + LUNCH, so the rule teaches itself. The deck then rises through 180 pairs — easy, medium, hard — generated from a real English word list and checked by hand for proper nouns, brand names and cheap plurals.

## Layout

- `game/` — the playable game. `index.html` + `style.css`, and `src/` split by job: `blend.js` (the one rule + scoring), `random.js` (seeded shuffle), `world.js` (rounds, timer, streak, score), `render.js` (screens), `input.js` (keyboard + buttons), `shots.js` (screenshot scenes), `main.js` (boot). `data/words.js` is the validation dictionary (8,677 common English words plus classic portmanteaus); `data/pairs.js` is the 180 pairs.
- `tools/generate-data.mjs` — builds the word data from the google-10000-english list. `tools/test-blend.mjs` — unit tests for the rule, the deck and the scoring (`node tools/test-blend.mjs`).
- `main.ts` — hands the game to the make.fun grader: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored library in `vendor/makefun-game.ts`. Run it locally with `MAKEFUN_OUTPUT_DIR=out node main.ts`.
- `screenshots/` — three renders of the game itself, staged by `?shot=start|play|end&seed=1`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=2yy54hmq&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
