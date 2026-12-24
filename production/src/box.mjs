/**
 * Box art and the Board Game Arena title and icon, composed from the renders.
 *   node production/src/box.mjs
 * Writes build/box/{front,back,side,top}.png (textures of the 3D box, 200 x 200 x 45 mm at 12 px/mm),
 * out/box/*.png (the same, for a printer) and out/bga/{title,icon}.png.
 */
import path from 'node:path';
import fs from 'node:fs';
import { ROOT, C, G, html, write, shapeSvg, wordmark, wordmarkWidth, tangramSquare, f } from './lib.mjs';
import { png } from './shot.mjs';

const S = 2400, D = 540;
const logo = (w, fill) => { const h = (6 * w) / wordmarkWidth(6); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wordmarkWidth(6)} 6" width="${w}" height="${h}">${wordmark(0, 0, 6, fill)}</svg>`; };
const emblem = (px, dots = true, strokeColor = null) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -1.5 3 3" width="${px}" height="${px}"><g transform="rotate(45)">${tangramSquare().map((s) => shapeSvg(s, { stroke: 0.045, dotR: 0.06, dots, strokeColor })).join('')}</g></svg>`;
const shot = (name, body, w, h, css = '', dirs = ['build/box']) => {
    const p = write(`build/box/${name}.html`, html(name, body, `body{width:${w}px;height:${h}px;overflow:hidden;background:transparent}${css}`));
    const first = path.join(ROOT, dirs[0], name + '.png');
    png(p, first, w, h, 1);
    for (const d of dirs.slice(1)) { fs.mkdirSync(path.join(ROOT, d), { recursive: true }); fs.copyFileSync(first, path.join(ROOT, d, name + '.png')); }
    console.log('wrote', dirs.map((d) => d + '/' + name + '.png').join(', '));
};
const pill = (big, small) => `<div class="pill"><b>${big}</b><span>${small}</span></div>`;

// ---- front ------------------------------------------------------------------------------------------
shot('front', `<div class="f">
  <img src="../img/cover.jpg"><div class="shade"></div>
  <div class="logo">${logo(1900, C.paper)}</div>
  <div class="tag">Dominoes, played with tangram shapes</div>
  <div class="facts">${pill('2–4', 'players')}${pill('20', 'minutes')}</div>
  <div class="by">A game by<br><b>Jeff Mlakar</b></div>
</div>`, S, S, `
  .f{position:relative;width:${S}px;height:${S}px;color:${C.paper};background:${C.ink}}
  .f img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(12,9,6,.86) 0%,rgba(12,9,6,.45) 22%,rgba(12,9,6,0) 40%,rgba(12,9,6,0) 74%,rgba(12,9,6,.82) 100%)}
  .logo{position:absolute;left:0;right:0;top:170px;display:flex;justify-content:center;filter:drop-shadow(0 8px 18px rgba(0,0,0,.55))}
  .tag{position:absolute;left:0;right:0;top:590px;text-align:center;font-size:84px;letter-spacing:1px;text-shadow:0 4px 14px rgba(0,0,0,.7)}
  .facts{position:absolute;left:130px;bottom:120px;display:flex;gap:44px}
  .pill{width:250px;height:250px;border-radius:50%;border:8px solid ${C.paper};display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(12,9,6,.45)}
  .pill b{font-size:104px;font-weight:900;line-height:1}.pill span{font-size:44px;margin-top:6px}
  .by{position:absolute;right:130px;bottom:140px;text-align:right;font-size:56px;line-height:1.25}.by b{font-size:76px;font-weight:900}
`, ['build/box', 'out/box']);

// ---- back -------------------------------------------------------------------------------------------
const step = (n, t, d) => `<div class="st"><i>${n}</i><div><b>${t}</b><br>${d}</div></div>`;
shot('back', `<div class="b">
  <h1>One picture.<br>Everyone builds it.</h1>
  <p class="lead">Lay tangram shapes into one growing picture. When the shape <b>you</b> place finishes the figure on one of your goal cards, you score it. But every card and every shape lies open on the table: the others see what you are building, and what you leave them to build on.</p>
  <img class="ph" src="../img/table.jpg">
  <div class="row">
    <div class="steps">${step(1, 'Place a shape', 'Side on side, two dots meet.')}${step(2, 'Score your cards', 'Exact figure, outline or mirror image.')}${step(3, 'Take a new shape', 'And decide what the next player may take.')}</div>
    <div class="in"><h2>In the box</h2>84 shapes<br>36 goal cards<br>Score track and offer mat<br>4 markers, 4 player aids<br>Rule book</div>
  </div>
  <div class="bot"><div class="em">${emblem(230)}</div><div>${logo(620, C.paper)}<div class="f2">2–4 players · 20 minutes · First to 15 points wins</div><div class="f3">Designed by Jeff Mlakar · Prototype 0.2 · Not for sale</div></div></div>
</div>`, S, S, `
  .b{width:${S}px;height:${S}px;box-sizing:border-box;padding:150px 150px 0;background:${C.ink};color:${C.paper};position:relative}
  h1{font-size:140px;font-weight:900;line-height:1.04;margin:0 0 44px}
  .lead{font-size:54px;line-height:1.36;margin:0 0 50px}
  .ph{width:100%;height:600px;object-fit:cover;border-radius:36px;display:block}
  .row{display:flex;gap:90px;margin-top:56px;font-size:46px;line-height:1.3}
  .steps{flex:1.5}.st{display:flex;gap:34px;margin-bottom:24px;align-items:flex-start}
  .st i{flex:0 0 96px;height:96px;border-radius:50%;background:${C.paper};color:${C.ink};font-style:normal;font-weight:900;font-size:60px;text-align:center;line-height:96px}
  .in{flex:1;background:#22252d;border-radius:36px;padding:44px 54px}.in h2{margin:0 0 14px;font-size:58px}
  .bot{position:absolute;left:150px;right:150px;bottom:100px;display:flex;gap:60px;align-items:center}
  .f2{font-size:46px;margin-top:26px}.f3{font-size:38px;opacity:.6;margin-top:8px}
`, ['build/box', 'out/box']);

// ---- side and top of the box --------------------------------------------------------------------------
shot('side', `<div class="s"><div class="in">${emblem(300)}${logo(1250, C.paper)}</div></div>`, D, S, `
  .s{width:${D}px;height:${S}px;background:${C.ink};position:relative}
  .in{position:absolute;left:50%;top:50%;width:${S}px;height:${D}px;transform:translate(-50%,-50%) rotate(90deg);display:flex;align-items:center;justify-content:center;gap:110px}
`, ['build/box', 'out/box']);
shot('top', `<div class="t">${emblem(300)}${logo(1250, C.paper)}</div>`, S, D, `
  .t{width:${S}px;height:${D}px;background:${C.ink};display:flex;align-items:center;justify-content:center;gap:110px}
`, ['build/box', 'out/box']);

// ---- Board Game Arena: title (2000 x 2000, transparent) and icon ----------------------------------------
shot('title', `<div class="ti">${logo(1760, '#fffdf6')}</div>`, 2000, 2000, `
  .ti{width:2000px;height:2000px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 0 10px rgba(0,0,0,.9)) drop-shadow(0 10px 26px rgba(0,0,0,.75))}
`, ['out/bga']);
shot('icon', `<div class="ic">${emblem(452, false, C.paper)}</div>`, 512, 512, `
  .ic{width:512px;height:512px;background:${C.ink};display:flex;align-items:center;justify-content:center}
`, ['out/bga']);
