# Tanimos — goal card analysis

The 36 cards of `references/v4_TangramGoals_Easy*.png`, as digitised in `data/goals.json`
(picture of every card: `tools/out/` overlays; numbering = reading order on the two sheets).

Two kinds of evidence are used here:

- **Geometry** (exact, from the rules engine): symmetry, which shapes each card needs.
- **Simulation** (`tools/sim.mjs`, 450 bot games with the rule-book supply rule, 2–4 players; raw
  table: `docs/data/supply-sim.txt`). The bots build the exact figure or its mirror image,
  whichever the table offers first, and never aim for an outline. They are weak, so trust the
  *ranking* of cards more than the absolute numbers.

## The deck at a glance

| | 3-shape cards | 4-shape cards |
|---|---|---|
| Number of cards | 20 | 16 |
| Exact score | 3 on every card | 4 on every card |
| Outline score | 1 (4 cards), 2 (13), 3 (3) | 2 (8), 3 (8) |
| Mirror score | 1 (7 cards), 2 (11), 3 (2) | 2 (7), 3 (9) |
| Turns in hand before completion (bots) | 3.5 | 4.6 |
| Points per turn in hand (bots) | 0.60 | 0.38 |

Shapes needed across the deck: medium triangle 28, small triangle 25, parallelogram 25, large
triangle 24, square 22 (124 in all). The square appears on the fewest cards (14 of 36).

## Findings

### 1. The exact score is simply the number of shapes, and 4-shape cards are under-paid

A 4-shape card pays one third more than a 3-shape card but, for the bots, returns about one third
*less* per turn it occupies a slot (0.38 against 0.60 points per turn). A 4-shape card is finished
later (4.6 turns against 3.5) and, more importantly, is abandoned far more often.

**Suggestion:** 5 for an exact 4-shape figure (outline and mirror +1 as well), or keep 4 and treat
the 4-shape cards as the "hard luck" of the deal. A cleaner alternative is a draw rule: when you
complete a card, draw two and keep one.

### 2. Four cards are much slower than the rest

| Card | Shapes | Scores (outline / exact / mirror) | Completed | Still in hand after 4+ turns | Points per turn |
|---|---|---|---|---|---|
| 28 | parallelogram, 2 medium, parallelogram | 3 / 4 / 2 | 66 | 130 | 0.14 |
| 1 | 2 large, 2 medium | 3 / 4 / 3 | 59 | 133 | 0.17 |
| 4 | 3 medium, parallelogram | 2 / 4 / 3 | 62 | 131 | 0.17 |
| 7 | 2 large, 2 squares | 3 / 4 / 3 | 67 | 114 | 0.22 |

For comparison the median card was completed about 165 times and scores 0.5 points per turn; the
best (card 11) 0.88. So the best card is worth six times the worst per turn held.

What the four have in common: they need **two or three shapes of the same type** (and cards 1 and
7 are the two largest figures of the deck, 6 squares of area, so they collide with the growing
picture most easily). With a cache of three shapes, collecting doubles while still placing one shape
every turn is slow. I have not separated these two
causes; a human playtest of exactly these cards would.

**Suggestion:** raise these four to 5 or 6 for exact, or accept them as the deck's long shots and
say so on the card (a star, a different border).

### 3. Seven mirror numbers can never be scored

- Cards **1, 7, 11, 14** are their own mirror image. A "mirror" build is the exact figure.
- Cards **2, 10, 29** are not symmetric, but their silhouette is. The mirror image of the figure
  is therefore also an *outline* match, and the outline number is never lower than the mirror
  number on these cards, so the outline number is paid (ruling R6).

**Suggestion:** print "—" instead of a mirror number on these seven, or redraw 2, 10 and 29 with
an outline number below the mirror number if the mirror build should be the cheaper one.

### 4. Mirror builds are common; outline builds are rare

Share of completions by kind, bots, all asymmetric cards: about 64% exact, 33% mirror, 3% outline.

- **Mirror**: on a shared, crowded picture the mirror image is often what fits, so the mirror
  number is effectively a second main score. It ranges from 1 to 3 without an obvious link to
  difficulty: cards 8 and 21 pay the same for mirror as for exact (3 / 3), cards 5, 6, 11, 12, 17,
  24 and 31 pay 1.
