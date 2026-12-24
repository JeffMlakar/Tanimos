/**
 * Print-and-play files (US Letter, true size): goal cards, shapes, score track with offer mat.
 *   node production/src/print.mjs
 * Output: production/out/print/*.pdf
 */
import path from 'node:path';
import { ROOT, C, G, GOALS, NAMES, f, html, write, shapeSvg, tangramSquare, wordmark, wordmarkWidth, fitGroup } from './lib.mjs';
import * as K from './cards.mjs';
import { pdf } from './shot.mjs';

const PW = 215.9, PH = 279.4;
const PAGE_CSS = `@page { size: ${PW}mm ${PH}mm; margin: 0; } svg.page { page-break-after: always; break-after: page; }`;
const page = (inner) => `<svg class="page" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" width="${PW}mm" height="${PH}mm">${inner}</svg>`;
const out = (name, pages) => {
    const p = write(`build/print/${name}.html`, html(name, pages.join('\n'), PAGE_CSS));
    pdf(p, path.join(ROOT, 'out', 'print', name + '.pdf'));
    console.log('wrote out/print/' + name + '.pdf');
};
const header = (title, note) => `${wordmark(14, 9.5, 4.2, C.ink)}
  <text x="${14 + wordmarkWidth(4.2) + 4}" y="13.4" font-size="3.6" font-weight="700" fill="${C.ink}">${title}</text>
  <text x="${PW - 14}" y="13.4" font-size="2.7" text-anchor="end" fill="${C.grey}">${note}</text>`;
const ruler = (x, y) => `<g stroke="#000" stroke-width="0.2"><line x1="${x}" y1="${y}" x2="${x + 50}" y2="${y}"/><line x1="${x}" y1="${y - 1.5}" x2="${x}" y2="${y + 1.5}"/><line x1="${x + 50}" y1="${y - 1.5}" x2="${x + 50}" y2="${y + 1.5}"/></g>
  <text x="${x + 25}" y="${y - 1.2}" font-size="2.3" text-anchor="middle" fill="#444">This line is 50 mm (1.97 in) long when printed at 100 %</text>`;

// ---------------------------------------------------------------------------------- player aid card
function aidCard() {
    const L = (y, t, o = {}) => `<text x="${o.x || 6}" y="${y}" font-size="${o.s || 2.55}" font-weight="${o.w || 400}" fill="${o.c || C.ink}"${o.a ? ` text-anchor="${o.a}"` : ''}>${t}</text>`;
    const step = (y, n, title, lines) => `<circle cx="9" cy="${y - 1}" r="3" fill="${C.ink}"/><text x="9" y="${y + 0.2}" font-size="3.6" font-weight="900" fill="${C.paper}" text-anchor="middle">${n}</text>
      ${L(y, title, { x: 14.5, s: 3.1, w: 900 })}${lines.map((t, i) => L(y + 4.1 + i * 3.45, t, { x: 14.5 })).join('')}`;
    const g3 = GOALS.find((g) => g.id === 3);
    const sh = g3.pieces.map((p) => G.makePiece(p.t, p.ori, p.pos));
    const row = (y, kind, label, text) => {
        const pic = kind === 'exact' ? fitGroup(sh, 6, y - 3.5, 8, 4.9, { opts: { style: 'colour', dots: false, stroke: 0.07 } })
            : fitGroup(sh, 6, y - 3.5, 8, 4.9, { mirror: kind === 'mirror', opts: { style: 'flat', fill: kind === 'mirror' ? C.grey : C.ink } });
        return `${pic}${L(y - 1.0, label, { x: 16.5, s: 2.4, w: 900 })}${L(y + 1.8, text, { x: 16.5, s: 2.2, c: C.grey })}`;
    };
    return `<g>
      <rect width="${K.CW}" height="${K.CH}" rx="3.2" fill="${C.paper}"/>
      <rect x="2.2" y="2.2" width="${K.CW - 4.4}" height="${K.CH - 4.4}" rx="2" fill="none" stroke="${C.ink}" stroke-width="0.35"/>
      ${wordmark(6, 5.6, 3, C.ink)}${L(8, 'YOUR TURN', { x: K.CW - 6, a: 'end', s: 2.5, w: 700, c: C.grey })}
      ${step(16.5, 1, 'Place a shape', ['Side against side: at least', 'two dots of each must meet.', 'No overlap. No take-backs.'])}
      ${step(34.5, 2, 'Score your cards', ['If your shape finishes the figure', 'of one of your cards: score it,', 'then draw a new card.'])}
      ${step(52.5, 3, 'Take a shape', ['Take one of the 3 on offer,', 'then refill the offer.'])}
      <line x1="5" y1="64.6" x2="${K.CW - 5}" y2="64.6" stroke="${C.ink}" stroke-width="0.25"/>
      ${row(69.6, 'exact', 'EXACT', 'same shapes, same places')}
      ${row(75.9, 'outline', 'OUTLINE', 'same silhouette, other shapes')}
      ${row(82.2, 'mirror', 'MIRROR', 'the figure flipped over')}
    </g>`;
}

