/**
 * Shared drawing code of the Tanimos production kit. Everything is SVG text generated from the
 * game's own geometry (tanimos/modules/js/geo.js), so print files, box art and the BGA
 * implementation can never disagree about a shape, a dot or a goal card.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from '../../tanimos/modules/js/geo.js';

export { G };
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = path.resolve(ROOT, '..');
export const GOALS = JSON.parse(fs.readFileSync(path.join(REPO, 'data', 'goals.json'), 'utf8'));

// ---- identity ---------------------------------------------------------------------------------
export const C = {
    ink: '#15171c', paper: '#f6f1e7', paper2: '#ebe3d2', line: '#2a2d34', grey: '#6d6f76',
    L: '#1f6fd0', M: '#1b9e4b', S: '#d7263d', Q: '#1b1c20', P: '#fbfaf6', gold: '#f2b632',
    felt: '#2f5d46',
};
export const DOT = { L: '#fff', M: '#fff', S: '#fff', Q: '#fff', P: '#15171c' };
export const NAMES = { S: 'Small triangle', M: 'Medium triangle', L: 'Large triangle', Q: 'Square', P: 'Parallelogram' };
export const TANGRAM_SET = ['L', 'L', 'M', 'S', 'S', 'Q', 'P'];
export const DOT_INSET = 0.105, DOT_RADIUS = 0.05;

export const f = (n) => (Math.round(n * 1000) / 1000).toString();
const O = [0, 0, 0, 0];

/** Where the dots are drawn: just inside the outline (same rule as tanimos/modules/js/render.js). */
export function dotPositions(shape, inset = DOT_INSET) {
    const n = shape.verts.length, out = [];
    const norm = (i) => {
        const [ax, ay] = shape.fv[i], [bx, by] = shape.fv[(i + 1) % n];
        const l = Math.hypot(bx - ax, by - ay);
        return [-(by - ay) / l, (bx - ax) / l];
    };
    shape.edges.forEach((e, i) => {
        const n2 = norm(i), n1 = norm((i + n - 1) % n);
        const [vx, vy] = shape.fv[i], k = inset / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
        out.push([vx + (n1[0] + n2[0]) * k, vy + (n1[1] + n2[1]) * k]);
        for (let j = 1; j + 1 < e.length; j++) out.push([G.fx(e[j]) + n2[0] * inset, G.fy(e[j]) + n2[1] * inset]);
    });
    return out;
}

/**
 * One shape as SVG, in game units. style: 'colour' | 'bw' (white, black dots) | 'card' (black,
 * white dots, as on the designer's cards) | 'flat' (one fill, no dots, no stroke: silhouettes).
 */
export function shapeSvg(shape, { style = 'colour', stroke = 0.035, fill = null, strokeColor = null, dots = true, dotR = DOT_RADIUS } = {}) {
    const pts = shape.fv.map(([x, y]) => f(x) + ',' + f(y)).join(' ');
    let fc, dc, sc;
    if (style === 'colour') { fc = C[shape.t]; dc = DOT[shape.t]; sc = C.ink; }
    else if (style === 'bw') { fc = '#fff'; dc = '#111'; sc = '#111'; }
    else if (style === 'card') { fc = '#17181c'; dc = '#fff'; sc = '#fff'; }
    else { fc = fill || C.ink; dc = null; sc = fill || C.ink; }
    if (fill) fc = fill;
    if (strokeColor) sc = strokeColor;
    let s = `<polygon points="${pts}" fill="${fc}" stroke="${sc}" stroke-width="${stroke}" stroke-linejoin="round"/>`;
    if (dots && dc) for (const [x, y] of dotPositions(shape)) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${dotR}" fill="${dc}"/>`;
    return s;
}

export function bboxOf(shapes) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const s of shapes) { a = Math.min(a, s.bbox[0]); b = Math.min(b, s.bbox[1]); c = Math.max(c, s.bbox[2]); d = Math.max(d, s.bbox[3]); }
    return [a, b, c, d];
}

/** Shapes fitted and centred in a box of w x h (any unit), as a <g>. scale: units -> box units. */
export function fitGroup(shapes, x, y, w, h, { scale = null, opts = {}, mirror = false } = {}) {
    const [a, b, c, d] = bboxOf(shapes);
    const k = scale || Math.min(w / (c - a), h / (d - b));
    const cx = x + w / 2, cy = y + h / 2, mx = (a + c) / 2, my = (b + d) / 2;
    const tr = `translate(${f(cx)} ${f(cy)}) scale(${mirror ? -k : k} ${k}) translate(${f(-mx)} ${f(-my)})`;
    return `<g transform="${tr}">${shapes.map((s) => shapeSvg(s, opts)).join('')}</g>`;
}

export const goalShapes = (goal) => goal.pieces.map((p) => G.makePiece(p.t, p.ori, p.pos));

/**
 * The classic tangram square as 7 pieces placed with the game's geometry. It stands on a corner
 * (corners at (0,-2) (2,0) (0,2) (-2,0), side 2*sqrt(2)) because then every corner is an exact
 * point; draw it with rotate(45) to see it upright.
 */
