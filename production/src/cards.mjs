/** Goal cards (poker size, 63.5 x 88.9 mm): fronts, back, and the 9-up print sheets. */
import { C, G, GOALS, f, fitGroup, goalShapes, shapeSvg, bboxOf, wordmark, wordmarkWidth, tangramSquare } from './lib.mjs';

export const CW = 63.5, CH = 88.9;
const UNIT = 10.6;   // mm per game unit on every card, so figures can be compared in size

function picto(shapes, x, y, w, h, kind) {
    // small explanation picture: exact = the pieces, outline = the silhouette, mirror = silhouette flipped
    const [a, b, c, d] = bboxOf(shapes);
    const k = Math.min(w / (c - a), h / (d - b), 3.1);
    if (kind === 'exact') return fitGroup(shapes, x, y, w, h, { scale: k, opts: { style: 'colour', dots: false, stroke: 0.07, strokeColor: C.ink } });
    return fitGroup(shapes, x, y, w, h, { scale: k, mirror: kind === 'mirror', opts: { style: 'flat', fill: kind === 'mirror' ? C.grey : C.ink, stroke: 0.02 } });
}

export function cardFront(goal, { style = 'colour' } = {}) {
    const shapes = goalShapes(goal);
    const cell = (i) => 4 + i * 18.5;
    const label = (i, t) => `<text x="${cell(i) + 9.25}" y="69.2" text-anchor="middle" font-size="2.35" font-weight="700" letter-spacing="0.28" fill="${C.grey}">${t}</text>`;
    const num = (i, n, circled) => (circled
        ? `<circle cx="${cell(i) + 9.25}" cy="77.6" r="5.6" fill="${C.ink}"/><text x="${cell(i) + 9.25}" y="80.55" text-anchor="middle" font-size="8.4" font-weight="900" fill="${C.paper}">${n}</text>`
        : `<text x="${cell(i) + 9.25}" y="80.55" text-anchor="middle" font-size="8.4" font-weight="900" fill="${C.ink}">${n}</text>`);
    const figStyle = style === 'colour' ? { style: 'colour', stroke: 0.045 } : { style: 'card', stroke: 0.045 };
    const pic = (i, kind) => (style === 'colour' ? picto(shapes, cell(i) + 3.2, 59.4, 12.1, 6.6, kind)
        : picto(shapes, cell(i) + 3.2, 59.4, 12.1, 6.6, kind === 'exact' ? 'exactbw' : kind));
    return `<g>
      <rect x="0" y="0" width="${CW}" height="${CH}" rx="3.2" fill="${C.paper}"/>
      <rect x="2.2" y="2.2" width="${CW - 4.4}" height="${CH - 4.4}" rx="2" fill="none" stroke="${C.ink}" stroke-width="0.35"/>
      ${wordmark(5, 5.1, 2.3, C.ink)}
      <text x="${CW - 5}" y="7.3" text-anchor="end" font-size="2.5" font-weight="700" fill="${C.grey}">${String(goal.id).padStart(2, '0')}</text>
      ${fitGroup(shapes, 4, 9.5, CW - 8, 46, { scale: UNIT, opts: figStyle })}
      <line x1="5" y1="57.4" x2="${CW - 5}" y2="57.4" stroke="${C.ink}" stroke-width="0.25"/>
      ${pic(0, 'outline')}${pic(1, 'mirror')}${style === 'colour' ? pic(2, 'exact') : fitGroup(shapes, cell(2) + 3.2, 59.4, 12.1, 6.6, { scale: Math.min(3.1, 12.1 / (bboxOf(shapes)[2] - bboxOf(shapes)[0]), 6.6 / (bboxOf(shapes)[3] - bboxOf(shapes)[1])), opts: { style: 'card', dots: false, stroke: 0.09 } })}
      ${label(0, 'OUTLINE')}${label(1, 'MIRROR')}${label(2, 'EXACT')}
      ${num(0, goal.outline)}${num(1, goal.mirror)}${num(2, goal.exact, true)}
      <line x1="${cell(1)}" y1="60.5" x2="${cell(1)}" y2="84" stroke="${C.paper2}" stroke-width="0.3"/>
      <line x1="${cell(2)}" y1="60.5" x2="${cell(2)}" y2="84" stroke="${C.paper2}" stroke-width="0.3"/>
    </g>`;
}

