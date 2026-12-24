// How many shapes of each type does a physical copy need? Counts every shape in play at the end
// of simulated games (table + caches + offer).   node production/src/supply_stats.mjs [games]
import { playGame } from '../../tools/sim.mjs';
const N = Number(process.argv[2] || 150), T = ['S', 'M', 'L', 'Q', 'P'];
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
for (const target of [15, 20]) for (const mode of ['choose', 'pick2']) {
    const per = { S: [], M: [], L: [], Q: [], P: [], all: [] };
    for (const nPlayers of [2, 3, 4]) for (let seed = 1; seed <= N; seed++) {
        const g = playGame({ nPlayers, mode, target, seed });
        const c = { S: 0, M: 0, L: 0, Q: 0, P: 0 };
        for (const p of g.board.pieces) c[p.t]++;
        for (const t of g.offer.concat(...g.caches)) c[t]++;
        for (const t of T) per[t].push(c[t]);
        per.all.push(T.reduce((a, t) => a + c[t], 0));
    }
    console.log(`target ${target} ${mode} (${per.all.length} games)  ` + [...T, 'all'].map((t) => `${t}: med ${q(per[t], 0.5)} p95 ${q(per[t], 0.95)} max ${q(per[t], 1)}`).join(' | '));
}