- **Outline**: the bots never plan one, so 3% is the rate of *accidents* (a different cut of the
  same silhouette happening to be there). Humans will find more, but the outline number matters
  least of the three. On cards **10, 13 and 32** outline pays the same as exact (3 / 3).

**Suggestion:** decide what mirror is meant to be. If it is "nearly as good", make it exact − 1
everywhere; if it is a consolation, 1 or 2 everywhere. Today it varies card by card.

### 5. Easiest cards

| Card | Shapes | Scores | Completed | Avg points | Turns in hand | Points per turn |
|---|---|---|---|---|---|---|
| 11 | small, square, small | 1 / 3 / 1 | 228 | 2.76 | 3.0 | 0.88 |
| 21 | medium, square, large | 2 / 3 / 3 | 196 | 3.00 | 3.2 | 0.83 |
| 5 | small, parallelogram, medium | 1 / 3 / 1 | 237 | 2.22 | 2.6 | 0.79 |
| 9 | small, parallelogram, medium | 1 / 3 / 2 | 216 | 2.39 | 2.9 | 0.75 |
| 34 | square, small, medium, parallelogram | 2 / 4 / 3 | 165 | 3.47 | 3.6 | 0.72 |

Small figures made of different shapes. Card 11 is the smallest figure in the deck (area 2) and is
symmetric, so every build is exact. Card 21 never pays less than 3. Card 34 is the one 4-shape
card that keeps up, because it uses four different shapes.

### 6. No sign of a first-player advantage, and the deck is large enough

Across 2,700 bot games (all supply rules) no seat won consistently more often. The deck never ran
out: the winner completes 5.4 cards on average, and a 4-player game to 15 points sees about 28 of
the 36 cards (12 dealt, about 16 completed and replaced), leaving 8 in the deck on average.

## Full table

Sorted by points per turn held (best first). "Unfinished" = times the card had been in a hand for
4 turns or more when the game ended.

