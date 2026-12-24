// Tanimos playtest simulator: bots (tanimos/modules/js/bot.js) play whole games with the real
// geometry and rules (tanimos/modules/js/geo.js), under several piece-supply mechanics.
//
//   node tools/sim.mjs [games=200] [--players=2,3,4] [--modes=choose,random,...] [--target=15] [--json=out.json]
//
// Supply modes (what happens after a player takes one of the 3 shapes on offer):
//   choose    the player chooses any type to replace it                      (rule book)
//   random    a random type replaces it (weights of a tangram set: S2 M1 L2 Q1 P1)
//   distinct  the player chooses, but not a type that is already on offer    (offer = 3 different types)
//   rival     the NEXT player chooses the replacement
//   blind     take a shape on offer (random refill) OR draw a random shape unseen   (Ticket to Ride style)
//   pick2     two random shapes are drawn; the player chooses which of the two refills the offer
//   bag       a random shape from a finite bag of complete tangram sets refills the offer;
//             placed shapes never return, the bag is refilled with a new set when empty
import { readFileSync, writeFileSync } from 'node:fs';
import * as G from '../tanimos/modules/js/geo.js';
import * as Bot from '../tanimos/modules/js/bot.js';

const GOALS = JSON.parse(readFileSync(new URL('../data/goals.json', import.meta.url)));
const WEIGHTS = { S: 2, M: 1, L: 2, Q: 1, P: 1 };
const SET = ['S', 'S', 'M', 'L', 'L', 'Q', 'P'];

function rng(seed) {
    let s = seed >>> 0;
    return (n) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor((s / 4294967296) * n); };
}
function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function weighted(rnd) { return SET[rnd(SET.length)]; }

export function playGame({ nPlayers = 2, mode = 'choose', target = 15, seed = 1, maxTurns = 600 }) {
    const rnd = rng(seed);
    const board = new G.Board();
    const deck = shuffle(GOALS.slice(), rnd);
    const players = [];
    for (let i = 0; i < nPlayers; i++) players.push({ seat: i, goals: [], held: {}, cache: [], score: 0, done: [], placed: 0, discards: 0, wantHits: 0, topHits: 0, drafts: 0 });
    for (const p of players) for (let k = 0; k < 3; k++) { const g = deck.shift(); p.goals.push(g); p.held[g.id] = 0; }
    const offer = [{ slot: 1, t: 'L' }, { slot: 2, t: 'Q' }, { slot: 3, t: 'P' }];
    let bag = [];
    const fromBag = () => { if (!bag.length) bag = shuffle(SET.concat(SET), rnd); return bag.pop(); };
    const goalLog = [];   // { id, kind, points, held, seat }

    const draft = (p, counted) => {
        const need = Bot.neededTypes(board, p.cache, p.goals);
        const d = Bot.chooseDraft(board, p.cache, p.goals, offer, rnd);
        let slotObj = offer.find((o) => o.slot === d.slot);
        let got;
        if (mode === 'blind' && need.length && !offer.some((o) => o.t === need[0])) {
            got = weighted(rnd);                          // nothing I want is visible: draw unseen
        } else {
            got = slotObj.t;
            if (mode === 'choose') slotObj.t = d.replacement;
            else if (mode === 'distinct') {
                const others = offer.filter((o) => o !== slotObj).map((o) => o.t);
                const after = Bot.neededTypes(board, p.cache.concat([got]), p.goals).filter((t) => !others.includes(t));
                const free = G.TYPES.filter((t) => !others.includes(t));
                slotObj.t = after[0] || free[rnd(free.length)];
            } else if (mode === 'rival') {
                const next = players[(p.seat + 1) % nPlayers];
                const want = Bot.neededTypes(board, next.cache, next.goals);
                slotObj.t = want[0] || G.TYPES[rnd(G.TYPES.length)];
            } else if (mode === 'bag') slotObj.t = fromBag();
            else if (mode === 'pick2') {
                const a = weighted(rnd), b = weighted(rnd);
                const after = Bot.neededTypes(board, p.cache.concat([got]), p.goals);
                const ia = after.indexOf(a), ib = after.indexOf(b);
                slotObj.t = ib >= 0 && (ia < 0 || ib < ia) ? b : a;
            }
            else slotObj.t = weighted(rnd);               // random, blind
        }
        p.cache.push(got);
        if (counted) { p.drafts++; if (!need.length || need.includes(got)) p.wantHits++; if (!need.length || need[0] === got) p.topHits++; }
    };

    for (let r = 0; r < 3; r++) for (const p of players) draft(p, false);

    let turn = 0, winner = null;
    while (!winner && turn < maxTurns) {
        const p = players[turn % nPlayers];
        turn++;
        for (const g of p.goals) p.held[g.id]++;
        const m = Bot.chooseMove(board, p.cache, p.goals, rnd);
        if (!m) {
            p.cache.splice(rnd(p.cache.length), 1); p.discards++;
        } else {
            const shape = G.makePiece(m.t, m.ori, m.pos, turn);
            if (board.illegalReason(shape) !== '') throw new Error('illegal bot move');
            p.cache.splice(p.cache.indexOf(m.t), 1);
            board.add(shape); p.placed++;
            for (const g of p.goals.slice()) {
                const res = G.detectGoal(board, shape, g);
                if (!res) continue;
                p.score += res.points;
                p.done.push(g.id);
                goalLog.push({ id: g.id, kind: res.kind, points: res.points, held: p.held[g.id], seat: p.seat });
                p.goals.splice(p.goals.indexOf(g), 1);
                if (deck.length) { const n = deck.shift(); p.goals.push(n); p.held[n.id] = 0; }
            }
            if (p.score >= target) { winner = p; break; }
        }
        draft(p, true);
    }
    return {
        winner: winner ? winner.seat : -1, turns: turn, pieces: board.pieces.length, deckLeft: deck.length,
        scores: players.map((p) => p.score), goalsDone: players.map((p) => p.done.length),
        discards: players.reduce((a, p) => a + p.discards, 0),
        wantHits: players.reduce((a, p) => a + p.wantHits, 0), topHits: players.reduce((a, p) => a + p.topHits, 0), drafts: players.reduce((a, p) => a + p.drafts, 0),
        goalLog,
        board, offer: offer.map((o) => o.t), caches: players.map((p) => p.cache.slice()), hands: players.map((p) => p.goals.map((g) => g.id)), completed: players.map((p) => p.done.slice()),
        unfinished: players.flatMap((p) => p.goals.map((g) => ({ id: g.id, held: p.held[g.id] }))),
    };
}

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), pct = (x) => (100 * x).toFixed(0) + '%';

