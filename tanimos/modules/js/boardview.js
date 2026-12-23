/**
 * The table: an SVG that can be panned (drag), zoomed (wheel, pinch, buttons) and turned in
 * steps of 45 degrees. It only draws and reports clicks; the rules live in geo.js and on the server.
 *
 * World coordinates are the game's units (y down). The view is { cx, cy, scale, rot }:
 * the world point at the centre of the SVG, pixels per unit, and the rotation step.
 */
import { svgEl, shapeGroup } from './render.js';

const MIN_SCALE = 9, MAX_SCALE = 110;

export class BoardView {
    /**
     * @param {HTMLElement} container
     * @param {{ onClick?: (w: {x: number, y: number}) => void, onHover?: (w: {x: number, y: number}) => void, wheelZooms?: () => boolean, onViewChange?: () => void }} handlers
     */
    constructor(container, handlers = {}) {
        this.handlers = handlers;
        this.view = { cx: 0, cy: 0, scale: 46, rot: 0 };
        this.pieces = new Map();   // id -> { shape, el }
        this.userMoved = false;
        this.svg = svgEl('svg', { class: 'tnm-board-svg' }, container);
        this.root = svgEl('g', { class: 'tnm-view' }, this.svg);
        this.layerPieces = svgEl('g', { class: 'tnm-layer-pieces' }, this.root);
        this.layerGhost = svgEl('g', { class: 'tnm-layer-ghost' }, this.root);
        this.layerFx = svgEl('g', { class: 'tnm-layer-fx' }, this.root);
        this._bindPointer();
        if (typeof ResizeObserver !== 'undefined') {
            this._ro = new ResizeObserver(() => this._apply());
            this._ro.observe(this.svg);
        }
        this._apply();
    }