// ---------------------------------------------------------------------------------- cards
function cards(style, name) {
    const pages = [];
    for (let i = 0; i < GOALS.length; i += 9) {
        pages.push(K.sheet(GOALS.slice(i, i + 9).map((g) => K.cardFront(g, { style })), { note: `Tanimos goal cards ${i + 1}–${Math.min(i + 9, 36)} of 36 · front · print at 100 % · cut along the marks` }));
    }
    pages.push(K.sheet(Array(4).fill(aidCard()), { note: 'Tanimos player aids (one per player) · front' }));
    pages.push(K.sheet(Array(9).fill(K.cardBack()), { note: 'Tanimos card backs · print on the back of every card sheet (flip on the long edge)' }));
    out(name, pages);
}

// ---------------------------------------------------------------------------------- shapes
function shapes(style, name) {
    const U = 25, side = 2 * Math.SQRT2 * U, gap = 7;
    const x0 = (PW - 2 * side - gap) / 2, y0 = 24;
    const sq = tangramSquare();
    const sets = (mirror) => {
        let s = '';
        for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
            const cx = x0 + side / 2 + c * (side + gap), cy = y0 + side / 2 + r * (side + gap);
            s += `<g transform="translate(${f(cx)} ${f(cy)}) rotate(45) scale(${U})">${sq.map((p) => shapeSvg(p, { style, stroke: 0.022, strokeColor: '#000' })).join('')}</g>`;
        }
        return mirror ? `<g transform="translate(${PW} 0) scale(-1 1)">${s}</g>` : s;
    };
    const foot = (t) => `<text x="${PW / 2}" y="${PH - 7}" font-size="2.6" text-anchor="middle" fill="#444">${t}</text>`;
    out(name, [
        page(`${header('Shapes · sheet of 6 sets (42 shapes)', 'Print 2 copies for the full game (84 shapes) · front')}${sets(false)}${ruler((PW - 50) / 2, PH - 14)}
          ${foot('Glue to 2 mm card or foam board, then cut along every black line. Each square gives 2 large, 1 medium and 2 small triangles, 1 square and 1 parallelogram.')}`),
        page(`${header('Shapes · back', 'Print on the back of the front sheet (flip on the long edge)')}${sets(true)}
          ${foot('The back shows the same dots, so the parallelogram can be flipped over. If you cannot print on both sides, copy the dots onto the back of the 12 parallelograms by hand.')}`),
    ]);
}

