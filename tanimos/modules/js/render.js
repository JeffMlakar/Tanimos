/**
 * Tanimos drawing helpers: everything on screen is SVG generated from the exact geometry, so
 * there is one source of truth for shapes, and the black-and-white / colour styles are pure CSS.
 */
import * as G from './geo.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
export const DOT_INSET = 0.105;   // distance of a dot from the edges it sits against (units)
export const DOT_RADIUS = 0.05;

export function svgEl(tag, attrs = {}, parent = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
}

const f = (n) => (Math.round(n * 1000) / 1000).toString();
export const pointsAttr = (shape) => shape.fv.map(([x, y]) => f(x) + ',' + f(y)).join(' ');

/** Where the dots of a shape are drawn: just inside the outline, as on the printed pieces. */
export function dotPositions(shape, inset = DOT_INSET) {
    const n = shape.verts.length, out = [];
    const norm = (i) => {   // inward unit normal of edge i (positive winding, y down)
        const [ax, ay] = shape.fv[i], [bx, by] = shape.fv[(i + 1) % n];
        const l = Math.hypot(bx - ax, by - ay);
        return [-(by - ay) / l, (bx - ax) / l];
    };
    shape.edges.forEach((e, i) => {
        const n2 = norm(i), n1 = norm((i + n - 1) % n);
        // corner at the start of edge i
        const [vx, vy] = shape.fv[i], k = inset / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
        out.push([vx + (n1[0] + n2[0]) * k, vy + (n1[1] + n2[1]) * k]);
        // dots strictly inside the edge
        for (let j = 1; j + 1 < e.length; j++) out.push([G.fx(e[j]) + n2[0] * inset, G.fy(e[j]) + n2[1] * inset]);
    });
    return out;
}

/** <g class="tnm-shape tnm-t-X"> with the polygon and its dots, in world units. */
export function shapeGroup(shape, extraClass = '') {
    const g = svgEl('g', { class: `tnm-shape tnm-t-${shape.t} ${extraClass}`.trim() });
    svgEl('polygon', { points: pointsAttr(shape) }, g);
    for (const [x, y] of dotPositions(shape)) svgEl('circle', { class: 'tnm-dot', cx: f(x), cy: f(y), r: DOT_RADIUS }, g);
    return g;
}

function bboxOf(shapes) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const s of shapes) { a = Math.min(a, s.bbox[0]); b = Math.min(b, s.bbox[1]); c = Math.max(c, s.bbox[2]); d = Math.max(d, s.bbox[3]); }
    return [a, b, c, d];
}

/** A standalone <svg> showing shapes, fitted with a margin. unitsMin keeps small shapes small. */
export function shapesSvg(shapes, { cls = '', margin = 0.12, unitsMin = 0 } = {}) {
    const [a, b, c, d] = bboxOf(shapes);
    let w = c - a, h = d - b;
    const side = Math.max(w, h, unitsMin);
    const x0 = a - (side - w) / 2 - margin, y0 = b - (side - h) / 2 - margin, s = side + 2 * margin;
    const svg = svgEl('svg', { class: cls, viewBox: `${f(x0)} ${f(y0)} ${f(s)} ${f(s)}`, preserveAspectRatio: 'xMidYMid meet' });
    for (const sh of shapes) svg.appendChild(shapeGroup(sh));
    return svg;
}

/** Icon of one piece type, all types at the same scale (the large triangle fills the icon). */
export function pieceIcon(t, ori = 0) {
    return shapesSvg([G.makePiece(t, ori, [0, 0, 0, 0])], { cls: 'tnm-icon', unitsMin: 2.05, margin: 0.1 });
}

/** A goal definition in the client format: { id, outline, exact, mirror, pieces: [{t, ori, pos}] }. */
export function goalFromServer(id, def) {
    return { id: Number(id), outline: def.outline, exact: def.exact, mirror: def.mirror, pieces: def.pieces.map(([t, ori, pos]) => ({ t, ori, pos })) };
}

/** The figure of a goal, turned by rot steps of 45 degrees (how its owner has turned the card). */
export function goalShapes(goal, rot = 0) {
    const shapes = goal.pieces.map((p) => G.makePiece(p.t, p.ori, p.pos));
    return rot ? shapes.map((s) => G.transformShape(s, rot)) : shapes;
}
export function goalShapeSvg(goal, rot = 0) {
    return shapesSvg(goalShapes(goal, rot), { cls: 'tnm-card-shape', margin: 0.15, unitsMin: 3 });
}

