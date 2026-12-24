/**
 * The printed rule book (US Letter, 6 pages), from docs/RULES.md rewritten for the table.
 *   node production/src/rulebook.mjs
 * Needs production/build/img/cover.jpg and table.jpg (made by production/src/post.py from the renders).
 * Rules marked with a dagger are provisional rulings (docs/RULES-ANALYSIS.md).
 */
import path from 'node:path';
import { ROOT, C, G, GOALS, NAMES, f, html, write, shapeSvg, figure, goalShapes, pieceFromVerts, pt, splitMedium, wordmark, wordmarkWidth, tangramSquare } from './lib.mjs';
import * as K from './cards.mjs';
import { pdf } from './shot.mjs';

const D = '<sup class="dg">†</sup>';
const logo = (h, fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wordmarkWidth(6)} 6" height="${h}mm" width="${(wordmarkWidth(6) * h) / 6}mm">${wordmark(0, 0, 6, fill)}</svg>`;
const emblem = (mm) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -1.5 3 3" width="${mm}mm" height="${mm}mm"><g transform="rotate(45)">${tangramSquare().map((s) => shapeSvg(s, { stroke: 0.05, dotR: 0.06 })).join('')}</g></svg>`;

// ---- diagrams ------------------------------------------------------------------------------------
/** Gold rings where dots of the two shapes coincide. */
function rings(a, b) {
    const keys = new Set(a.dotKeys);
    return b.dots.filter((d, i) => keys.has(b.dotKeys[i])).map((d) => `<circle cx="${f(G.fx(d))}" cy="${f(G.fy(d))}" r="0.2" fill="none" stroke="${C.gold}" stroke-width="0.07"/>`).join('');
}
function placement(newShape, ok, caption) {
    const base = pieceFromVerts('L', [pt(0, 0), pt(2, 0), pt(0, 2)]);
    const board = new G.Board([base]);
    const reason = board.illegalReason(newShape);
    if ((reason === '') !== ok) throw new Error('diagram disagrees with the rules: ' + caption);
    return `<div class="dia"><div class="badge ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✕'}</div>
      ${figure([base, newShape], 40, 34, { scale: 9.2, extra: rings(base, newShape) })}<p>${caption}</p></div>`;
}
const diagrams = [
    placement(pieceFromVerts('Q', [pt(-1, 0), pt(0, 0), pt(0, 1), pt(-1, 1)]), true, 'Side on side, and two dots meet.'),
    placement(pieceFromVerts('M', [pt(2, 0), pt(1, 1), pt(2, 2)]), true, 'Half of a long side is enough: two dots meet.'),
    placement(pieceFromVerts('Q', [pt(2, 0), pt(2, 0, 0, 1), pt(2, 0, 1, 1), pt(2, 0, 1, 0)]), false, 'Side on side, but only one dot meets.'),
    placement(pieceFromVerts('Q', [pt(2, 0), pt(3, 0), pt(3, -1), pt(2, -1)]), false, 'Corners touch: no side lies on a side.'),
].join('');

const g3 = GOALS.find((g) => g.id === 3), s3 = goalShapes(g3);
const m3 = s3.find((s) => s.t === 'M');
const outline3 = s3.filter((s) => s !== m3).concat(splitMedium(m3));
const mirror3 = s3.map((s) => G.transformShape(s, 8));
const check = (shapes, kind) => { const r = G.detectGoal(new G.Board(shapes), shapes[shapes.length - 1], g3); if (!r || r.kind !== kind) throw new Error('scoring example is not ' + kind); };
check(s3, 'exact'); check(outline3, 'outline'); check(mirror3, 'mirror');
const example = (shapes, title, pts, text, mirror = false) => `<div class="ex">${figure(shapes, 36, 44, { scale: 9.2 })}
    <div class="exh"><b>${title}</b><span class="pts${title === 'Exact' ? ' circ' : ''}">${pts}</span></div><p>${text}</p></div>`;
const card3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${K.CW} ${K.CH}" width="44mm" height="${(44 * K.CH) / K.CW}mm" class="cardimg">${K.cardFront(g3)}</svg>`;

const shapesRow = G.TYPES.map((t) => {
    const s = G.makePiece(t, 0, [0, 0, 0, 0]);
    return `<div class="shape">${figure([s], 30, 24, { scale: 10.5 })}<b>${NAMES[t]}</b></div>`;
}).join('');