/** Card back: the tangram square on ink, with a quiet pattern of outlines. */
export function cardBack() {
    const sq = tangramSquare();
    let pat = '';
    const shapes = ['L', 'M', 'S', 'Q', 'P'];
    let n = 0;
    for (let y = -1; y < 9; y++) for (let x = -1; x < 7; x++) {
        const t = shapes[(x * 2 + y * 3 + 50) % 5], ori = (x * 3 + y * 5 + 80) % 8;
        const s = G.makePiece(t, ori, [0, 0, 0, 0]);
        pat += `<g transform="translate(${f(x * 11.5 + (y % 2) * 5.7 + 4)} ${f(y * 11.2 + 3)}) scale(3.6) translate(${f(-s.cx)} ${f(-s.cy)})">${shapeSvg(s, { style: 'flat', fill: 'none', strokeColor: '#3a3f4b', stroke: 0.07, dots: false })}</g>`;
        n++;
    }
    const k = 8.2, ww = wordmarkWidth(5.2);
    return `<g>
      <clipPath id="cb"><rect x="0" y="0" width="${CW}" height="${CH}" rx="3.2"/></clipPath>
      <g clip-path="url(#cb)"><rect x="0" y="0" width="${CW}" height="${CH}" fill="${C.ink}"/>${pat}</g>
      <rect x="2.2" y="2.2" width="${CW - 4.4}" height="${CH - 4.4}" rx="2" fill="none" stroke="${C.paper}" stroke-width="0.35"/>
      <circle cx="${CW / 2}" cy="38" r="21" fill="${C.ink}"/>
      <g transform="translate(${CW / 2} 38) rotate(45) scale(${k})">${sq.map((s) => shapeSvg(s, { style: 'colour', stroke: 0.06, strokeColor: C.ink, dots: true, dotR: 0.06 })).join('')}</g>
      <rect x="${(CW - ww) / 2 - 3}" y="64.5" width="${ww + 6}" height="11.2" fill="${C.ink}"/>
      ${wordmark((CW - ww) / 2, 67.5, 5.2, C.paper)}
    </g>`;
}

/** A US Letter sheet (215.9 x 279.4 mm) with up to 9 cards and crop marks. cards: SVG strings. */
export function sheet(cards, { mirrorColumns = false, note = '' } = {}) {
    const PW = 215.9, PH = 279.4, x0 = (PW - 3 * CW) / 2, y0 = (PH - 3 * CH) / 2;
    let out = '', marks = '';
    cards.forEach((c, i) => {
        const col = mirrorColumns ? 2 - (i % 3) : i % 3, row = Math.floor(i / 3);
        out += `<g transform="translate(${f(x0 + col * CW)} ${f(y0 + row * CH)})">${c}</g>`;
    });
    for (let i = 0; i <= 3; i++) {
        const x = x0 + i * CW, y = y0 + i * CH;
        marks += `<line x1="${f(x)}" y1="${f(y0 - 5)}" x2="${f(x)}" y2="${f(y0 - 1)}"/><line x1="${f(x)}" y1="${f(y0 + 3 * CH + 1)}" x2="${f(x)}" y2="${f(y0 + 3 * CH + 5)}"/>`;
        marks += `<line x1="${f(x0 - 5)}" y1="${f(y)}" x2="${f(x0 - 1)}" y2="${f(y)}"/><line x1="${f(x0 + 3 * CW + 1)}" y1="${f(y)}" x2="${f(x0 + 3 * CW + 5)}" y2="${f(y)}"/>`;
    }
    return `<svg class="page" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" width="${PW}mm" height="${PH}mm">
      ${out}<g stroke="#000" stroke-width="0.15">${marks}</g>
      <text x="${PW / 2}" y="${PH - 2.2}" text-anchor="middle" font-size="2.4" fill="#777">${note}</text></svg>`;
}

export function cardSvg(inner, pxPerMm = 12) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CW} ${CH}" width="${CW * pxPerMm}" height="${CH * pxPerMm}">${inner}</svg>`;
}
export { GOALS };
