// The JS bot plays whole games against itself: every move legal, every game ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../modules/js/geo.js';
import * as Bot from '../modules/js/bot.js';

const goals = JSON.parse(readFileSync(new URL('../../data/goals.json', import.meta.url)));
function rng(seed) { let s = seed >>> 0; return (n) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor((s / 4294967296) * n); }; }

test('bot self-play reaches the target with legal moves only', () => {
    for (let seed = 1; seed <= 3; seed++) {
        const rnd = rng(seed), board = new G.Board();
        const deck = goals.slice();
        for (let i = deck.length - 1; i > 0; i--) { const j = rnd(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
        const players = [0, 1].map(() => ({ goals: deck.splice(0, 3), cache: [], score: 0 }));
        let offer = [{ slot: 1, t: 'L' }, { slot: 2, t: 'Q' }, { slot: 3, t: 'P' }];
        const draft = (p) => {
            const d = Bot.chooseDraft(board, p.cache, p.goals, offer, rnd);
            const o = offer.find((x) => x.slot === d.slot);
            assert.ok(o && G.TYPES.includes(d.replacement));
            p.cache.push(o.t); o.t = d.replacement;
        };
        for (let r = 0; r < 3; r++) for (const p of players) draft(p);
        let turns = 0, winner = null;
        while (!winner && turns < 400) {
            const p = players[turns++ % 2];
            const m = Bot.chooseMove(board, p.cache, p.goals, rnd);
            if (!m) { p.cache.pop(); draft(p); continue; }
            const shape = G.makePiece(m.t, m.ori, m.pos, turns);
            assert.equal(board.illegalReason(shape), '', 'bot move must be legal');
            assert.ok(p.cache.includes(m.t));
            p.cache.splice(p.cache.indexOf(m.t), 1);
            board.add(shape);
            for (const g of p.goals.slice()) {
                const res = G.detectGoal(board, shape, g);
                if (res) { p.score += res.points; p.goals.splice(p.goals.indexOf(g), 1); if (deck.length) p.goals.push(deck.shift()); }
            }
            if (p.score >= 15) winner = p; else draft(p);
        }
        assert.ok(winner, `seed ${seed}: game should end (turns ${turns})`);
    }
});