function main() {
    const args = process.argv.slice(2);
    const opt = (k, d) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
    const games = Number(args.find((a) => /^\d+$/.test(a)) || 200);
    const playerCounts = opt('players', '2,3,4').split(',').map(Number);
    const modes = opt('modes', 'choose,random,distinct,rival,blind,bag').split(',');
    const target = Number(opt('target', 15));
    const out = { games, target, configs: [], goals: {} };
    const perGoal = {};
    for (const g of GOALS) perGoal[g.id] = { id: g.id, done: 0, exact: 0, outline: 0, mirror: 0, points: 0, held: 0, stuck: 0, stuckHeld: 0 };

    console.log(`Tanimos simulation: ${games} games per row, first to ${target}\n`);
    console.log('players mode      turns/player  pieces  spread  2nd-best  got-wanted  got-1st-choice  discards  goals/winner  seat win %');
    for (const n of playerCounts) for (const mode of modes) {
        const rs = [];
        for (let s = 1; s <= games; s++) rs.push(playGame({ nPlayers: n, mode, target, seed: s * 7919 + n * 131 + mode.length }));
        const fin = rs.filter((r) => r.winner >= 0);
        const seatWins = Array.from({ length: n }, (_, i) => fin.filter((r) => r.winner === i).length / Math.max(1, fin.length));
        const row = {
            players: n, mode, finished: fin.length / rs.length,
            turnsPerPlayer: mean(fin.map((r) => r.turns / n)), pieces: mean(fin.map((r) => r.pieces)),
            spread: mean(fin.map((r) => Math.max(...r.scores) - mean(r.scores.filter((_, i) => i !== r.winner)))),
            second: mean(fin.map((r) => r.scores.filter((_, i) => i !== r.winner).sort((a, b) => b - a)[0])),
            gotWanted: rs.reduce((a, r) => a + r.wantHits, 0) / Math.max(1, rs.reduce((a, r) => a + r.drafts, 0)),
            gotTop: rs.reduce((a, r) => a + r.topHits, 0) / Math.max(1, rs.reduce((a, r) => a + r.drafts, 0)),
            discards: mean(rs.map((r) => r.discards)), goalsWinner: mean(fin.map((r) => r.goalsDone[r.winner])), seatWins,
        };
        out.configs.push(row);
        console.log(`${String(n).padEnd(7)} ${mode.padEnd(9)} ${f1(row.turnsPerPlayer).padStart(12)} ${f1(row.pieces).padStart(7)} ${f1(row.spread).padStart(7)} ${f1(row.second).padStart(9)} ${pct(row.gotWanted).padStart(11)} ${pct(row.gotTop).padStart(15)} ${f2(row.discards).padStart(9)} ${f1(row.goalsWinner).padStart(13)}  ${seatWins.map(pct).join(' ')}${fin.length < rs.length ? `  (unfinished ${rs.length - fin.length})` : ''}`);
        if (mode === modes[0]) for (const r of rs) {
            for (const e of r.goalLog) { const g = perGoal[e.id]; g.done++; g[e.kind]++; g.points += e.points; g.held += e.held; }
            for (const e of r.unfinished) if (e.held >= 4) { perGoal[e.id].stuck++; perGoal[e.id].stuckHeld += e.held; }
        }
    }

    console.log(`\nGoal cards (mode ${modes[0]}, all player counts). "turns" = turns in hand before completion;`);
    console.log('"pts/turn" = points scored per turn the card was held (completed or not).\n');
    console.log('card pieces  scores(o/e/m)  completed  exact outline mirror  avg pts  turns  pts/turn  left unfinished');
    const rows = GOALS.map((g) => {
        const s = perGoal[g.id];
        const turnsAll = s.held + s.stuckHeld;
        return { id: g.id, pieces: g.pieces.map((p) => p.t).join(''), o: g.outline, e: g.exact, m: g.mirror, ...s,
            avgPts: s.done ? s.points / s.done : 0, avgHeld: s.done ? s.held / s.done : 0, ppt: turnsAll ? s.points / turnsAll : 0 };
    });
    for (const r of rows.slice().sort((a, b) => b.ppt - a.ppt)) {
        console.log(`${String(r.id).padStart(4)} ${r.pieces.padEnd(7)} ${`${r.o}/${r.e}/${r.m}`.padEnd(14)} ${String(r.done).padStart(9)} ${pct(r.exact / Math.max(1, r.done)).padStart(6)} ${pct(r.outline / Math.max(1, r.done)).padStart(7)} ${pct(r.mirror / Math.max(1, r.done)).padStart(6)} ${f2(r.avgPts).padStart(8)} ${f1(r.avgHeld).padStart(6)} ${f2(r.ppt).padStart(9)} ${String(r.stuck).padStart(8)}`);
    }
    out.goals = rows;
    const json = opt('json', '');
    if (json) writeFileSync(json, JSON.stringify(out, null, 1));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) main();
