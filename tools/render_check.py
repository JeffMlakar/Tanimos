"""Verification sheets: original card crop next to the digitised pieces."""
import json, os, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from tangeo import piece_points, xy
from extract_goals import SHEETS, ROOT
OUT = sys.argv[1]
goals = json.load(open(os.path.join(ROOT, 'tools', 'out', 'goals_raw.json')))
COL = {'S': (220, 60, 60), 'M': (60, 170, 80), 'L': (60, 110, 220), 'Q': (40, 40, 40), 'P': (200, 200, 200)}
imgs = [Image.open(os.path.join(ROOT, 'references', s[0])).convert('RGB') for s in SHEETS]
tiles = []
for gi, g in enumerate(goals):
    sheet, xs, ys = SHEETS[g['sheet']]
    x0, x1, y0, y1 = xs[g['col']], xs[g['col'] + 1], ys[g['row']], ys[g['row'] + 1]
    crop = imgs[g['sheet']].crop((x0, y0, x1, y1)).resize((int((x1 - x0) * 1.5), int((y1 - y0) * 1.5)), Image.LANCZOS)
    W, H = 300, crop.size[1]
    r = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(r)
    allp = []
    for p in g['pieces']:
        v, dots = piece_points(p['t'], p['ori'], tuple(p['pos'])); allp.append((p['t'], [xy(q) for q in v], [xy(q) for q in dots]))
    if allp:
        minx = min(q[0] for _, v, _ in allp for q in v); miny = min(q[1] for _, v, _ in allp for q in v)
        S = 38
        for t, v, dots in allp:
            pts = [((q[0] - minx) * S + 20, (q[1] - miny) * S + 40) for q in v]
            d.polygon(pts, fill=COL[t], outline=(255, 255, 255))
            d.line(pts + [pts[0]], fill='white', width=3)
            cx = sum(q[0] for q in pts) / len(pts); cy = sum(q[1] for q in pts) / len(pts)
            for q in dots:
                px, py = (q[0] - minx) * S + 20, (q[1] - miny) * S + 40
                px += (cx - px) * 0.12; py += (cy - py) * 0.12
                d.ellipse((px - 3, py - 3, px + 3, py + 3), fill='white' if t != 'P' else 'black')
    d.text((5, 5), f"#{gi + 1} s{g['sheet']} r{g['row']} c{g['col']} " + ''.join(p['t'] for p in g['pieces']), fill='black')
    tile = Image.new('RGB', (crop.size[0] + W + 10, H + 10), (255, 200, 0)); tile.paste(crop, (5, 5)); tile.paste(r, (crop.size[0] + 5, 5))
    tiles.append(tile)
per = 6
for i in range(0, len(tiles), per):
    chunk = tiles[i:i + per]
    w = max(t.size[0] for t in chunk); h = max(t.size[1] for t in chunk)
    sheet = Image.new('RGB', (w * 3, h * 2), 'white')
    for j, t in enumerate(chunk):
        sheet.paste(t, ((j % 3) * w, (j // 3) * h))
    sheet.save(os.path.join(OUT, f'check_{i // per + 1}.png'))
print('ok', len(tiles))
