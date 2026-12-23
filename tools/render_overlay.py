"""Overlay the digitised piece outlines (red) on the original cards, 6 cards per sheet."""
import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw
from tangeo import piece_points, xy
from extract_goals import SHEETS, ROOT
goals = json.load(open(os.path.join(ROOT, 'tools', 'out', 'goals_raw.json')))
OUT = sys.argv[1]; sg = 35.0; Z = 2.5
tiles = []
for gi, g in enumerate(goals):
    sheet, xs, ys = SHEETS[g['sheet']]
    x0, y0 = xs[g['col']], ys[g['row']]
    im = Image.open(os.path.join(ROOT, 'references', sheet)).convert('RGB').crop((x0, y0, x0 + 236, y0 + 250)).resize((int(236 * Z), int(250 * Z)), Image.LANCZOS)
    d = ImageDraw.Draw(im); ox, oy = g['origin_px']
    for p in g['pieces']:
        v, _ = piece_points(p['t'], p['ori'], tuple(p['pos']))
        pts = [((ox + xy(q)[0] * sg - x0) * Z, (oy + xy(q)[1] * sg - y0) * Z) for q in v]
        d.line(pts + [pts[0]], fill=(255, 0, 0), width=2)
        cx = sum(q[0] for q in pts) / len(pts); cy = sum(q[1] for q in pts) / len(pts)
        d.text((cx - 3, cy - 5), p['t'], fill=(0, 255, 255))
    d.rectangle((0, 0, 60, 14), fill='yellow'); d.text((3, 1), '#%d' % (gi + 1), fill='black')
    tiles.append(im)
w, h = tiles[0].size
for i in range(0, len(tiles), 6):
    sheet = Image.new('RGB', (w * 3, h * 2), 'white')
    for j, t in enumerate(tiles[i:i + 6]):
        sheet.paste(t, ((j % 3) * w, (j // 3) * h))
    sheet.save(os.path.join(OUT, 'ov_%d.png' % (i // 6 + 1)))
