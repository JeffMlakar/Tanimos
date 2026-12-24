# Tanimos — files for Board Game Arena

Everything the **Game Metadata Manager** asks for
(Studio: https://studio.boardgamearena.com/controlpanelgames, then the game `tanimos`).
Nothing here has been uploaded yet.

## Media

| BGA slot | File | Size | Notes |
|---|---|---|---|
| Box | `box.webp` (or `box.png`) | 840 × 840, transparent | 3D box, no shadow, rendered in Blender from `out/box/front.png`. `box_280.png` is the size BGA shows it at |
| Icon | `icon.png` | 512 × 512 | The tangram square in the five shape colours; shown at 50 × 50 |
| Title | `title.png` | 2000 × 2000, transparent | The wordmark in cream with a dark glow, so that it reads over the banner. BGA has a positioning guide (`Title_guidelines.png` on its wiki) that I could not check: look at the result on the game page |
| Banner | `banner.webp` (or `banner.jpg`) | 1386 × 400 | No text |
| Display 1–4 | `display_1_table.jpg` … `display_4_cover.jpg` | 1140 × 760 | A game in progress, a close view of the picture, goal cards, the tangram square |
| Publisher, Major variant | — | | Not needed |

The Display pictures show 3D renders of a physical prototype, not screenshots of the adaptation,
which is what BGA asks for.

## Text

**Name:** Tanimos

**Short description (one line):**
Dominoes played with tangram shapes: build one shared picture and finish the figures on your cards.

**Description:**

> Everyone builds one shared picture on the table out of tangram shapes. You hold three goal
> cards, each showing a small figure. A shape may only be added side to side with a shape already
> there, and at least two of the dots along the two sides must meet, a little like matching the
> ends of dominoes.
>
> When the shape you place finishes the figure of one of your cards somewhere in the picture, you
> score the card: most for the exact figure, less for its outline built from other shapes, or for
> its mirror image. Then you take a new shape from the three on offer and decide which shape
> replaces it.
>
> Every card and every shape is open. You see what the others are building, they see what you
> need, and the shape you leave on offer is the one the next player may take. The first player
> to reach 15 points wins.

**Fields** (suggestions; they are the designer's to set):

| Field | Suggestion | Why |
|---|---|---|
| Designer | Jeff Mlakar | |
| Artist | Jeff Mlakar | The look follows the designer's cards and shapes |
| Year | 2026 | Unpublished prototype |
| Players | 2–4 | As in `gameinfos.jsonc` |
| Duration | 20 minutes | Simulated games and Studio tables |
| Complexity | 2 of 5 | Two rules for placing, three ways to score |
| Luck | 2 of 5 | The card draw; more with the random supply variants |
| Strategy | 3 of 5 | Open information, shared picture |
| Diplomacy | 1 of 5 | No negotiation; interaction is through the picture and the offer |

Tags are chosen from BGA's list inside the manager (abstract, pattern building, tile placement
and open information are the ones to look for).