// ---------------------------------------------------------------------------------- score track, offer mat, markers
function board() {
    const STEP = 11.6, X = 22, W = 40, Y0 = 24, N = 20;
    const y = (v) => Y0 + (N - v) * STEP;
    let t = '';
    for (let v = 0; v <= N; v++) {
        const fill = v === 15 ? C.gold : (v === 10 || v === 20 ? '#f7dc9a' : (v % 2 ? C.paper : '#fff'));
        t += `<rect x="${X}" y="${f(y(v))}" width="${W}" height="${STEP}" fill="${fill}" stroke="${C.ink}" stroke-width="0.35"/>
          <text x="${X + W / 2}" y="${f(y(v) + STEP / 2 + 2.6)}" font-size="7.2" font-weight="900" text-anchor="middle" fill="${C.ink}">${v}</text>`;
    }
    const tag = (v, text) => `<text x="${X + W + 3}" y="${f(y(v) + STEP / 2 + 1)}" font-size="2.7" font-weight="700" fill="${C.ink}">${text}</text>`;
    const OX = 98, OY = 30, S = 56;
    let offer = `<text x="${OX}" y="${OY - 3}" font-size="3.4" font-weight="900" fill="${C.ink}" letter-spacing="0.4">THE OFFER</text>`;
    for (let i = 0; i < 3; i++) offer += `<rect x="${OX}" y="${OY + i * (S + 5)}" width="${S}" height="${S}" rx="3" fill="${C.paper}" stroke="${C.ink}" stroke-width="0.4" stroke-dasharray="2 1.6"/>`;
    const first = ['L', 'Q', 'P'];
    first.forEach((tp, i) => {
        const s = G.makePiece(tp, 0, [0, 0, 0, 0]);
        offer += `<g opacity="0.16" transform="translate(${OX + S / 2} ${OY + i * (S + 5) + S / 2}) scale(20) translate(${f(-(s.bbox[0] + s.bbox[2]) / 2)} ${f(-(s.bbox[1] + s.bbox[3]) / 2)})">${shapeSvg(s, { style: 'flat', fill: C.ink, dots: false })}</g>`;
    });
    offer += `<text x="${OX}" y="${OY + 3 * (S + 5) + 2}" font-size="2.6" fill="${C.grey}">At the start: one large triangle, one square, one parallelogram.</text>`;
    // markers: one little shape per player, as on Board Game Arena
    const MX = 168, MY = 30, cols = ['#d7263d', '#1b9e4b', '#1f6fd0', '#f59e0b'], mt = ['Q', 'S', 'P', 'M'];
    let markers = `<text x="${MX}" y="${MY - 3}" font-size="3.4" font-weight="900" fill="${C.ink}" letter-spacing="0.4">MARKERS</text>`;
    cols.forEach((col, i) => {
        const s = G.makePiece(mt[i], 0, [0, 0, 0, 0]);
        markers += `<g transform="translate(${MX + 14} ${MY + 13 + i * 27}) scale(13) translate(${f(-(s.bbox[0] + s.bbox[2]) / 2)} ${f(-(s.bbox[1] + s.bbox[3]) / 2)})">${shapeSvg(s, { style: 'flat', fill: col, strokeColor: '#000', stroke: 0.04 })}${shapeSvg(s, { style: 'colour', fill: col, stroke: 0.04, strokeColor: '#000' }).replace(/fill="#(fff|15171c)"/g, 'fill="#fff"')}</g>`;
    });
    markers += `<text x="${MX}" y="${MY + 4 * 27 + 4}" font-size="2.6" fill="${C.grey}"><tspan x="${MX}">Cut out one marker per</tspan><tspan x="${MX}" dy="3.6">player (or use any four</tspan><tspan x="${MX}" dy="3.6">tokens you like).</tspan></text>`;
    out('tanimos_score_track', [page(`${header('Score track, offer mat and markers', 'Print once · glue to card')}
      ${t}${tag(15, '◀ 15: you win')}${tag(10, '◀ 10: short game')}${tag(20, '◀ 20: long game')}
      <text x="${X + W / 2}" y="${Y0 - 3}" font-size="3.4" font-weight="900" text-anchor="middle" fill="${C.ink}" letter-spacing="0.4">SCORE</text>
      ${offer}${markers}${ruler(98, PH - 14)}`)]);
}

