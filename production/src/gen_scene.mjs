/**
 * Data for the Blender scenes: a real (bot-played, therefore legal) table position, the tangram
 * square, one piece of each type, and PNG textures of every card.
 *   node production/src/gen_scene.mjs [--cards]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, G, GOALS, dotPositions, tangramSquare, html, write } from './lib.mjs';
import { playGame } from '../../tools/sim.mjs';
import * as K from './cards.mjs';
import { png } from './shot.mjs';

const piece = (s) => ({ t: s.t, verts: s.fv.map(([x, y]) => [x, y]), dots: dotPositions(s), c: [s.cx, s.cy] });

// a short 2-player game that ends on an exact figure, with a compact picture
let best = null;
for (let seed = 1; seed <= 400 && !best; seed++) {
    const g = playGame({ nPlayers: 2, mode: 'pick2', target: 10, seed });
    const last = g.goalLog[g.goalLog.length - 1];
    if (g.pieces < 13 || g.pieces > 16 || !last || last.kind !== 'exact') continue;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const s of g.board.pieces) { a = Math.min(a, s.bbox[0]); b = Math.min(b, s.bbox[1]); c = Math.max(c, s.bbox[2]); d = Math.max(d, s.bbox[3]); }
    if (c - a > 7.5 || d - b > 7.5) continue;
    best = { seed, g };
}
if (!best) throw new Error('no suitable game found');
const { g, seed } = best;
const scene = {
    seed,
    board: g.board.pieces.map(piece),
    caches: g.caches, offer: g.offer, hands: g.hands, completed: g.completed, scores: g.scores,
    tangram: tangramSquare().map(piece),
    types: Object.fromEntries(G.TYPES.map((t) => [t, piece(G.makePiece(t, 0, [0, 0, 0, 0]))])),
    cardSize: [K.CW, K.CH],
};
write('build/scene.json', JSON.stringify(scene));
console.log(`seed ${seed}: ${g.pieces} pieces, scores ${g.scores}, hands ${JSON.stringify(g.hands)}, completed ${JSON.stringify(g.completed)}`);

if (process.argv.includes('--cards')) {
    const PX = 12, w = Math.round(K.CW * PX), h = Math.round(K.CH * PX);
    const one = (name, inner) => {
        const p = write(`build/cards/${name}.html`, html(name, K.cardSvg(inner, PX), 'body{background:transparent}'));
        png(p, path.join(ROOT, 'build', 'cards', name + '.png'), w, h, 1);
    };
    for (const goal of GOALS) one('card_' + String(goal.id).padStart(2, '0'), K.cardFront(goal));
    one('card_back', K.cardBack());
    console.log('card textures written');
}