/**
 * A goal card, laid out like the printed ones: the shape top left, the outline score top right,
 * the mirror score bottom left, the exact score circled bottom right.
 */
export function goalCard(goal, labels, { small = false, rot = 0 } = {}) {
    const el = document.createElement('div');
    el.className = 'tnm-card' + (small ? ' tnm-card-small' : '');
    el.dataset.goal = goal.id;
    el.appendChild(goalShapeSvg(goal, rot));
    if (!small) {
        el.insertAdjacentHTML('beforeend', `
            <div class="tnm-card-num tnm-card-outline"><b>${goal.outline}</b><span>${labels.outline}</span></div>
            <div class="tnm-card-num tnm-card-mirror"><span>${labels.mirror}</span><b>${goal.mirror}</b></div>
            <div class="tnm-card-num tnm-card-exact"><span>${labels.exact}</span><b>${goal.exact}</b></div>`);
    }
    return el;
}

/** Marker shape of a player (by seat): a small coloured piece whose corner points at the score track. */
const MARKERS = ['Q', 'S', 'P', 'M'];
export function markerSvg(playerNo, color, pointing = 'right') {
    const t = MARKERS[(playerNo - 1) % MARKERS.length];
    // orientations chosen so that one corner points right; mirrored for 'left'
    const ori = { Q: 1, S: 3, P: 1, M: 2 }[t];
    let shape = G.makePiece(t, ori, [0, 0, 0, 0]);
    if (pointing === 'left') shape = G.transformShape(shape, 8);
    const svg = shapesSvg([shape], { cls: 'tnm-marker-svg', margin: 0.12 });
    svg.querySelector('polygon').setAttribute('style', `fill:#${color}`);
    return svg;
}

/**
 * The score track (0 at the bottom), as in the reference art: a ladder with a label every 2 points.
 * Returns { el, setScore(playerNo, score) }.
 */
export function scoreTrack(max, target, players) {
    // taller steps when the track is short, so that it fills its box
    const STEP = Math.max(18, Math.min(30, Math.round(400 / (max + 1)))), W = 132, TOP = 14, H = TOP * 2 + STEP * max;
    const y = (v) => TOP + STEP * (max - Math.min(v, max));
    const svg = svgEl('svg', { class: 'tnm-track', viewBox: `0 0 ${W} ${H}`, width: W, height: H });
    const X0 = 46, X1 = 86;
    svgEl('rect', { class: 'tnm-track-body', x: X0, y: y(max) - STEP / 2, width: X1 - X0, height: STEP * (max + 1) }, svg);
    svgEl('rect', { class: 'tnm-track-goal', x: X0, y: y(target) - STEP / 2, width: X1 - X0, height: STEP }, svg);
    for (let v = 0; v <= max; v++) {
        if (v % 2 === 0) {
            svgEl('text', { class: 'tnm-track-label', x: (X0 + X1) / 2, y: y(v) + 5, 'text-anchor': 'middle' }, svg).textContent = v;
            svgEl('line', { class: 'tnm-track-tick', x1: X0, x2: X0 + 9, y1: y(v), y2: y(v) }, svg);
            svgEl('line', { class: 'tnm-track-tick', x1: X1 - 9, x2: X1, y1: y(v), y2: y(v) }, svg);
        }
        svgEl('line', { class: 'tnm-track-rung', x1: X0, x2: X1, y1: y(v) - STEP / 2, y2: y(v) - STEP / 2 }, svg);
    }
    const markers = {};
    players.forEach((p, i) => {
        const left = i % 2 === 0, lane = Math.floor(i / 2);
        const g = svgEl('g', { class: 'tnm-track-marker' }, svg);
        const m = markerSvg(p.no, p.color, left ? 'right' : 'left');
        const size = 24;
        m.setAttribute('width', size); m.setAttribute('height', size);
        m.setAttribute('x', left ? X0 - size - 1 - lane * 20 : X1 + 1 + lane * 20);
        m.setAttribute('y', -size / 2);
        g.appendChild(m);
        markers[p.no] = g;
    });
    const setScore = (no, score) => { if (markers[no]) markers[no].setAttribute('transform', `translate(0 ${y(score)})`); };
    return { el: svg, setScore };
}
