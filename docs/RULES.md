# Tanimos — Rules

*A dominoes-like game played with Tangram shapes. 2–4 players, about 20 minutes.*
*Designed by Jeff Mlakar. Rule book version 0.2 (23 December 2026) — the version implemented on Board Game Arena.*

Sentences marked **[ruling]** are not in the designer's original notes: they settle a case the notes
leave open. Each one is listed with its reasoning in [RULES-ANALYSIS.md](RULES-ANALYSIS.md) and can
be changed.

## Idea of the game

Everyone builds one shared picture on the table out of Tangram shapes. You hold goal cards that
show small figures. When the shape **you** place finishes one of your figures somewhere in the
picture, you score the card. The first player to reach 15 points wins.

## Components

- **Shapes** in five types, in Tangram proportions. Every shape has black dots along its edges.

  | Shape | Sides | Area | Dots |
  |---|---|---|---|
  | Small triangle | 1, 1, √2 | ½ | 3 (corners) |
  | Medium triangle | √2, √2, 2 | 1 | 4 (corners + middle of the long side) |
  | Large triangle | 2, 2, 2√2 | 2 | 6 (corners + middle of every side) |
  | Square | 1, 1, 1, 1 | 1 | 4 (corners) |
  | Parallelogram | 1, √2, 1, √2 | 1 | 4 (corners) |

  A dot sits at every corner, and in the middle of every side that is twice as long as the
  matching side of the next smaller triangle. Two neighbouring dots on a side are therefore always
  **1** or **√2** apart.
  The supply of shapes is unlimited. **[ruling]** A physical copy holds 84 shapes (twelve tangram
  sets); a type that has run out cannot be chosen for the offer. **[ruling]**

- **36 goal cards.** Each shows a figure made of 3 or 4 shapes and three numbers:
  - top right — points for the **outline**;
  - bottom right, circled — points for the **exact** figure;
  - bottom left — points for the **mirror** image.
- **The offer**: three shapes that players can take.
- **A score track** and one marker per player.

## Setup

1. Shuffle the goal cards. Deal 3 to each player, face up. Goal cards are public for the whole game.
2. Put one large triangle, one square and one parallelogram in the middle as the first offer.
3. Choose the first player at random.
4. Starting with the first player and going round, each player takes one shape from the offer and
   refills it (see *Take a new shape*). Continue until every player has 3 shapes. These 3 shapes are
   the player's **cache**; caches are public too.
5. The first player takes the first turn.

## Your turn

A turn has two steps, always in this order.

### 1. Place a shape

Choose one shape of your cache and put it on the table. You may turn it any way and flip it over
(flipping only changes the parallelogram).

The first shape of the game can go anywhere. Every later shape must obey both placement rules:

1. **Edge to edge.** One side of your shape lies along one side of a shape already on the table.
2. **Two dots.** At least two dots on that side of your shape sit exactly on two dots of that side
   of the other shape.

Shapes never overlap. Gaps and holes in the picture are allowed.

Consequences worth knowing:
- Sides only match in steps of 1 or of √2. A square (sides of 1) can never go against the long
  side of a large triangle (dots √2 apart), but it fits the long side of a medium triangle (dots 1
  apart), a short side of a large triangle, or half of it.
- Touching corner to corner is not enough, and neither is sharing a single dot.
- Sliding a shape half-way along a side is fine as long as two dots still coincide.

There are no take-backs: a placed shape stays where it is for the rest of the game.

**If none of your shapes can be placed anywhere**, discard one of them instead. **[ruling]** (This
is rare: it needs a picture whose free sides fit none of your three shapes.)

### Completing a goal card

After you place a shape, look at your three goal cards. You complete a card if the shape you just
placed is part of a group of shapes on the table that forms the card's figure, in any position and
turned any way. The rest of the picture does not matter: the figure may be surrounded by other
shapes. **[ruling]**

| What the group looks like | You score |
|---|---|
| The same shapes in the same arrangement | **exact** (circled number) |
| The same silhouette, but made of different shapes or cut differently | **outline** (top right) |
| The mirror image of the figure, or of its silhouette | **mirror** (bottom left) |

- Only the player who places the finishing shape can score, and only with their own cards. A figure
  that appears on the table because of someone else's move scores nothing, then or later.
- If one figure fits several rows of the table (some figures are their own mirror image), you score
  the best one. **[ruling]**
- One placement can complete two or three of your cards at once; score them all. **[ruling]**
- Put the completed card in your score pile, move your marker, and draw a new goal card. The new
  card is not checked against the shape you just placed. **[ruling]** If the deck is empty you do
  not draw. **[ruling]**
- The shapes that formed the figure stay on the table.

### 2. Take a new shape

Take one of the three shapes on offer into your cache. Then choose **any of the five types** from
the supply and put it on offer in its place.

Variants under test (table option "New shapes" on Board Game Arena; the reasons and the numbers
are in [SUPPLY-MECHANICS.md](SUPPLY-MECHANICS.md)):

- **Random replacement** — a random shape replaces the one you took (chances as in a tangram set:
  small and large triangle 2 in 7 each, the others 1 in 7 each).
- **Draw two, offer one** — two random shapes are drawn; you choose which of the two goes on offer.
- **Bag** — the replacement is drawn from a bag that holds two complete tangram sets (4 small, 2
  medium and 4 large triangles, 2 squares, 2 parallelograms). Everyone can see what is left in
  the bag. When the bag is empty it is filled again with two new sets.

Your cache is back to 3 shapes and the next player takes their turn.

## End of the game

The game ends immediately when a player reaches **15 points** or more: that player wins.
**[ruling]** The other players are ranked by their points; ties between them are broken by the
number of goal cards completed. **[ruling]**

The target can be changed before the game: 10 points for a short game, 20 for a long one.

## Playing on Board Game Arena

- Click a shape of your cache, then click on the table where it should go. The shape is set down
  there: on the nearest legal spot (green outline), or with a red dashed outline if it does not
  fit there. Buttons then appear next to the shape: ↺ ↻ turn it, ⇄ flips the parallelogram,
  ✓ confirms, ✕ cancels. Turning skips the orientations in which the shape cannot be placed
  anywhere on the table. To move the shape afterwards (it keeps the way you turned it): drag it,
  or click another place, or click the shape itself to pick it up and let it follow the pointer.
  The same is in the status bar and on the keyboard: **R** / **Shift+R**, **F**, **Enter**, **Esc**.
- Turn your own goal cards with the ↺ ↻ buttons under each card: the whole card turns, as it
  would on a real table. The other players see your cards as you have turned them. It changes
  nothing in the game. Hover a card to see it upright.
- When your placement would complete one of your cards, the status bar says so before you confirm.
- Drag the table to move it; zoom with the mouse wheel, a pinch, or the + − buttons; turn the whole
  table in steps of 45° with the two round arrows; the last button shows everything.
- The round button under the table buttons switches between black and white and colour (large
  triangle blue, medium green, small red, square black, parallelogram white). The same choice is
  in the preferences (☰ menu), with **Mouse wheel over the table** — zoom or scroll.
- Hover a goal card to see it large with the meaning of its three numbers.