// ---- pages ----------------------------------------------------------------------------------------
const CSS = `
  @page { size: 215.9mm 279.4mm; margin: 0; }
  body { font-size: 10.3pt; line-height: 1.43; }
  .page { width: 215.9mm; height: 279.4mm; box-sizing: border-box; padding: 16mm 18mm 15mm; position: relative; page-break-after: always; break-after: page; overflow: hidden; background: #fff; }
  .foot { position: absolute; left: 18mm; right: 18mm; bottom: 8mm; display: flex; justify-content: space-between; align-items: center; font-size: 8pt; color: ${C.grey}; }
  h1 { font-size: 23pt; font-weight: 900; margin: 0 0 4mm; letter-spacing: -0.2px; line-height: 1.1; }
  h2 { font-size: 13.5pt; font-weight: 900; margin: 6mm 0 2mm; display: flex; align-items: center; gap: 2.4mm; }
  h2::before { content: ''; width: 0; height: 0; border-left: 4mm solid var(--c, ${C.S}); border-top: 4mm solid transparent; }
  h3 { font-size: 10.6pt; font-weight: 900; margin: 3.4mm 0 1mm; }
  p { margin: 0 0 2.2mm; } ul, ol { margin: 0 0 2.4mm; padding-left: 5mm; } li { margin-bottom: 1.1mm; }
  .lead { font-size: 12.2pt; line-height: 1.45; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 9mm; }
  .dg { color: ${C.S}; font-weight: 700; }
  .box { background: ${C.paper}; border-radius: 3mm; padding: 4mm 5mm; margin: 3mm 0; }
  .box p:last-child, .box ul:last-child { margin-bottom: 0; }
  .shapes { display: flex; justify-content: space-between; margin: 2mm 0 1mm; }
  .shape { text-align: center; font-size: 8.6pt; } .shape svg { margin: 0 auto; }
  table { border-collapse: collapse; width: 100%; font-size: 9.6pt; margin: 2mm 0 3mm; }
  th, td { text-align: left; padding: 1.3mm 2mm; border-bottom: 0.25mm solid ${C.paper2}; vertical-align: top; }
  th { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.4px; color: ${C.grey}; }
  .dias > * { min-width: 0; } .dias svg { max-width: 100%; height: auto; }
  .dias { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4mm; margin: 3mm 0; }
  .dia { background: ${C.paper}; border-radius: 3mm; padding: 3mm 2mm 2mm; position: relative; text-align: center; font-size: 8.8pt; line-height: 1.3; }
  .dia svg { margin: 0 auto; } .dia p { margin: 1mm 1mm 0; }
  .badge { position: absolute; left: 2.4mm; top: 2.4mm; width: 6.4mm; height: 6.4mm; border-radius: 50%; color: #fff; font-weight: 900; font-size: 11pt; line-height: 6.4mm; }
  .badge.ok { background: ${C.M}; } .badge.no { background: ${C.S}; }
  .score { display: grid; grid-template-columns: 46mm 1fr 1fr 1fr; gap: 4mm; align-items: start; margin: 3mm 0; }
  .cardimg { filter: drop-shadow(0 0.6mm 1.2mm rgba(0,0,0,.35)); }
  .ex { background: ${C.paper}; border-radius: 3mm; padding: 2mm 3mm 3mm; font-size: 8.8pt; line-height: 1.32; } .ex svg { margin: 0 auto; } .ex p { margin: 1mm 0 0; }
  .exh { display: flex; justify-content: space-between; align-items: center; font-size: 11pt; }
  .pts { font-weight: 900; font-size: 13pt; width: 7mm; height: 7mm; line-height: 7mm; text-align: center; border-radius: 50%; }
  .pts.circ { background: ${C.ink}; color: #fff; }
  .steps { counter-reset: s; list-style: none; padding: 0; } .steps > li { counter-increment: s; position: relative; padding-left: 9mm; margin-bottom: 2mm; }
  .steps > li::before { content: counter(s); position: absolute; left: 0; top: 0.2mm; width: 6mm; height: 6mm; border-radius: 50%; background: ${C.ink}; color: #fff; font-weight: 900; text-align: center; line-height: 6mm; font-size: 9.6pt; }
  .photo { width: 100%; border-radius: 3mm; display: block; }
  .photo.wide { object-fit: cover; margin-top: 5mm; }
  .cap { font-size: 8.4pt; color: ${C.grey}; margin: 1.2mm 0 0; }
  .cover { padding: 0; background: ${C.ink}; color: ${C.paper}; }
  .cover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 62%; }
  .cover .shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,8,6,.78) 0%, rgba(10,8,6,.28) 26%, rgba(10,8,6,0) 45%, rgba(10,8,6,0) 70%, rgba(10,8,6,.86) 100%); }
  .cover .top { position: absolute; left: 0; right: 0; top: 27mm; text-align: center; } .cover .top svg { margin: 0 auto; }
  .cover .tag { font-size: 15pt; margin-top: 7mm; letter-spacing: 0.3px; }
  .cover .bot { position: absolute; left: 18mm; right: 18mm; bottom: 15mm; display: flex; justify-content: space-between; align-items: flex-end; font-size: 11pt; }
  .cover .facts b { font-size: 15pt; }
  .small { font-size: 8.8pt; color: ${C.grey}; }
`;
const foot = (n) => `<div class="foot">${logo(2.6, C.grey)}<span>Rule book · prototype 0.2 · ${D} provisional ruling</span><span>${n}</span></div>`;

