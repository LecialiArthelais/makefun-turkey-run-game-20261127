# PARDON OR PLATE — Gobble's Great Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/LecialiArthelais/makefun-turkey-run-game-20261127/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/LecialiArthelais/makefun-turkey-run-game-20261127/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**Giblet the turkey has 1,500 metres to run — from the farmyard, through the barn, across the kitchen — to the Pardon Gate, before Farmer Bram turns him into Thanksgiving dinner.** A complete side-view escape runner: jump the fences, slide under the carving knives, dodge the bursting oven, hide in the haystacks, and chain corn into a ×8 combo on the way out.

![PARDON OR PLATE](screenshots/1-title.jpg)

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` → http://localhost:8080). No network, no build step — static files only.

| Control | Action |
|---|---|
| `←` / `→` or `A` / `D` | Run left / right |
| `Space` | Jump (double jump while the Golden Feather lasts) |
| `↓` | Hide in a haystack (3× per run) |
| `S` | Slide under swinging and thrown knives |
| `P` | Pause · `R` restart · `M` mute · `H` how to play |
| Mouse | On-screen buttons work the same way |

## The escape

1. **FARMYARD (0–500 m)** — learn the run: fences, haystacks, corn arcs, Bram patrolling behind you.
2. **THE BARN (500–1,000 m)** — knives start falling from the rafters and swinging from the beams; the oven joins in.
3. **THE KITCHEN (1,000–1,500 m)** — Bram chases hard, ovens burst, knives fly. Reach the **Pardon Gate** and you are pardoned.

- **Farmer Bram** — a 3-state AI: `PATROL` (keeps his distance) → `CHASE` (triggered by a hit, or when you dawdle) → `CORNER` (cuts in front of you at 1,400 m — jump clean over him or take the hit).
- **Hazards** — fences, haystacks, nets, gravy puddles, ovens (0.5 s telegraph, then a burst of flame), and three kinds of carving knife: falling, swinging, thrown.
- **Corn combo** — every corn is worth 100 × your combo, up to ×8. A near-miss on a knife or an oven pays **CLOSE! +250**.
- **Power-ups** — Golden Feather (shield + double jump for 10 s), Pumpkin Pie (+1 life), Gravy Boost (speed).
- **3 lives, 8 feats, best score** saved locally. Get caught and it is dinner; get pardoned and the gate stays open.

## Screenshots

Real renders of the game's own code, staged deterministically (`?shot=…&seed=7`):

| Shot | Frame |
|---|---|
| `1-title.jpg` | Title screen — the farm, Bram on patrol, Giblet ready to run |
| `2-run.jpg` | Mid-jump over a haystack in the barn — score 30,103 at 670 m, combo ×8 |
| `3-chase.jpg` | The money shot — Bram 3.5 m behind in CHASE, an oven about to burst, a knife in the air, `CLOSE! +250` |
| `4-escaped.jpg` | `PARDONED!` at the gate — score 71,501 in 01:08 |

## Tech

- Vanilla JS + Canvas 2D, zero libraries, zero external assets, zero network requests (verified: no `http` reference anywhere under `game/`).
- Procedural art drawn in code; SFX and a 112 BPM music loop synthesised with WebAudio — no audio files.
- Seeded RNG (mulberry32) throughout the simulation; no `Math.random` in the sim. The four screenshots are byte-identical across rebuilds.
- Jump feel tuned with a jump tuner: 3.5-tile jump, 0.35 s to apex, coyote time, jump buffer, variable jump height with a one-shot release cut.
- `window.render_game_to_text` + `window.advanceTime` hooks for scripted play-tests; `window.__shotReady` signals a staged frame.
- `main.ts` (Node 22, standard library only) copies `game/` + `screenshots/` into `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the vendored `vendor/makefun-game.ts` (copied from the kit, unchanged).

## Verification (this build)

- Node harness (`tmp/harness.mjs`): **ALL CHECKS PASSED** — title / run / chase / escaped staging, pause/resume, text hooks, `advanceTime`, and a blind 20 s play-test (289 m, caught as expected for a blind player).
- Interactive play-test in real headless Chromium (CDP): **10/10 checks passed** — title → Enter → live play → P pause/resume → caught → R restart → escaped screen, plus zero external network requests.
- Determinism: the four screenshots are byte-identical across three consecutive shoots; `main.ts` run twice from a read-only working directory exits 0 with byte-identical output, and its `dossier.json` is byte-identical to a fresh `buildDossier` run from the kit.
