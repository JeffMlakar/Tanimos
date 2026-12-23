// Writes tests/vectors.json: results computed by the JS engine, replayed by the PHP engine in
// tests/geo_test.php so that the two implementations are proven to agree.
//   node tanimos/tests/gen_vectors.mjs && php tanimos/tests/geo_test.php
import fs from 'node:fs';
import * as G from '../modules/js/geo.js';
const goals = JSON.parse(fs.readFileSync(new URL('../../data/goals.json', import.meta.url)));
let seed = 987654321;
const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const out = { games: [], goals: [] };
for (let gi = 0; gi < 4; gi++) {
    const b = new G.Board(), steps = [];
    for (let i = 0; i < 45; i++) {
        const t = G.TYPES[rnd(5)];
        const opts = b.allPlacements(t);
        if (!opts.length) continue;
        const p = opts[rnd(opts.length)];
        b.add(p);
        // probes: random shifted variants of the placed piece, with the reason they are (il)legal
        const probes = [];
        for (let k = 0; k < 6; k++) {
            const q = b.pieces[rnd(b.pieces.length)];
            const pos = G.add(q.pos, [rnd(3) - 1, rnd(3) - 1, rnd(3) - 1, rnd(3) - 1]);
            const tt = G.TYPES[rnd(5)], ori = rnd(16);
            probes.push({ t: tt, ori, pos, reason: b.illegalReason(G.makePiece(tt, ori, pos)) });
        }
        steps.push({ t: p.t, ori: p.ori, pos: p.pos, counts: i % 5 === 4 ? G.TYPES.map((x) => b.allPlacements(x).length) : null, probes });
    }
    out.games.push(steps);
}
for (const g of goals) {
    for (let T = 0; T < 16; T++) {
        const shift = [rnd(9) - 4, rnd(9) - 4, rnd(9) - 4, rnd(9) - 4];
        const shapes = g.pieces.map((p) => G.transformShape(G.makePiece(p.t, p.ori, p.pos), T, shift));
        // rebuild as real placements (t, ori, pos) so PHP can make them the same way
        const ps = shapes.map((s) => {
            for (const ori of G.distinctOrientations(s.t)) for (const v of s.verts) {
                const base = G.makePiece(s.t, ori, [0, 0, 0, 0]);
                const p = G.makePiece(s.t, ori, G.sub(v, base.verts[0]));
                if (p.shapeKey === s.shapeKey) return p;
            }
            throw new Error('no placement');
        });
        const b = new G.Board(ps);
        const extra = [];
        for (let k = 0; k < 4; k++) { const t = G.TYPES[rnd(5)]; const o = b.allPlacements(t); if (o.length) { const p = o[rnd(o.length)]; b.add(p); extra.push(p); } }
        const idx = rnd(ps.length);
        const r = G.detectGoal(b, b.pieces[idx], g);
        // a neighbour that is not part of the goal: usually nothing, sometimes a different completion
        const r2 = extra.length ? G.detectGoal(b, extra[extra.length - 1], g) : null;
        out.goals.push({
            goal: g.id, pieces: b.pieces.map((p) => [p.t, p.ori, p.pos]), placed: idx,
            expect: r && { kind: r.kind, points: r.points, n: r.pieces.length },
            placed2: b.pieces.length - 1, expect2: r2 && { kind: r2.kind, points: r2.points, n: r2.pieces.length },
        });
    }
}
fs.writeFileSync(new URL('./vectors.json', import.meta.url), JSON.stringify(out));
console.log('games', out.games.length, 'goal cases', out.goals.length, 'second-detections', out.goals.filter((x) => x.expect2).length);