const pages = [
`<section class="page cover">
  <img src="../img/cover.jpg" alt=""><div class="shade"></div>
  <div class="top">${logo(27, C.paper)}<div class="tag">Dominoes, played with tangram shapes</div></div>
  <div class="bot"><div class="facts"><b>2–4</b> players &nbsp;·&nbsp; <b>20</b> minutes</div><div style="text-align:right">A game by Jeff Mlakar<br><span style="opacity:.75">Rule book · prototype 0.2</span></div></div>
</section>`,

`<section class="page">
  <h1>One picture. Everyone builds it.</h1>
  <p class="lead">Together you lay tangram shapes into one growing picture on the table. In your hand are goal cards, each showing a small figure. When the shape <b>you</b> place finishes one of your figures somewhere in the picture, you score the card. The first player to reach <b>15 points</b> wins.</p>
  <h2 style="--c:${C.L}">What is in the box</h2>
  <div class="shapes">${shapesRow}</div>
  <div class="cols">
    <div>
      <table><tr><th>Shape</th><th>In the box</th><th>Dots</th></tr>
        <tr><td>Small triangle</td><td>24</td><td>3: the corners</td></tr>
        <tr><td>Medium triangle</td><td>12</td><td>4: corners, middle of the long side</td></tr>
        <tr><td>Large triangle</td><td>24</td><td>6: corners, middle of every side</td></tr>
        <tr><td>Square</td><td>12</td><td>4: the corners</td></tr>
        <tr><td>Parallelogram</td><td>12</td><td>4: the corners</td></tr></table>
      <p class="small">84 shapes: twelve complete tangram sets. Two neighbouring dots on a side are always one short step or one long step apart, and that is what decides which sides fit together.</p>
    </div>
    <div>
      <ul>
        <li><b>36 goal cards.</b> A figure of 3 or 4 shapes and three scores: <b>outline</b>, <b>mirror</b> and, in the black circle, <b>exact</b>.</li>
        <li><b>The offer mat</b> with room for three shapes.</li>
        <li><b>A score track</b> and a marker for each player.</li>
        <li><b>4 player aids</b> and this rule book.</li>
      </ul>
      <p class="small">The shapes that are not in play form the <b>supply</b>, next to the table.</p>
    </div>
  </div>
  <h2 style="--c:${C.M}">Setup</h2>
  <div class="cols">
    <ol class="steps">
      <li>Shuffle the goal cards. Deal <b>3</b> to each player, <b>face up</b>. The rest is the deck. Goal cards are open for the whole game.</li>
      <li>Put one large triangle, one square and one parallelogram on the offer mat.</li>
      <li>Choose a first player at random. Put every marker on 0.</li>
      <li>In turn order, each player takes one shape from the offer and refills it (see <i>Take a new shape</i>). Go round until everyone has <b>3 shapes</b>. These are your <b>cache</b>; caches are open too.</li>
      <li>The first player takes the first turn.</li>
    </ol>
    <div><img class="photo" src="../img/table.jpg" alt=""><p class="cap">A game for two in progress: the shared picture in the middle, each player's three shapes and three goal cards in front of them, the offer on the right, the deck on the left.</p></div>
  </div>
  ${foot(2)}
</section>`,

`<section class="page">
  <h1>Your turn</h1>
  <p class="lead">A turn has two steps, always in this order: <b>place a shape</b>, then <b>take a new shape</b>.</p>
  <h2 style="--c:${C.S}">1 · Place a shape</h2>
  <p>Choose one shape of your cache and add it to the picture. You may turn it any way and flip it over (only the parallelogram changes when flipped). The very first shape of the game can go anywhere. Every later shape must obey both rules:</p>
  <div class="box"><ol style="margin:0">
    <li><b>Side on side.</b> One side of your shape lies along one side of a shape already in the picture.</li>
    <li><b>Two dots meet.</b> At least two dots on that side of your shape sit exactly on two dots of the other shape's side.</li>
  </ol></div>
  <p>Shapes never overlap. Gaps and holes in the picture are fine. A placed shape stays where it is for the rest of the game.</p>
  <div class="dias">${diagrams}</div>
  <div class="cols">
    <div>
      <h3>Good to know</h3>
      <ul>
        <li>Dots are a short step or a long step apart, and only equal steps can meet. So a square never fits the long side of a large triangle, but it fits a short side of it, or the long side of a medium triangle.</li>
        <li>You may slide a shape along a side as long as two dots still meet.</li>
        <li>Your shape may touch several shapes at once. One side with two meeting dots is enough.</li>
      </ul>
    </div>
    <div>
      <h3>If nothing fits</h3>
      <p>If none of your three shapes can be placed anywhere, put one of them back into the supply instead.${D} Then go on with step 2. This is rare.</p>
      <h3>No take-backs</h3>
      <p>A placed shape cannot be moved or taken back.</p>
    </div>
  </div>
  <img class="photo wide" src="../img/closeup.jpg" alt="" style="height:40mm">
  ${foot(3)}
</section>`,

`<section class="page">
  <h1>Completing a goal card</h1>
  <p class="lead">After you place a shape, look at your three goal cards. You complete a card if the shape you just placed is <b>part of</b> a group of shapes in the picture that forms the card's figure, turned any way.</p>
  <p>The rest of the picture does not matter: the figure may be surrounded by other shapes.${D} What the group looks like decides which number you score:</p>
  <div class="score">
    <div>${card3}</div>
    ${example(s3, 'Exact', g3.exact, 'The same shapes in the same arrangement. You score the number in the black circle.')}
    ${example(outline3, 'Outline', g3.outline, 'The same silhouette, built from other shapes: here two small triangles take the place of the medium one.')}
    ${example(mirror3, 'Mirror', g3.mirror, 'The figure flipped over, as in a mirror. Its silhouette built from other shapes counts as well.')}
  </div>
  <div class="cols">
    <ul>
      <li><b>Only your move counts.</b> You score only with the shape you place, and only your own cards. A figure that appears through another player's move scores for nobody, then or later.</li>
      <li>If a figure fits more than one of the three descriptions (some figures are their own mirror image), score the highest number.${D}</li>
      <li>One shape can complete two or even three of your cards at once. Score them all.${D}</li>
    </ul>
    <ul>
      <li>Put the completed card face up in your score pile and move your marker.</li>
      <li>Draw a new goal card so that you have three again. The new card cannot be scored with the shape you have just placed.${D} If the deck is empty, you do not draw.${D}</li>
      <li>The shapes of the figure stay in the picture. They can be part of other figures later.</li>
    </ul>
  </div>
  <h2 style="--c:${C.L}">2 · Take a new shape</h2>
  <div class="cols">
    <div>
      <p>Take <b>one of the three shapes on offer</b> into your cache. You have three shapes again.</p>
      <p>Then fill the empty place of the offer: choose <b>any of the five types</b> from the supply and put one shape of it on offer. If the supply has run out of a type, that type cannot be chosen.${D}</p>
      <p>Now it is the next player's turn.</p>
    </div>
    <div class="box"><p><b>Think about the next player.</b> Everything is open: their cards, their shapes, the offer. The shape you put on offer is the one they may take, and the shape you leave in the picture is the one they may build on.</p></div>
  </div>
  ${foot(4)}
</section>`,

`<section class="page">
  <h1>The end of the game</h1>
  <p class="lead">The game ends at once when a player reaches <b>15 points</b> or more. That player wins.${D}</p>
  <p>The others are ranked by their points. Players with the same points are ranked by the number of goal cards they completed.${D} For a shorter game play to <b>10</b>, for a longer one to <b>20</b>: agree before you start.</p>
  <h2 style="--c:${C.gold}">Three other ways to refill the offer</h2>
  <p>In the basic rule you choose the shape that goes on offer, so the shape you need is nearly always within reach. These variants make the supply tighter. They are being tested; choose one before the game.</p>
  <table>
    <tr><th style="width:38mm">Variant</th><th>After you take a shape from the offer…</th></tr>
    <tr><td><b>Draw two, offer one</b><br><span class="small">recommended</span></td><td>Draw two shapes at random and choose which of them goes on offer. The other one returns to the supply.</td></tr>
    <tr><td><b>Random</b></td><td>Draw one shape at random and put it on offer.</td></tr>
    <tr><td><b>The bag</b></td><td>Put two complete tangram sets (14 shapes) in a bag. Draw the new shape for the offer from the bag. When the bag is empty, fill it with two more sets. Everyone may count what is left in it.</td></tr>
  </table>
  <p class="small">To draw at random, use a bag or box holding complete tangram sets: then small and large triangles come up twice as often as the other shapes, which is what the cards expect.</p>
  <h2 style="--c:${C.M}">Questions that come up</h2>
  <div class="cols">
    <div>
      <h3>Can I complete a card on another player's turn?</h3><p>No. Only the player who places the finishing shape can score, with their own cards.</p>
      <h3>The figure is on the table, but I did not place its last shape. Can I still score it?</h3><p>Only if a shape you place later is part of a group that forms the figure again, somewhere else or with other shapes.</p>
      <h3>Does the figure have to stand free?</h3><p>No. Other shapes may touch it on every side.${D}</p>
    </div>
    <div>
      <h3>May a figure be turned?</h3><p>Yes, any way. Turning never changes what you score; only flipping it over makes it a mirror image.</p>
      <h3>Do the dots matter for a goal card?</h3><p>No. Dots only decide where a shape may be placed. A goal card looks at the shapes and their outline.</p>
      <h3>What is open information?</h3><p>Everything: all goal cards, all caches, the offer and the score piles. Only the deck is face down.</p>
    </div>
  </div>
  <img class="photo wide" src="../img/cards.jpg" alt="" style="height:37mm;object-position:50% 38%">
  ${foot(5)}
</section>`,

`<section class="page">
  <h1>Making your own copy</h1>
  <p class="lead">Everything in this box can be printed at home. The files are in the <b>print</b> folder of the production kit.</p>
  <div class="cols">
    <div>
      <h3>Shapes</h3>
      <p>Print <i>tanimos_shapes.pdf</i> twice, on both sides, at 100 %. Glue the sheets to 2 mm card or foam board and cut along every black line: each square falls into the seven shapes of a tangram. The back carries the same dots, so that the parallelogram can be flipped over.</p>
      <p>Or print the shapes in 3D from the five STL files (25 mm to the unit, 4 mm thick, with a dimple for every dot on both faces): 24 small, 12 medium and 24 large triangles, 12 squares, 12 parallelograms.</p>
      <h3>Cards</h3>
      <p>Print <i>tanimos_cards.pdf</i> on heavy paper, the last page on the back of each sheet, and cut along the marks. The cards are poker size (63.5 × 88.9 mm) and fit standard sleeves.</p>
    </div>
    <div>
      <h3>Score track</h3>
      <p>Print <i>tanimos_score_track.pdf</i> once. It also holds the offer mat and four markers. <i>tanimos_card_box.pdf</i> folds into a box for the cards.</p>
      <h3>Black and white</h3>
      <p>Every file exists in a black-and-white version, in the designer's original look: white shapes with black dots, and black figures on the cards.</p>
      <h3>Check the size</h3>
      <p>Each sheet has a line that must measure 50 mm. If it does not, switch off "fit to page" in the print dialog.</p>
      <div class="box" style="display:flex;gap:5mm;align-items:center">${emblem(24)}<div>A digital version of <b>Tanimos</b> for Board Game Arena is in development. There the computer checks every placement and every goal card.<br><span class="small">Designed by Jeff Mlakar. Prototype 0.2, December 2026.</span></div></div>
    </div>
  </div>
  <h2 style="--c:${C.S}">The turn in short</h2>
  <ol class="steps" style="columns:3;column-gap:8mm">
    <li><b>Place a shape</b> from your cache: side on side, two dots meet.</li>
    <li><b>Score</b> every one of your cards that the shape completes, and draw new cards.</li>
    <li><b>Take a shape</b> from the offer and refill the offer.</li>
  </ol>
  <p class="small" style="margin-top:6mm">${D} Provisional rulings: these points are not in the designer's first notes. They are the rulings used by the Board Game Arena version, listed with their reasons in <i>docs/RULES-ANALYSIS.md</i>, and may still change.</p>
  <img class="photo wide" src="../img/banner.jpg" alt="" style="height:43mm">
  ${foot(6)}
</section>`,
];

const p = write('build/print/tanimos_rulebook.html', html('Tanimos rule book', pages.join('\n'), CSS));
pdf(p, path.join(ROOT, 'out', 'print', 'tanimos_rulebook.pdf'));
console.log('wrote out/print/tanimos_rulebook.pdf');