// ---------------------------------------------------------------------------------- tuck box for the cards
function tuckBox() {
    // inside: 66 x 91 x 17 mm (40 sleeveless poker cards with a little room). Solid = cut, dashed = fold.
    const W = 66, H = 91, D = 17, GL = 12, TK = 14, DF = 13;
    const x0 = (PW - (GL + D + W + D + W)) / 2, y0 = 70;
    const xs = [x0, x0 + GL, x0 + GL + D, x0 + GL + D + W, x0 + GL + 2 * D + W, x0 + GL + 2 * D + 2 * W];   // glue | side | front | side | back
    const top = y0, bot = y0 + H;
    const P = (pts) => pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
    const flap = (xa, xb, y, dir, depth, cut = 3) => [[xa, y], [xa + cut, y + dir * depth], [xb - cut, y + dir * depth], [xb, y]];
    // outline, clockwise from the top-left of the glue flap
    const outline = [
        [xs[0], top + 5], [xs[1], top],
        ...flap(xs[1], xs[2], top, -1, DF),                                   // dust flap, top left
        [xs[2], top], [xs[3], top],
        ...flap(xs[3], xs[4], top, -1, DF),                                   // dust flap, top right
        [xs[4], top - D], [xs[4] + 2, top - D - TK + 4], [xs[4] + 6, top - D - TK], [xs[5] - 6, top - D - TK], [xs[5] - 2, top - D - TK + 4], [xs[5], top - D],   // lid + tuck
        [xs[5], bot + D], [xs[5] - 2, bot + D + TK - 4], [xs[5] - 6, bot + D + TK], [xs[4] + 6, bot + D + TK], [xs[4] + 2, bot + D + TK - 4], [xs[4], bot + D],      // bottom + tuck
        ...flap(xs[3], xs[4], bot, 1, DF).reverse(),
        [xs[3], bot], [xs[2], bot],
        ...flap(xs[1], xs[2], bot, 1, DF).reverse(),
        [xs[1], bot], [xs[0], bot - 5],
    ];
    const fold = (x1, y1, x2, y2) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`;
    const folds = [1, 2, 3, 4].map((i) => fold(xs[i], top, xs[i], bot)).join('')
        + fold(xs[1], top, xs[2], top) + fold(xs[3], top, xs[4], top) + fold(xs[1], bot, xs[2], bot) + fold(xs[3], bot, xs[4], bot)
        + fold(xs[4], top, xs[5], top) + fold(xs[4], top - D, xs[5], top - D) + fold(xs[4], bot, xs[5], bot) + fold(xs[4], bot + D, xs[5], bot + D);
    const sq = tangramSquare();
    const ww = wordmarkWidth(7.4), ws = wordmarkWidth(5);
    const sideMark = (x) => `<g transform="translate(${f(x + D / 2 + 2.5)} ${f(top + H / 2 + ws / 2)}) rotate(-90)">${wordmark(0, 0, 5, C.paper)}</g>`;
    const art = `
      <g transform="translate(${f(xs[2] + W / 2)} ${f(top + 36)}) rotate(45) scale(11.5)">${sq.map((p) => shapeSvg(p, { stroke: 0.05, strokeColor: C.paper, dotR: 0.06 })).join('')}</g>
      ${wordmark(xs[2] + (W - ww) / 2, top + 62, 7.4, C.paper)}
      <text x="${f(xs[2] + W / 2)}" y="${f(top + 79)}" font-size="3.2" text-anchor="middle" fill="${C.paper}" letter-spacing="0.5">36 GOAL CARDS · 4 PLAYER AIDS</text>
      ${sideMark(xs[1])}${sideMark(xs[3])}
      ${wordmark(xs[4] + (W - ww) / 2, top + 22, 7.4, C.paper)}
      <text x="${f(xs[4] + W / 2)}" y="${f(top + 41)}" font-size="3.3" text-anchor="middle" fill="${C.paper}"><tspan x="${f(xs[4] + W / 2)}">Dominoes, played with</tspan><tspan x="${f(xs[4] + W / 2)}" dy="4.6">tangram shapes</tspan></text>
      <text x="${f(xs[4] + W / 2)}" y="${f(top + 70)}" font-size="2.8" text-anchor="middle" fill="${C.paper}" opacity="0.75"><tspan x="${f(xs[4] + W / 2)}">2–4 players · 20 minutes</tspan><tspan x="${f(xs[4] + W / 2)}" dy="4">A game by Jeff Mlakar</tspan></text>
      <text x="${f(xs[0] + GL / 2)}" y="${f(top + H / 2)}" font-size="2.4" text-anchor="middle" fill="#888" transform="rotate(-90 ${f(xs[0] + GL / 2)} ${f(top + H / 2)})">glue</text>`;
    out('tanimos_card_box', [page(`${header('Box for the cards', 'Print once on card · cut the solid outline · fold the dashed lines')}
      <polygon points="${P(outline)}" fill="${C.ink}" stroke="#000" stroke-width="0.3" stroke-linejoin="round"/>
      <polygon points="${P([[xs[0], top + 5], [xs[1], top], [xs[1], bot], [xs[0], bot - 5]])}" fill="#fff" stroke="#000" stroke-width="0.3"/>
      <g stroke="${C.grey}" stroke-width="0.25" stroke-dasharray="1.6 1.4">${folds}</g>
      ${art}${ruler((PW - 50) / 2, PH - 14)}
      <text x="${PW / 2}" y="${PH - 7}" font-size="2.6" text-anchor="middle" fill="#444">Inside 66 × 91 × 17 mm. Score the folds first. Glue the white flap behind the back panel; the lid and the bottom tuck in.</text>`)]);
}

const only = process.argv[2];
const jobs = { cards: () => cards('colour', 'tanimos_cards'), cards_bw: () => cards('bw', 'tanimos_cards_black_and_white'), shapes: () => shapes('colour', 'tanimos_shapes'), shapes_bw: () => shapes('bw', 'tanimos_shapes_black_and_white'), board, box: tuckBox };
for (const k in jobs) if (!only || only === k) jobs[k]();
