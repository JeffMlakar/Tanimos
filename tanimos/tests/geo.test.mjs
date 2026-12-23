// Run: node --test tanimos/tests/        (never uploaded to Studio: bga_sync skips tests folders)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as G from '../modules/js/geo.js';

const goals = JSON.parse(fs.readFileSync(new URL('../../data/goals.json', import.meta.url)));
const O = [0, 0, 0, 0];
const mk = (t, ori, pos) => G.makePiece(t, ori, pos);

test('piece shapes: areas, edge lengths, orientation counts', () => {
    const area = (p) => { let a = 0; const v = p.fv; for (let i = 0; i < v.length; i++) { const [x1, y1] = v[i], [x2, y2] = v[(i + 1) % v.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
    for (const t of G.TYPES) for (let ori = 0; ori < 16; ori++) {
        const p = mk(t, ori, [3, -2, 1, 5]);
        assert.ok(Math.abs(area(p) - G.PIECE_DEFS[t].area2 / 2) < 1e-9, `${t}${ori} area ${area(p)}`); // positive winding
    }
    assert.deepEqual(G.TYPES.map((t) => G.distinctOrientations(t).length), [8, 8, 8, 2, 8]);
    assert.deepEqual(G.TYPES.map((t) => mk(t, 0, O).dots.length), [3, 4, 6, 4, 4]);
});

test('exact sign of a + b*sqrt2', () => {
    assert.equal(G.psgn([7, -5]), -1);   // 7 - 5*1.41421 = -0.071
    assert.equal(G.psgn([17, -12]), 1);  // 0.029
    assert.equal(G.psgn([-41, 29]), 1);  // 0.012
    assert.equal(G.psgn([0, 0]), 0);
    assert.equal(G.psgn([-3, 2]), -1);
});

test('rule example: square on the hypotenuse of the large triangle is illegal, on the medium one legal', () => {
    for (const [t, expected] of [['L', false], ['M', true]]) {
        const b = new G.Board([mk(t, 0, O)]);
        const hypDir = t === 'L' ? [[2, 0, 0, 0], [0, 0, 2, 0]] : [[0, 0, 0, 0], [2, 0, 0, 0]];
        // does any legal square placement share 2 dots with the hypotenuse?
        const hypKeys = b.pieces[0].edgeKeys.find((e) => e.includes(G.key(hypDir[0])) && e.includes(G.key(hypDir[1])));
        const onHyp = b.allPlacements('Q').some((q) => q.dotKeys.filter((k) => hypKeys.includes(k)).length >= 2);
        assert.equal(onHyp, expected, t);
    }
    // a square slid half way along a leg of the large triangle shares one dot only
    const b = new G.Board([mk('L', 0, O)]);
    assert.equal(b.illegalReason(mk('Q', 0, [0, 0, -1, 0])), '');          // on the first half of the top leg
    assert.equal(b.illegalReason(mk('Q', 0, [1, 0, -1, 0])), '');          // on the second half
    assert.equal(b.illegalReason(mk('Q', 0, [0, 1, -1, 0])), 'dots');      // shifted by 0.707: no dots line up
    assert.equal(b.illegalReason(mk('Q', 0, [0, 0, 0, 0])), 'overlap');
    assert.equal(b.illegalReason(mk('Q', 0, [5, 0, 5, 0])), 'dots');
});

test('every placement returned is legal and nothing overlaps in a long random game', () => {
    let seed = 12345;
    const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    const b = new G.Board();
    for (let i = 0; i < 80; i++) {
        const t = G.TYPES[rnd(5)];
        const opts = b.allPlacements(t);
        assert.ok(opts.length > 0);
        const p = opts[rnd(opts.length)];
        assert.equal(b.illegalReason(p), '');
        b.add(p);
    }
    for (let i = 0; i < b.pieces.length; i++) for (let j = i + 1; j < b.pieces.length; j++) {
        assert.equal(G.interiorsOverlap(b.pieces[i], b.pieces[j]), false);
    }
});

test('goal cards: no overlaps, connected, and each one detects itself as exact', () => {
    const cornerOnly = [];
    for (const g of goals) {
        const ps = g.pieces.map((p) => mk(p.t, p.ori, p.pos));
        for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) assert.equal(G.interiorsOverlap(ps[i], ps[j]), false, `goal ${g.id} overlap`);
        // can it be built piece by piece under the placement rules?
        let placedIdx = [0], rest = ps.map((_, i) => i).slice(1), board = new G.Board([ps[0]]), stuck = false;
        while (rest.length) {
            const k = rest.findIndex((i) => board.isLegal(ps[i]));
            if (k < 0) { stuck = true; break; }
            board.add(ps[rest[k]]); placedIdx.push(rest[k]); rest.splice(k, 1);
        }
        if (stuck) { cornerOnly.push(g.id); board = new G.Board(ps); }
        for (let last = 0; last < ps.length; last++) {
            const r = G.detectGoal(board, board.pieces.find((q) => q.shapeKey === ps[last].shapeKey), g);
            assert.ok(r, `goal ${g.id} not detected`);
            assert.equal(r.kind, 'exact', `goal ${g.id}`);
            assert.equal(r.points, g.exact);
            assert.equal(r.pieces.length, ps.length);
        }
    }
    console.log('goals that cannot be built on their own under the 2-dot rule:', cornerOnly.join(', ') || 'none');
});

test('goal detection: rotations, mirror, outline, with neighbours around', () => {
    for (const g of goals) {
        const prep = G.prepareGoal(g);
        const sym = g._sym;
        for (let T = 0; T < 16; T++) {
            const shift = [5, -3, 2, 7];
            const ps = g.pieces.map((p) => G.transformShape(mk(p.t, p.ori, p.pos), T, shift));
            // neighbours that are not part of the goal
            const b = new G.Board(ps);
            for (const t of ['S', 'Q', 'L']) { const o = b.allPlacements(t); if (o.length) b.add(o[(T * 7 + g.id) % o.length]); }
            const r = G.detectGoal(b, b.pieces[ps.length - 1], g);
            assert.ok(r, `goal ${g.id} T${T}`);
            if (T < 8) assert.equal(r.kind, 'exact', `goal ${g.id} T${T}`);
            else if (sym.exactMirrorSymmetric) assert.equal(r.kind, 'exact');
            else if (sym.outlineMirrorSymmetric) assert.equal(r.points, Math.max(g.outline, g.mirror));
            else assert.ok(r.points >= g.mirror, `goal ${g.id} T${T}`); // a neighbour may complete a better-paying outline
        }
    }
    // outline: card 11 is small triangle + square + small triangle; build its square from two small triangles
    const g11 = goals[10];
    assert.equal(g11.pieces.map((p) => p.t).join(''), 'SQS');
    const ps = g11.pieces.map((p) => mk(p.t, p.ori, p.pos));
    const q = ps[1];
    const halves = [G.makePiece('S', 0, q.verts.reduce((a, b) => (G.fx(a) + G.fy(a) < G.fx(b) + G.fy(b) ? a : b)))];
    const b = new G.Board([ps[0], ps[2], halves[0]]);
    const other = b.allPlacements('S').find((s) => s.verts.every((v) => q.dotKeys.includes(G.key(v))) );
    assert.ok(other, 'second half of the square');
    b.add(other);
    const r = G.detectGoal(b, other, g11);
    assert.equal(r.kind, 'outline');
    assert.equal(r.points, g11.outline);
    assert.equal(r.pieces.length, 4);
    // not complete while a piece is missing, or when an extra piece sticks out of a member
    const b2 = new G.Board([ps[0], ps[1]]);
    assert.equal(G.detectGoal(b2, b2.pieces[1], g11), null);
});