| Card | Shapes | Outline / exact / mirror | Completed | Exact | Outline | Mirror | Avg points | Turns | Points per turn | Unfinished |
|---|---|---|---|---|---|---|---|---|---|---|
| 11 | SQS | 1 / 3 / 1 | 228 | 88% | 12% | 0% | 2.76 | 3.0 | 0.88 | 7 |
| 21 | MQL | 2 / 3 / 3 | 196 | 53% | 0% | 47% | 3.00 | 3.2 | 0.83 | 13 |
| 5 | SPM | 1 / 3 / 1 | 237 | 61% | 6% | 33% | 2.22 | 2.6 | 0.79 | 7 |
| 9 | SPM | 1 / 3 / 2 | 216 | 52% | 13% | 35% | 2.39 | 2.9 | 0.75 | 10 |
| 34 | QSMP | 2 / 4 / 3 | 165 | 55% | 8% | 38% | 3.47 | 3.6 | 0.72 | 26 |
| 10 | LPM | 3 / 3 / 2 | 188 | 79% | 21% | 0% | 3.00 | 3.5 | 0.68 | 28 |
| 6 | SLP | 2 / 3 / 1 | 201 | 67% | 2% | 31% | 2.35 | 3.1 | 0.63 | 17 |
| 2 | LSP | 2 / 3 / 2 | 203 | 63% | 37% | 0% | 2.63 | 3.3 | 0.62 | 29 |
| 12 | MLS | 2 / 3 / 1 | 197 | 60% | 1% | 39% | 2.22 | 3.2 | 0.60 | 14 |
| 23 | QPL | 2 / 3 / 2 | 181 | 78% | 1% | 21% | 2.78 | 3.6 | 0.60 | 26 |
| 32 | LPP | 3 / 3 / 2 | 187 | 70% | 1% | 29% | 2.71 | 3.5 | 0.60 | 28 |
| 14 | PMP | 2 / 3 / 2 | 186 | 94% | 6% | 0% | 2.94 | 3.6 | 0.59 | 34 |
| 18 | QSQS | 2 / 4 / 2 | 195 | 58% | 9% | 33% | 3.16 | 4.1 | 0.59 | 35 |
| 30 | QSQP | 3 / 4 / 3 | 150 | 73% | 1% | 25% | 3.73 | 4.2 | 0.59 | 48 |
| 35 | PLS | 2 / 3 / 2 | 183 | 70% | 4% | 26% | 2.70 | 3.6 | 0.56 | 30 |
| 29 | SMP | 2 / 3 / 2 | 165 | 72% | 28% | 0% | 2.72 | 3.2 | 0.56 | 40 |
| 16 | LMS | 2 / 3 / 2 | 192 | 64% | 4% | 33% | 2.64 | 4.0 | 0.54 | 23 |
| 17 | SSL | 1 / 3 / 1 | 162 | 82% | 4% | 14% | 2.64 | 3.7 | 0.52 | 33 |
| 25 | QSQM | 2 / 4 / 2 | 172 | 70% | 2% | 27% | 3.41 | 4.6 | 0.51 | 45 |
| 24 | QPQ | 2 / 3 / 1 | 157 | 88% | 0% | 12% | 2.76 | 3.8 | 0.50 | 40 |
| 19 | MMQQ | 2 / 4 / 3 | 154 | 56% | 8% | 36% | 3.49 | 4.6 | 0.49 | 54 |
| 13 | LLM | 3 / 3 / 2 | 163 | 64% | 1% | 34% | 2.66 | 3.8 | 0.48 | 39 |
| 8 | SLM | 2 / 3 / 3 | 147 | 39% | 1% | 60% | 2.99 | 4.0 | 0.47 | 52 |
| 31 | PPS | 2 / 3 / 1 | 173 | 72% | 0% | 28% | 2.45 | 4.0 | 0.43 | 39 |
| 26 | PMM | 2 / 3 / 2 | 167 | 69% | 1% | 30% | 2.69 | 4.2 | 0.42 | 46 |
| 20 | QLSQ | 3 / 4 / 2 | 128 | 62% | 2% | 37% | 3.25 | 4.5 | 0.39 | 68 |
| 36 | MLQP | 3 / 4 / 2 | 131 | 55% | 3% | 42% | 3.13 | 4.1 | 0.38 | 75 |
| 27 | PQSM | 2 / 4 / 3 | 120 | 57% | 3% | 40% | 3.53 | 4.7 | 0.37 | 77 |
| 33 | PMLS | 3 / 4 / 2 | 134 | 54% | 4% | 41% | 3.13 | 4.3 | 0.36 | 76 |
| 3 | SMLL | 2 / 4 / 3 | 116 | 66% | 2% | 32% | 3.65 | 4.8 | 0.35 | 86 |
| 22 | QQSM | 2 / 4 / 2 | 127 | 65% | 1% | 35% | 3.29 | 4.9 | 0.35 | 77 |
| 15 | LLSP | 3 / 4 / 3 | 104 | 53% | 4% | 43% | 3.53 | 4.3 | 0.31 | 102 |
| 7 | LQQL | 3 / 4 / 3 | 67 | 99% | 1% | 0% | 3.99 | 5.7 | 0.22 | 114 |
| 4 | MMMP | 2 / 4 / 3 | 62 | 74% | 2% | 24% | 3.73 | 4.6 | 0.17 | 131 |
| 1 | LMLM | 3 / 4 / 3 | 59 | 88% | 12% | 0% | 3.88 | 5.4 | 0.17 | 133 |
| 28 | PMMP | 3 / 4 / 2 | 66 | 48% | 2% | 50% | 2.98 | 5.2 | 0.14 | 130 |

Shapes: S small triangle, M medium triangle, L large triangle, Q square, P parallelogram.

## Making new cards

`tools/` can vet a candidate before it is drawn: is it buildable shape by shape under the two-dot
rule, is it (or its silhouette) symmetric, and how do the bots fare with it. Directions the data
suggests:

- More 4-shape figures made of **four different shapes** (card 34 is the model): hard enough to
  deserve 4, but not blocked by needing doubles.
- A few **5-shape** figures at 6 points as deliberate long shots, clearly marked.
- Figures whose mirror image is clearly different, if the mirror number is to matter; symmetric
  figures only with "—" for mirror.
