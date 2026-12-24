# Tanimos — future improvements

Ordered by how much I think each is worth. Nothing here is started unless it says so.

## Game design (needs the designer's decision)

1. **Shape supply.** The rule-book rule (choose any replacement) lets a player get a shape they
   want on 98–99% of turns. Alternatives with simulation numbers are in
   [SUPPLY-MECHANICS.md](SUPPLY-MECHANICS.md). "Random", "Draw two, offer one" and "Bag" are
   table options today; the Ticket-to-Ride blind draw and the limited pool are not built yet.
2. **Rulings to confirm**: R1 (two dots on one side), R3 (figure may be embedded), R13 (immediate
   end) in [RULES-ANALYSIS.md](RULES-ANALYSIS.md).
3. **Card values.** [GOALS-ANALYSIS.md](GOALS-ANALYSIS.md) lists the cards that pay much more or
   less per turn than the others, and the seven whose mirror number can never be scored.
4. **More cards.** `tools/` can check any new figure (buildable under the two-dot rule? symmetric?
   how fast do bots complete it?). Ideas: 5-shape figures worth 5–6, figures with a hole, "any two
   cards at once" bonus.
5. **Interaction.** Everything is public, so blocking is possible but bots never do it. Worth
   watching in human play: is covering the spot an opponent needs too strong (no take-backs, and a
   blocked plan must restart elsewhere)?

## Interface

1. Show all legal spots for the selected shape and orientation as faint outlines (today the shape
   snaps to the nearest legal spot within reach of the pointer).
2. Drag a shape from the cache straight onto the table (today: click the shape, then click the
   table; once it is on the table it can be dragged).
3. On hover of a goal card, highlight where on the table it is partly built (the bot's "plans"
   already compute this) — possibly as an optional beginner aid.
4. A "show the last completed figure" button, and highlighting the figure when hovering a
   completed card.
5. Phone layout: lower `game_interface_width.min` from 740 and test on a real phone (the buttons
   next to the shape, the card turn buttons and dragging a shape have only been used with a
   mouse); two-finger rotation of the held shape.
6. Sounds for placing and scoring.
7. Colour-blind check of the colour style (red/green triangles differ in size, which helps).
8. Game-specific log lines with a small picture of the shape instead of its name.
9. Turning cards: a card on a diagonal makes the bar above the table taller and moves the table
   down. If that annoys, reserve the height always, or turn the cards in a fixed square place.
10. Let a player turn another player's card for their own view only (today only the owner turns
    a card, and everyone sees it).
11. Turning the shape being placed skips orientations with no legal spot anywhere on the table.
    Check with players that this reads as helpful and not as "the button is broken".

## Code and release

1. Upload the box, icon, title, banner and display pictures (`production/out/bga/`, with the
   texts in its `README.md`) through the Game Metadata Manager on Studio, and set the display
   name "Tanimos" (the replay page shows `tanimos_displayed`).
2. Game presentation text and "How to play" for the game page; dummy-translation pass
   (every visible string is already wrapped for translation, not yet checked on Studio).
3. Turn-based (asynchronous) mode test; 3-player table on Studio (2 and 4 were played).
4. Remove `window.tanimos` and `botAction()` from `Game.js` before any public release, or keep
   them behind the Studio check.
5. PHP unit tests under PHPUnit (today: plain PHP scripts in `tanimos/tests/`).
6. Statistics to add once the design settles: first-player win rate, turns per game, points by
   kind, how often each card is completed (the simulator already reports these).