    // ---- view -----------------------------------------------------------------------------
    size() {
        return [this.svg.clientWidth || 600, this.svg.clientHeight || 400];
    }
    _apply() {
        const [w, h] = this.size(), v = this.view;
        this.root.setAttribute('transform', `translate(${w / 2} ${h / 2}) scale(${v.scale}) rotate(${45 * v.rot}) translate(${-v.cx} ${-v.cy})`);
        // keep score labels upright and at a constant size
        for (const t of this.layerFx.querySelectorAll('.tnm-fx-label')) this._placeLabel(t);
        if (this.handlers.onViewChange) this.handlers.onViewChange();
    }
    /** Bounding box, in pixels of the SVG, of world points [[x, y], ...]. */
    screenBox(pts) {
        const [w, h] = this.size(), v = this.view;
        const a = (45 * v.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of pts) {
            const dx = x - v.cx, dy = y - v.cy;
            const sx = w / 2 + v.scale * (dx * c - dy * s), sy = h / 2 + v.scale * (dx * s + dy * c);
            if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
        }
        return { x0, y0, x1, y1, w, h };
    }
    /** World point under a mouse/touch event, whatever zoom the page applies. */
    worldFromEvent(e) {
        const m = this.root.getScreenCTM();
        if (!m) return { x: 0, y: 0 };
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
        return { x: p.x, y: p.y };
    }
    zoomBy(factor, e = null) {
        const before = e ? this.worldFromEvent(e) : null;
        this.view.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, this.view.scale * factor));
        this._apply();
        if (before) {
            const after = this.worldFromEvent(e);
            this.view.cx += before.x - after.x;
            this.view.cy += before.y - after.y;
            this._apply();
        }
        this.userMoved = true;
    }
    rotateBy(steps) {
        this.view.rot = (((this.view.rot + steps) % 8) + 8) % 8;
        this._apply();
    }
    /** Screen-aligned bounding box of world shapes for the current rotation. */
    _extent(shapes) {
        const a = (45 * this.view.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const sh of shapes) for (const [x, y] of sh.fv) {
            const u = x * c - y * s, v = x * s + y * c;
            if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
        }
        return { x0, y0, x1, y1, c, s };
    }
    /** Show everything (plus optional extra shapes), with room around to place new shapes. */
    fit(extra = []) {
        const shapes = [...this.pieces.values()].map((p) => p.shape).concat(extra);
        const [w, h] = this.size();
        if (!shapes.length) {
            this.view.cx = 0.7; this.view.cy = 0.7; this.view.scale = 46;
        } else {
            const { x0, y0, x1, y1, c, s } = this._extent(shapes);
            const margin = 2.6;
            this.view.scale = Math.max(MIN_SCALE, Math.min(58, w / (x1 - x0 + 2 * margin), h / (y1 - y0 + 2 * margin)));
            const u = (x0 + x1) / 2, v = (y0 + y1) / 2;   // centre in rotated coordinates -> back to world
            this.view.cx = u * c + v * s; this.view.cy = -u * s + v * c;
        }
        this.userMoved = false;
        this._apply();
    }
    /** Is the shape fully visible with some room around it? */
    isComfortablyVisible(shape, marginPx = 50) {
        const [w, h] = this.size(), v = this.view;
        const a = (45 * v.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
        for (const [x, y] of shape.fv) {
            const dx = x - v.cx, dy = y - v.cy;
            const sx = w / 2 + v.scale * (dx * c - dy * s), sy = h / 2 + v.scale * (dx * s + dy * c);
            if (sx < marginPx || sy < marginPx || sx > w - marginPx || sy > h - marginPx) return false;
        }
        return true;
    }
    /** After something was added: refit unless it is already comfortably in view. */
    ensureVisible(shape) {
        if (!this.isComfortablyVisible(shape)) this.fit();
    }

    // ---- pieces ---------------------------------------------------------------------------
    clear() {
        this.pieces.clear();
        this.layerPieces.replaceChildren();
    }
    addPiece(shape, { animate = false } = {}) {
        const el = shapeGroup(shape, 'tnm-piece');
        el.dataset.id = shape.id;
        this.layerPieces.appendChild(el);
        this.pieces.set(shape.id, { shape, el });
        if (animate) {
            el.classList.add('tnm-piece-new');
            setTimeout(() => el.classList.remove('tnm-piece-new'), 900);
        }
        return el;
    }
    markLast(id) {
        for (const p of this.pieces.values()) p.el.classList.toggle('tnm-piece-last', p.shape.id === id);
        const last = this.pieces.get(id);
        if (last) this.layerPieces.appendChild(last.el);   // draw its outline on top
    }
    /** Flash the pieces that formed a goal and float the points above them. */
    celebrate(ids, text, ms = 2200) {
        let x = 0, y = 0, n = 0;
        for (const id of ids) {
            const p = this.pieces.get(id);
            if (!p) continue;
            p.el.classList.add('tnm-piece-goal');
            setTimeout(() => p.el.classList.remove('tnm-piece-goal'), ms);
            x += p.shape.cx; y += p.shape.cy; n++;
        }
        if (!n) return;
        const label = svgEl('text', { class: 'tnm-fx-label', 'text-anchor': 'middle' }, this.layerFx);
        label.textContent = text;
        label.dataset.x = x / n; label.dataset.y = y / n;
        this._placeLabel(label);
        setTimeout(() => label.remove(), ms);
    }
    _placeLabel(t) {
        const v = this.view;
        t.setAttribute('transform', `translate(${t.dataset.x} ${t.dataset.y}) rotate(${-45 * v.rot}) scale(${1 / v.scale})`);
    }

    // ---- ghost: the shape being placed ---------------------------------------------------
    /** mode: 'free' (follows the pointer, not placeable there), 'snap' (legal spot), 'locked' (chosen spot). */
    setGhost(shape, mode = 'snap', offset = null) {
        this.layerGhost.replaceChildren();
        if (!shape) return;
        const g = shapeGroup(shape, `tnm-ghost tnm-ghost-${mode}`);
        if (offset) g.setAttribute('transform', `translate(${offset.x} ${offset.y})`);
        this.layerGhost.appendChild(g);
    }

    // ---- pointer --------------------------------------------------------------------------
    _bindPointer() {
        const svg = this.svg, ptrs = new Map();
        let drag = null, pinch = null;
        svg.addEventListener('pointerdown', (e) => {
            if (e.button !== undefined && e.button > 1) return;
            ptrs.set(e.pointerId, e);
            if (ptrs.size === 1) {
                const world = this.worldFromEvent(e);
                // a press on the shape being placed moves that shape instead of the table
                drag = { id: e.pointerId, x: e.clientX, y: e.clientY, world, moved: false, ghost: !!(this.handlers.hitGhost && this.handlers.hitGhost(world)) };
            } else if (ptrs.size === 2) {
                const [a, b] = [...ptrs.values()];
                pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
                if (drag) drag.moved = true;   // a pinch is never a click
            }
        });
        svg.addEventListener('pointermove', (e) => {
            if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, e);
            if (pinch && ptrs.size === 2) {
                const [a, b] = [...ptrs.values()];
                const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
                if (pinch.d > 0 && d > 0) {
                    this.zoomBy(d / pinch.d, { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 });
                    pinch.d = d;
                }
                return;
            }
            if (drag && drag.id === e.pointerId) {
                if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
                    drag.moved = true;
                    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
                    if (!drag.ghost) svg.classList.add('tnm-panning');
                }
                if (drag.moved && drag.ghost) {
                    this.handlers.onGhostDrag(this.worldFromEvent(e), drag.world);
                    return;
                }
                if (drag.moved) {
                    const now = this.worldFromEvent(e);
                    this.view.cx -= now.x - drag.world.x;
                    this.view.cy -= now.y - drag.world.y;
                    this.userMoved = true;
                    this._apply();
                    return;
                }
            }
            if (!drag && e.pointerType !== 'touch' && this.handlers.onHover) this.handlers.onHover(this.worldFromEvent(e));
        });
        const end = (e) => {
            ptrs.delete(e.pointerId);
            if (ptrs.size < 2) pinch = null;
            if (drag && drag.id === e.pointerId) {
                const wasClick = !drag.moved && e.type === 'pointerup', d = drag;
                drag = null;
                svg.classList.remove('tnm-panning');
                if (d.ghost && d.moved) this.handlers.onGhostDrop(this.worldFromEvent(e), d.world);
                else if (wasClick && d.ghost) this.handlers.onGhostClick(this.worldFromEvent(e));
                else if (wasClick && this.handlers.onClick) this.handlers.onClick(this.worldFromEvent(e));
            }
        };
        svg.addEventListener('pointerup', end);
        svg.addEventListener('pointercancel', end);
        svg.addEventListener('wheel', (e) => {
            const zooms = e.ctrlKey || !this.handlers.wheelZooms || this.handlers.wheelZooms();
            if (!zooms) return;
            e.preventDefault();
            this.zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016)), e);
        }, { passive: false });
    }
}
