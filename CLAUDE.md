# Tanimos for Board Game Arena

## What this is

A Board Game Arena implementation of Tanimos, an original game designed by Jeff Mlakar: a
dominoes-like game played with Tangram shapes. Studio project name: `tanimos` (numeric game id for
the lobby URL: 17022). The project is private on Studio and has not been released.

## Layout

| Path | What |
|---|---|
| `tanimos/` | The BGA project folder (this is what is deployed) |
| `tanimos/modules/js/geo.js` + `modules/php/Geo/Geo.php`, `Board.php` | The rules geometry, written twice (JS and PHP) and kept identical by tests |
| `tanimos/modules/js/bot.js` + `modules/php/Geo/Bot.php` | The bot (zombie player, test driver, simulator) |
| `tanimos/modules/js/Game.js`, `render.js`, `boardview.js`, `tanimos.css` | The interface: everything is SVG generated from the geometry, no image files |
| `tanimos/modules/php/Material/Goals.php`, `data/goals.json` | The 36 goal cards. **Generated** by `tools/build_goals.py`; do not edit by hand |
| `tanimos/tests/` | `geo.test.mjs`, `bot.test.mjs` (Node), `geo_test.php`, `selfplay.php` (PHP) |
| `tools/` | Card digitising (`extract_goals.py`, `build_goals.py`), the playtest simulator (`sim.mjs`) |
| `docs/` | `RULES.md` (rule book), `RULES-ANALYSIS.md` (rulings and open questions), `GOALS-ANALYSIS.md`, `SUPPLY-MECHANICS.md`, `FUTURE-IMPROVEMENTS.md`, `SESSION-NOTES.md` |
| `references/`, `prompts/` | The designer's source material. Do not change |
| `art/` | First drafts of box, icon and banner art (`make_art.py`); superseded by `production/` |
| `production/` | The production kit: print-and-play PDFs, rule book, box art, 3D renders, BGA media. **Generated** (`production/README.md`); `out/` is committed, `build/` is not |

## Knowledge base

How to develop, deploy and test for BGA Studio is documented in the BGAStudioWork repository
(`C:\GitHubPersonal\BGAStudioWork`). Read `docs/README.md` there and use the `bga-studio` skill.
Game-specific lessons from this project are in its `docs/09-field-notes-tanimos.md`.

## Rules

- `docs/RULES.md` is the rules text and the source of truth for game behaviour.
- `docs/RULES-ANALYSIS.md` records rulings and open questions. Never guess a rule silently: add a
  ruling there, mark it in RULES.md with **[ruling]**, and tell the designer.
- The game is still being designed. Mechanics (piece supply, scores on cards, target score) are
  expected to change; keep them behind options and constants.

## Conventions

- Frontend: plain JavaScript ES modules, no build step.
- Points are 4 integers `[p0,p1,p2,p3]` on the basis (1,0), (√2/2,√2/2), (0,1), (-√2/2,√2/2), y down.
  No floats in rules code. Orientation 0–7 = rotation by 45° steps, 8–15 = mirrored then rotated.
- Any change to `geo.js` must be mirrored in `Geo.php`/`Board.php` (and bot.js ↔ Bot.php), then:
  `node tanimos/tests/gen_vectors.mjs && php tanimos/tests/geo_test.php`.
- Player identifiers in game data are player numbers (`setUseNo(true)`).
- States: `DraftPiece` (20) → [`ChooseRefill` (21), only with the "draw two" option] → `NextPlayer` (30)
  → `PlacePiece` (10) → `DraftPiece` …, `EndScore` (98).
- One PHP state class per state in `modules/php/States/`. Every action validates on the server from
  fresh data. Every player state has a working `zombie`.
- All information is public in this game (goal cards and caches are face up).
- `actRotateGoal` (a player turns one of their own goal cards; display only) is the one action
  allowed out of turn: `#[CheckAction(false)]`, declared on all three player states, body in
  `Game::rotateGoal`, stored in the `goalRot` global. A new player state must declare it too.

## Commands

```
node --test tanimos/tests/geo.test.mjs tanimos/tests/bot.test.mjs      # JS rules and bot
node tanimos/tests/gen_vectors.mjs && php tanimos/tests/geo_test.php   # PHP agrees with JS
php tanimos/tests/selfplay.php 6 2                                     # 6 PHP bot games, 2 players
node tools/sim.mjs 150 --players=2,3,4 --modes=choose,random           # playtest simulation
python tools/build_goals.py                                            # regenerate the goal cards
python C:\GitHubPersonal\BGAStudioWork\tools\bga_sync.py push tanimos  # deploy to Studio
```

In the browser console of a test table: `await tanimos.botAction()` plays the viewer's turn.

## Boundaries

- Deploying to Studio and creating, playing and stopping test tables is allowed.
- Do not request alpha status, create a production build, make the project public, or change
  anything on boardgamearena.com without an explicit instruction.
- Never commit passwords, the BGA welcome email or SSH keys.