const TANGRAM = [
    ['L', [[0, -2], [2, 0], [0, 0]]], ['L', [[0, -2], [0, 0], [-2, 0]]], ['M', [[-1, 1], [1, 1], [0, 2]]],
    ['Q', [[0, 0], [1, 0], [1, 1], [0, 1]]], ['S', [[2, 0], [1, 1], [1, 0]]], ['S', [[0, 0], [0, 1], [-1, 0]]],
    ['P', [[-2, 0], [-1, 0], [0, 1], [-1, 1]]],
];
export function tangramSquare() {
    const keyOf = (pts) => pts.map(([x, y]) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)}`).sort().join(';');
    return TANGRAM.map(([t, verts]) => {
        const want = keyOf(verts);
        for (let ori = 0; ori < 16; ori++) {
            const base = G.makePiece(t, ori, O);
            for (const bv of base.verts) {
                const s = G.makePiece(t, ori, G.sub([verts[0][0], 0, verts[0][1], 0], bv));
                if (keyOf(s.fv) === want) return s;
            }
        }
        throw new Error('tangram piece not found: ' + t);
    });
}

// ---- wordmark: letters cut on a grid with 45-degree corners, like the shapes -----------------------
const LETTERS = {
    T: { w: 4, d: 'M0,0H4V1H2.5V6H1.5V1H0Z' },
    A: { w: 4, d: 'M0,6V2L2,0L4,2V6H3V4.5H1V6ZM1,3.5H3V2.414L2,1.414L1,2.414Z' },
    N: { w: 4, d: 'M0,6V0H1L3,2V0H4V6H3V3.414L1,1.414V6Z' },
    I: { w: 1, d: 'M0,0H1V6H0Z' },
    M: { w: 5, d: 'M0,6V0H1L2.5,1.5L4,0H5V6H4V1.414L2.5,2.914L1,1.414V6Z' },
    O: { w: 4, d: 'M1,0H3L4,1V5L3,6H1L0,5V1ZM1.414,1L1,1.414V4.586L1.414,5H2.586L3,4.586V1.414L2.586,1Z' },
    S: { w: 4, d: 'M1,0H3L4,1H1.414L1,1.414V2.086L1.414,2.5H3L4,3.5V5L3,6H1L0,5H2.586L3,4.586V3.914L2.586,3.5H1L0,2.5V1Z' },
};
/** The TANIMOS wordmark as a <g> with its top-left at (x, y) and the given cap height. */
export function wordmark(x, y, height, fill = C.ink, { gap = 0.75, text = 'TANIMOS' } = {}) {
    const k = height / 6;
    let cx = 0, out = '';
    for (const ch of text) {
        const L = LETTERS[ch];
        out += `<path transform="translate(${f(cx)} 0)" d="${L.d}" fill-rule="evenodd"/>`;
        cx += L.w + gap;
    }
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(k)})" fill="${fill}">${out}</g>`;
}
export function wordmarkWidth(height, { gap = 0.75, text = 'TANIMOS' } = {}) {
    let w = -gap;
    for (const ch of text) w += LETTERS[ch].w + gap;
    return (w * height) / 6;
}

// ---- pages --------------------------------------------------------------------------------------
export const FONT_CSS = `
  html, body { margin: 0; padding: 0; }
  body { font-family: Roboto, 'Segoe UI', Arial, sans-serif; color: ${C.ink}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  svg { display: block; }
  text { font-family: Roboto, 'Segoe UI', Arial, sans-serif; }
`;
export function html(title, body, css = '') {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${FONT_CSS}${css}</style></head><body>${body}</body></html>`;
}
export function write(rel, text) {
    const p = path.join(ROOT, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
    return p;
}

// ---- helpers for diagrams ----------------------------------------------------------------------------
/** The piece of type t whose corners are exactly these lattice points ([p0,p1,p2,p3] each). */
export function pieceFromVerts(t, verts) {
    const want = verts.map(G.key).sort().join(';');
    for (let ori = 0; ori < 16; ori++) {
        const base = G.makePiece(t, ori, O);
        for (const bv of base.verts) {
            const s = G.makePiece(t, ori, G.sub(verts[0], bv));
            if (s.verts.map(G.key).sort().join(';') === want) return s;
        }
    }
    throw new Error('no ' + t + ' with these corners');
}
/** Lattice point for plain coordinates (x, y) plus a*(r,r) + b*(-r,r), r = sqrt(2)/2. */
export const pt = (x, y, a = 0, b = 0) => [x, a, y, b];

/** A medium triangle cut into the two small triangles that cover it (used to show an "outline"). */
export function splitMedium(m) {
    const long = m.edges.find((e) => e.length === 3);
    const apex = m.verts.find((v) => G.key(v) !== G.key(long[0]) && G.key(v) !== G.key(long[2]));
    return [pieceFromVerts('S', [apex, long[0], long[1]]), pieceFromVerts('S', [apex, long[1], long[2]])];
}

/** <svg> of shapes in a box of w x h mm, fitted. extra: SVG drawn in the same unit space after the shapes. */
export function figure(shapes, w, h, { opts = {}, pad = 0.25, extra = '', scale = null, mirror = false } = {}) {
    const [a, b, c, d] = bboxOf(shapes);
    const k = scale || Math.min(w / (c - a + 2 * pad), h / (d - b + 2 * pad));
    const tr = `translate(${f(w / 2)} ${f(h / 2)}) scale(${mirror ? -k : k} ${k}) translate(${f(-(a + c) / 2)} ${f(-(b + d) / 2)})`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}mm" height="${h}mm"><g transform="${tr}">${shapes.map((s) => shapeSvg(s, typeof opts === 'function' ? opts(s) : opts)).join('')}${extra}</g></svg>`;
}
