# Tanimos — how players get new shapes

The designer's note: *"The mechanic for new piece selection is something I am wanting more ideas
on. Maybe something like Ticket to Ride. I don't want players to always be able to get the exact
piece they need at the time."*

This page measures the current rule against that wish, proposes alternatives, and recommends one.
Numbers come from `tools/sim.mjs`: 150 bot games per row with the real rules engine (raw output:
`docs/data/supply-sim.txt`). The bots are simple goal-seekers that never block; read the numbers
as comparisons between rules, not as predictions for human play.

## What the current rule does

Rule book: take one of the 3 shapes on offer, then put **any type you like** in its place.

| Players | Turns per player | Shapes on the table at the end | Draft gave a shape the player needed | …the one needed most |
|---|---|---|---|---|
| 2 | 10.2 | 20 | 99% | 69% |
| 3 | 9.4 | 28 | 98% | 62% |
| 4 | 8.7 | 35 | 98% | 59% |

So the wish is not met: a player gets a useful shape practically every turn. The reason is that
the replacement is really a reservation: you put your next shape on offer, and with three slots
the opponents seldom need to take exactly that one. The offer does not constrain anybody, and the
draft step is a formality (a tester will notice they stop looking at it).

Two things the current rule does well and that a replacement should keep: no luck in what
arrives, and the small pleasure of *choosing*.

## Alternatives measured

Each row changes only the refill rule. "Slower" compares turns per player with the current rule.

| Rule | How it works | Turns / player (2 · 3 · 4 players) | Slower by | Got a needed shape | Got the most needed (2p) |
|---|---|---|---|---|---|
| **Choose** (current) | Refill with any type | 10.2 · 9.4 · 8.7 | — | 98–99% | 69% |
| **Distinct** | Choose, but not a type already on offer (always 3 different types) | 10.0 · 9.3 · 8.6 | 0% | 98–99% | 69% |
| **Rival chooses** | The next player chooses the refill | 10.1 · 9.2 · 8.2 | 0% (faster) | 99% | 71% |
| **Pick 2** | Draw 2 random shapes, choose which one refills; the other goes back | 12.4 · 10.6 · 9.6 | +10–22% | 90% | 38% |
| **Bag** | Refill at random from a bag of whole tangram sets (2 S, 1 M, 2 L, 1 Q, 1 P each) | 12.2 · 10.8 · 9.8 | +13–20% | 87–88% | 35% |
| **Random** | Refill at random (same proportions, unlimited) | 14.9 · 12.4 · 10.7 | +23–46% | 80–84% | 28% |
| **Blind** (Ticket to Ride) | Take a visible shape (random refill) *or* draw one unseen | 15.5 · 12.5 · 10.9 | +25–52% | 69–72% | 31% |

What the numbers say:

- **Small restrictions on a free choice change nothing** (Distinct, Rival chooses). As long as a
  player picks the refill, somebody is being served. "The next player chooses" is if anything
  faster with 4 players, because that player simply orders their own next shape.
- **Any random refill bites**, and how hard depends on how many options the player keeps:
  Pick 2 and Bag are a mild brake (the most-needed shape arrives about half as often as today,
  but a *useful* one still comes 9 times out of 10); pure Random is a strong one, especially with
  2 players, where the offer turns over slowly.
- **Blind drawing did not help the bots**: drawing unseen is only worth it when nothing on offer
  is useful, and then it is a 1-in-5 gamble. Humans may enjoy the gamble more than the bots do.
- No rule produced dead turns: "no shape fits" never happened in any of the 3,150 simulated
  games.
- No rule showed a first-player advantage: seat win rates stay within about 8 points of even
  (two standard errors at 150 games) and no seat is ahead consistently across the rules.

## Proposals

### A. "Pick 2" — recommended as the new standard rule

> Take one of the three shapes on offer. Draw two shapes from the bag, put one on offer and return
> the other.

- Keeps a real decision at the end of every turn, and it becomes a two-sided one: *which of these
  helps me next turn without handing my opponent what their cards need?* (all cards are public).
- You get what you most need about 4 times in 10 instead of 7 in 10: planning two shapes ahead
  stops being automatic, and holding a flexible cache starts to matter.
- Costs one to two extra turns per player.
- Physical game: needs a bag of shapes; nothing else.

### B. "Bag" — the purist's version

> Refill the offer with one shape drawn from the bag. The bag holds complete tangram sets; when it
> is empty, refill it with the shapes of a new set (not the ones on the table).

Same brake as A with no decision, but players can count: "both squares of this set are gone". It
also fixes the proportions of the picture (two large and two small triangles per square), which
makes cards with two medium triangles or two squares naturally hard — see GOALS-ANALYSIS.md.

### C. Ticket to Ride, properly — "one sure or two blind"

> Either take **one** shape from the offer (refilled from the bag), or draw **two** shapes unseen
> from the bag, keep one and put the other **on offer in place of any shape there** (that shape
> returns to the bag).

The blind draw needs a sweetener, as in Ticket to Ride (two blind cards against one face-up
locomotive); this version also lets a player flush a shape an opponent is waiting for. Not
simulated yet. Most interactive, most rules.

### D. Keep "Choose", with a limited pool

> Each type has a fixed number of pieces (for example 3 tangram sets: 6 small, 3 medium, 6 large,
> 3 squares, 3 parallelograms, more with 4 players). Refill with any type *that is left*.

This is rule B's bag made visible. Early turns play like today; later, choices run out and
players fight over the last square. It is the cheapest way to keep free choice and still create
scarcity, and it gives the game a natural clock. Not simulated yet (the pool size is the whole
question, and it needs human play to tune).

### E. Smaller knobs that combine with any of the above

- **Offer of 2 instead of 3** with 2 players (with Random or Bag the offer then turns over as fast
  as in a 4-player game; today 2-player games drag most under random refills).
- **Cache of 2 instead of 3**: less flexibility, more "I must place something that does not help".
- **Refresh rule** as in Cascadia or Ticket to Ride: if all three shapes on offer are the same
  type, return them and draw three new ones.

## Recommendation

1. Make **A (Pick 2)** the standard rule and keep **Choose** as the "family" variant.
2. Try **B (Bag)** in the same playtests: it is the same components with one sentence less.
3. If human games with Pick 2 still feel too easy, add **E: cache of 2**.

On Board Game Arena today: **Choose**, **Random**, **A (Draw two, offer one)** and **B (Bag)** are
table options ("New shapes"), so all four can be playtested. C and D are small additions (the server already creates each new shape in one place,
`Game::randomPieceType` / `DraftPiece::actDraft`).

## Sources for the mechanics compared

General knowledge of the games named (Ticket to Ride's face-up row with blind draws, Cascadia's
refresh of an all-same row), plus two overviews of open drafting and of "clogged market" fixes:

- [What is open drafting in board games? — Tabletop Gaming](https://tabletopgaming.co.uk/features/what-is-open-drafting-in-board-games)
- [How SpyNet solves the clogged market problem — Skeleton Code Machine](https://www.skeletoncodemachine.com/p/spynet-market)
