# Tanimos — session notes

## Session 1 — 23 December 2026

Request: `prompts/01_InitialPrompt.txt` (build Tanimos on BGA Studio, test it, playtest it,
analyse goals and mechanics, write the docs).

### What exists now

- **Studio project `tanimos`** (game id 17022), private, never submitted for alpha. The game is
  playable from setup to final ranking for 2–4 players.
- **Rules engine** in exact integer geometry, written in JavaScript and PHP and checked against
  each other (2,450 generated cases, all equal).
- **All 36 goal cards** digitised from `references/v4_TangramGoals_Easy*.png` by
  `tools/extract_goals.py`; shapes verified by eye against overlays; scores read by eye.
- **Interface**: SVG table (pan, zoom, rotate in 45° steps), snap-to-legal placement with turn,
  flip, confirm and cancel buttons next to the shape, goal hint before confirming, goal cards
  that their owner can turn, large tooltips, score track with shape markers, black-and-white and
  colour styles with a switch on the table, completed-card piles.
- **Options**: points to win 10 / 15 / 20; new shapes: chosen, random, "draw two, offer one", or
  drawn from a bag of tangram sets.
- **Bot** (PHP for zombie turns, JS twin for tests and simulations) and a **simulator**
  (`tools/sim.mjs`) that plays thousands of games under six supply mechanics.
- **Docs**: rule book, rulings, goal analysis, supply-mechanic proposals, future improvements.
- **Art**: generated box / icon / banner drafts in `art/out/` (not uploaded to Studio).

### Played on Studio (observed, not just read)

| Table | Setup | How it was played | Result |
|---|---|---|---|
| 1022706 | 2 players, 15 points, choose | First turns by hand through the interface (draft, replacement buttons, rotate with R, snap, confirm by button and by Enter); rest by the JS bot in two browser tabs | Ended 17–13 after 26 shapes; statistics filled in |
| 1027706 | 4 players, 10 points, random | Forged and out-of-turn actions from two seats; then the PHP zombie for every seat (▶ in the toolbar) | All forged actions rejected; ended 10–6–3–2 after 27 shapes |
| 1029706 | 2 players, 15 points, choose | JS bots; one goal-completing move made through the interface to check the hint and the scoring animation; replay opened and run to the end | Ended 16–11 after 17 shapes; replay ended in the same position |
| 1024806 | 2 players, 15 points, choose | `debug_stuck` to force "no shape fits": discard through the interface; forged placements (far away, overlapping) rejected with the right messages; zombies to the end | Ended 16–12; the discard and one outline goal are in the statistics |
| 1025806 | 3 players, 15 points, choose | PHP zombies for every seat | Ended 16–2–0 after 25 shapes |
| 1021906 | 2 players, 10 points, draw two | First draft and refill choice by hand through the interface; rest by the JS bots | Ended 10–7 after 15 shapes |
| 1025906 | 3 players, 15 points, bag | PHP zombies for every seat; bag contents watched in the interface | Ended 17–11–7 after 39 shapes; the bag was emptied and refilled several times |
| 1029906 | 3 players, 10 points, draw two | PHP zombies for every seat (covers the zombie of the refill choice) | Ended 12–6–3 after 28 shapes |

Also checked: page reload shows the same position as live play; spectator view; colour style;
narrow (phone-width) iframe renders, scaled by BGA.

### Bugs found by playing, all fixed

- Score markers were not positioned after a page reload (`gamedatas.players[].score` is not
  provided by the framework when `getAllDatas` builds its own player list).
- With 4 players two of the markers were clipped off the score track.
- Enter did not confirm a placement (BGA uses Enter for the chat).
- The player's own goal cards were below the table, out of view; they are now in a bar above it.

### Added after the designer's first look (same day)

- Buttons next to the shape being placed (turn, flip, confirm, cancel), shown once it has been
  set down, also where it does not fit. Turning skips orientations with no legal spot anywhere.
- A shape that was set down can still be moved: drag it, click elsewhere, or click it to pick it up.
- Players turn their own goal cards (the whole card turns); everyone sees it (`actRotateGoal`, allowed out of turn,
  stored in the `goalRot` global, notification `goalRotated`).
- A button on the table switches between colour and black and white.
- Played on table 1020316 (2 players): card turned out of turn and seen from the other seat
  after a reload; turning another player's card by a forged call rejected; shape dropped on a red
  spot, turned and confirmed with the on-table buttons. Zombies to the end: 10–7.

### Second round of feedback (same day)

The designer asked for two corrections; both are in commit `32f9fa9`.

- **Goal cards**: the whole card turns (numbers and labels too), not only the figure on it. The
  turn buttons are under the card and stay still. The tooltip shows the card upright.
- **Moving a shape after turning it**: a shape that was set down can be dragged, picked up by
  clicking it (it then follows the pointer until the next click), or set down elsewhere by
  clicking another place. It keeps its orientation.
- Bug found while testing: of two turn clicks sent at once, the server kept only one. The client
  now sends one request at a time, and only the latest position of each card.
- Played on table 1021416 (2 players): cards turned by 45°, 90° and 135° seen from the other seat
  after a reload; a flipped parallelogram set down on a red spot, dragged next to a triangle
  (snapped), picked up and set down again. Zombies to the end: 10–5.
- Not tried: dragging the shape and the turn buttons on a touch screen.

### Production kit (same day, evening)

Asked for: everything needed for the game on BGA and as a physical copy. It is in `production/`
(`production/README.md` lists every file and how to rebuild it).

- Print and play: goal cards (colour, black and white, backs, four player aids), shape sheets
  (colour, black and white, with mirrored backs), score track with offer mat, tuck box net, a
  six-page rule book, STL files of the five shapes for 3D printing.
- Pictures: five Blender renders (cover, table, close-up, cards, banner) of a real bot game
  (`tools/sim.mjs`, seed 5), box art (front, back, side, top) and a 3D box.
- BGA media in `production/out/bga/` in the sizes the Game Metadata Manager asks for, with the
  description texts in its README. **Nothing has been uploaded.**
- New ruling R18: a physical copy holds 84 shapes (twelve tangram sets), from a simulation of the
  shapes in play at the end of a game (`production/src/supply_stats.mjs`).
- The diagrams in the rule book are checked by the rules code (legal examples are legal, the
  illegal ones fail on the dots, the three goal examples score as exact, outline and mirror).
- Checked by eye: screenshots of every page and picture. Not checked: a printed page (true scale,
  front and back alignment, the tuck box folded), a 3D print of the STL files.
- Blender rendered on the CPU; the GPU (OptiX and CUDA) hung while loading kernels.

### Not done / not verified

- **Pushing is done by the designer**: `git push` from this machine is refused for both
  repositories (HTTP 403, the stored credential has no write access). Commits are made locally;
  the commits after `3fb8c4b` were still unpushed when this was written.
- Turn-based mode, dummy translations, a real phone.
- The bag is now filled during setup (before, at the first draw): deployed after the bag table
  was played, so not yet seen on a table.
- Card scores were read by eye from the images: worth one proof-read against the originals
  (`tools/build_goals.py`, the `SCORES` list).
- Art is not uploaded and the game page has no description: the files and texts are ready in
  `production/out/bga/`.
- Rulings in `RULES-ANALYSIS.md` are my interpretations until the designer confirms them.

### Where to pick up

1. Designer's answers to the questions in `RULES-ANALYSIS.md` and the choice of supply mechanic.
2. A human game (designer vs. Claude, or designer vs. friends on Studio).
3. The designer's verdict on the placement controls and the turning cards after real play.
4. Interface items 1–3 of `FUTURE-IMPROVEMENTS.md`.
