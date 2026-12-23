/**
 * A simple goal-seeking player. JavaScript twin of modules/php/Geo/Bot.php (the zombie player),
 * plus drafting. Used by the simulator (tools/sim) and for driving test tables from the console.
 *
 * A "plan" is one goal card laid on the table in a definite position (goal, orientation,
 * translation), anchored on a shape that is already there. A plan is alive while the places of
 * its missing shapes are free.
 */
import * as G from './geo.js';

const ORIGIN = [0, 0, 0, 0];
const cmp = (a, b) => { for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

/** [normKey, minVertex]: the shape up to translation, and the vertex used to align it. */
function norm(shape) {
    let m = shape.verts[0];
    for (const v of shape.verts) if (cmp(v, m) < 0) m = v;
    return [shape.t + ':' + shape.verts.map((v) => G.key(G.sub(v, m))).sort().join(';'), m];
}

/** Every live plan: { goal, T, points, present, total, missing: [shape] }. */
export function plans(board, goals) {
    const onBoard = new Set(), byNorm = new Map();
    for (const q of board.pieces) {
        onBoard.add(q.shapeKey);
        const [nk, m] = norm(q);
        if (!byNorm.has(nk)) byNorm.set(nk, []);
        byNorm.get(nk).push(m);
    }
    const out = [], seen = new Set();
    for (const goal of goals) {
        for (const e of G.prepareGoal(goal)) {
            const points = e.mirror ? goal.mirror : goal.exact;
            for (const s of e.shapes) {
                const [nk, sm] = norm(s);
                for (const qm of byNorm.get(nk) || []) {
                    const t = G.sub(qm, sm);
                    const ck = goal.id + '|' + e.T + '|' + G.key(t);
                    if (seen.has(ck)) continue;
                    seen.add(ck);
                    let present = 0, alive = true;
                    const missing = [];
                    for (const s2 of e.shapes) {
                        const p = G.translateShape(s2, t);
                        if (onBoard.has(p.shapeKey)) present++;
                        else if (board.overlapsAny(p)) { alive = false; break; }
                        else missing.push(p);
                    }
                    if (alive && missing.length) out.push({ goal: goal.id, T: e.T, points, present, total: e.shapes.length, missing });
                }
            }
        }
    }
    return out;
}

/** A placement { t, ori, pos } that produces exactly this shape. */
export function placementOf(shape) {
    for (const ori of G.distinctOrientations(shape.t)) {
        const base = G.makePiece(shape.t, ori, ORIGIN);
        for (const v of shape.verts) {
            const pos = G.sub(v, base.verts[0]);
            if (G.makePiece(shape.t, ori, pos).shapeKey === shape.shapeKey) return { t: shape.t, ori, pos };
        }
    }
    return null;
}

function wantedTypes(goals) {
    const w = {};
    for (const g of goals) for (const p of g.pieces) w[p.t] = (w[p.t] || 0) + 1;
    return w;
}

function shuffled(a, rnd) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}

/**
 * @param {G.Board} board
 * @param {string[]} cacheTypes shapes the player may play
 * @param {object[]} goals the player's goal cards
 * @param {(n: number) => number} rnd integer in 0..n-1
 * @returns {{t: string, ori: number, pos: number[]} | null} null when nothing can be placed
 */
export function chooseMove(board, cacheTypes, goals, rnd) {
    cacheTypes = [...new Set(cacheTypes)];
    if (!cacheTypes.length) return null;
    const wanted = wantedTypes(goals);
    const useful = cacheTypes.filter((t) => wanted[t]);
    if (board.isEmpty()) {
        const pool = useful.length ? useful : cacheTypes;
        return { t: pool[rnd(pool.length)], ori: 0, pos: ORIGIN.slice() };
    }
    let best = null, bestValue = -1;
    for (const plan of plans(board, goals)) {
        const left = plan.missing.length;
        const value = left === 1 ? 1000 + 10 * plan.points : (100 * (plan.present + 1)) / plan.total + plan.points;
        if (value < bestValue) continue;
        for (const m of plan.missing) {
            if (!cacheTypes.includes(m.t) || !board.touchesWithTwoDots(m)) continue;
            if (value > bestValue || rnd(2) === 0) {
                const pl = placementOf(m);
                if (pl) { best = pl; bestValue = value; }
            }
        }
    }
    if (best) return best;
    for (const pool of [useful, cacheTypes]) {
        for (const t of shuffled(pool, rnd)) {
            const options = board.allPlacements(t);
            if (options.length) {
                const p = options[rnd(options.length)];
                return { t, ori: p.ori, pos: p.pos };
            }
        }
    }
    return null;
}

/**
 * Shape types the player still needs, most urgent first: the missing shapes of the most
 * advanced plans that the cache cannot already supply, then any type a goal uses.
 */
export function neededTypes(board, cacheTypes, goals) {
    const score = {};
    for (const plan of plans(board, goals)) {
        const have = cacheTypes.slice();
        for (const m of plan.missing) {
            const i = have.indexOf(m.t);
            if (i >= 0) { have.splice(i, 1); continue; }
            const v = (100 * plan.present) / plan.total + plan.points;
            score[m.t] = Math.max(score[m.t] || 0, v);
        }
    }
    const wanted = wantedTypes(goals);
    for (const t in wanted) if (!(t in score) && !cacheTypes.includes(t)) score[t] = wanted[t];
    return Object.keys(score).sort((a, b) => score[b] - score[a]);
}

/**
 * Drafting: which offer slot to take and which type to ask as its replacement.
 * @param {{slot: number, t: string}[]} offer
 * @returns {{slot: number, replacement: string}}
 */
export function chooseDraft(board, cacheTypes, goals, offer, rnd) {
    const need = neededTypes(board, cacheTypes, goals);
    let pick = null;
    for (const t of need) { pick = offer.find((o) => o.t === t); if (pick) break; }
    if (!pick) pick = offer[rnd(offer.length)];
    // Replacement: something I need next that is not already on offer, so it may still be there
    // on my next turn (opponents can take it, of course).
    const after = neededTypes(board, cacheTypes.concat([pick.t]), goals);
    const rest = offer.filter((o) => o !== pick).map((o) => o.t);
    const replacement = after.find((t) => !rest.includes(t)) || after[0] || G.TYPES[rnd(G.TYPES.length)];
    return { slot: pick.slot, replacement };
}
