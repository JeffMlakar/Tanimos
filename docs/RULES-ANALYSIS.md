# Tanimos — rules analysis

Questions the designer's notes (`prompts/01_InitialPrompt.txt`) leave open, what the Board Game
Arena implementation does today, and why. **Jeff: each "Ruling" is my choice, not yours. Tell me
which ones to change.** The ones I am least sure about are marked ⚠.

## Rulings in force

| # | Question | Ruling implemented | Why | Where in code |
|---|---|---|---|---|
| R1 ⚠ | "At least 2 black dots must line up with 2 black dots from pieces on the board": on one neighbour, or may the two dots belong to two different pieces? | Both dots must be on **one side of one shape**, and on one side of the new shape (the sides overlap along a segment between two dots). | It is the reading that makes rule 1 ("along an edge") and rule 2 the same thing, and it gives exactly the stated example: a square cannot sit on a large triangle's hypotenuse (dots √2 apart) but can on a medium triangle's (dots 1 apart). The looser reading would allow a shape wedged between two others while sharing no full segment with either. | `Board::touchesWithTwoDots` / `sharedEdgeDots` |
| R2 | May the new shape overlap, or cross through, shapes on the table? | No. | "Holes are fine" implies a flat picture. | `interiorsOverlap` |
| R3 ⚠ | Must a completed figure stand alone, or may it be part of a bigger blob? | It may be embedded: only the group of shapes covering the figure's area counts. | With one shared, growing picture an isolation rule would make almost every card impossible after a few turns. Printed cards show the figure only. | `Geo::detectGoal` |
| R4 | What exactly is an "outline" match? | A set of whole shapes on the table whose union is exactly the figure's silhouette (same area, same boundary), whatever shapes it is made of. A silhouette that cuts through a shape does not count. | Needed for a precise test. | `regionBoundary` |
| R5 | Outline of the mirror image: which number? | The mirror number (as the notes say: "mirror image or mirror outline"). | Notes. | `detectGoal` |
| R6 | A figure that is its own mirror image (cards 1, 7, 11, 14), or whose silhouette is (2, 10, 29): mirror or exact/outline? | The best-paying description applies, so the mirror number of those cards can never (1, 7, 11, 14) or rarely be scored. | A player should not be paid less for the same picture. | `detectGoal` (max) |
| R7 | Can one placement score several cards? | Yes, all of the player's cards that the placed shape completes. | Simplest, and rewarding. Happens rarely. | `PlacePiece::actPlace` |
| R8 | Is the replacement card checked against the table immediately? | No. Only a placement by its owner can complete a card. | "The last piece YOU place forms the shape." | `scoreGoal` |
| R9 | A figure already on the table when the card is drawn: can it be claimed later? | Only by placing a shape that is part of it — which is impossible if it is complete. Such a card must be built again elsewhere (or in another orientation). | Follows from R8. | — |
| R10 ⚠ | Is the supply of shapes limited? | Unlimited. | The notes let a player "choose whatever new shape" without limit. A limited supply is one of the levers in SUPPLY-MECHANICS.md. | `createPiece` |
| R11 | What if a player cannot place any cache shape? | They discard one cache shape, then take a new one as usual. | The turn must not deadlock. It never happened in 3,150 simulated games; it needs a table with no free side of length 1 and a cache of three squares (`debug_stuck` builds one). | `actDiscard` |
| R12 | Empty goal deck. | No replacement is drawn; play goes on with fewer cards. | In simulations the deck did not run out (about 8 cards left on average at 4 players, 15 points; a 20-point 4-player game could). | `drawGoal` |
| R13 ⚠ | Does the game stop the moment someone reaches the target, or is the round finished? | It stops immediately. | The notes: "First to 15 or more points wins." See "First-player advantage" in GOALS-ANALYSIS.md: finishing the round is the usual fix if the first player wins too often. | `PlacePiece` → `EndScore` |
| R14 | Ties. | Only possible among the non-winners; broken by goal cards completed, then shared. | BGA needs a tie-breaker. | `playerScoreAux` |
| R15 | During setup, is the offer refilled by the same rule as in play? | Yes (the drafter chooses, or random in the variant). | Notes: "choosing one of the three, then replacing it". | `DraftPiece` |
| R16 | May the replacement be the same type as the shape just taken? | Yes. | Notes say "any of the 5 types". Forbidding it is one of the proposed variants. | `actDraft` |
| R17 | Flipping. | Any shape may be flipped; it only matters for the parallelogram. Dots are on both faces. | Notes. | orientations 8–15 |
| R18 | How many shapes does a physical copy hold, and what if a type runs out? | 84 shapes = 12 tangram sets (24 small, 12 medium and 24 large triangles, 12 squares, 12 parallelograms). A type that has run out cannot be chosen for the offer. | In 1,200 simulated games (`production/src/supply_stats.mjs`) the shapes in play at the end (table + caches + offer) were at most 13 / 13 / 17 / 10 / 12 per type in 95% of games to 15 points, and 56–63 in total; 12 sets cover that except for the 13th medium triangle. Whole sets are also what the cutting sheet produces. | Physical edition only (printed rule book); the BGA supply stays unlimited (R10) |

## Questions for the designer

1. **R1** — is the strict "same side" reading right? A concrete test: a small triangle whose two
   short sides each touch a *different* neighbour along half a side (one shared dot each, plus the
   corner): legal or not? Today: only legal if one of those contacts has two dots.
2. **R3** — embedded figures count. Is that the intent?
3. **R13** — immediate end, or play the round out so everybody has the same number of turns?
4. Should completing a card as an **outline** be worth less than **exact** on every card? On
   cards 10, 13 and 32 outline and exact are both 3.
5. The four self-mirrored cards (1, 7, 11, 14) print a mirror number that can never be used. Keep,
   or print "—"?
6. The score marker art (`references/ScoreTicker.png`) shows shapes pointing at the track. On BGA
   the markers are a square, a small triangle, a parallelogram and a medium triangle in the
   players' colours. Is a marker-per-shape what you had in mind?
