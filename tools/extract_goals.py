"""Digitise the goal-card sheets in references/ into exact piece placements.

Each card's black pieces are separated by thin white lines, so each piece is one connected
component. For every component: convex hull -> piece type and orientation -> exact position,
chained to the pieces already placed through a shared dot.

Usage: python tools/extract_goals.py            (writes tools/out/goals_raw.json)
The scores are not read from the image; they are typed in tools/goal_scores.py after a visual check.
"""
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import ConvexHull

sys.path.insert(0, os.path.dirname(__file__))
from tangeo import PIECES, TYPES, R, add, sub, xy, piece_points, distinct_orientations

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEETS = [
    ('v4_TangramGoals_Easy.png', [8, 243, 480, 722, 963, 1200, 1442], [40, 290, 540, 792]),
    ('v4_TangramGoals_Easy_02.png', [8, 243, 480, 722, 965, 1203, 1440], [40, 290, 540, 792]),
]


def simplify(poly, n_target_max=4, tol=5.5):
    """Drop hull vertices that are nearly on the line between their neighbours."""
    pts = [tuple(p) for p in poly]
    changed = True
    while changed and len(pts) > 3:
        changed = False
        best, bi = None, None
        for i in range(len(pts)):
            a, b, c = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
            area = abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
            base = math.hypot(c[0] - a[0], c[1] - a[1]) or 1
            d = area / base
            if best is None or d < best:
                best, bi = d, i
        if best < tol or len(pts) > n_target_max:
            if best >= tol and len(pts) <= n_target_max:
                break
            pts.pop(bi)
            changed = True
            if best >= tol * 3:
                return None  # not a clean triangle/quad
    return pts


def poly_area(p):
    return abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2


def extract(sheet, xs, ys):
    im = Image.open(os.path.join(ROOT, 'references', sheet)).convert('RGBA')
    a = np.array(im).astype(int)
    black = (a[:, :, :3].sum(axis=2) < 200) & (a[:, :, 3] > 128)
    lab, n = ndimage.label(black)  # 4-connectivity
    objs = ndimage.find_objects(lab)
    comps = []
    for i, sl in enumerate(objs, start=1):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if h > 200 or w > 230 or h < 15 or w < 15:
            continue
        m = (lab[sl] == i)
        filled = ndimage.binary_fill_holes(m)
        area = filled.sum()
        if area < 350:
            continue
        yy, xx = np.nonzero(filled)
        pts = np.stack([xx + sl[1].start, yy + sl[0].start], axis=1).astype(float)
        hull = ConvexHull(pts)
        hp = pts[hull.vertices]
        if hull.volume > area * 1.25:  # ring, digit or merged pieces
            comps.append({'bad': 'nonconvex', 'bbox': (sl[1].start, sl[0].start, w, h), 'area': int(area), 'hull': float(hull.volume)})
            continue
        comps.append({'hull': hp, 'area': float(area), 'c': pts.mean(axis=0)})
    return comps


def classify(comp, s):
    """Return (type, ori, error) best matching the hull polygon."""
    poly = simplify(comp['hull'])
    if poly is None:
        return None
    c = np.array(poly).mean(axis=0)
    best = None
    # triangles: the area decides the size (0.5, 1 or 2 units), the fit decides the orientation
    tri = min('SML', key=lambda t: abs(math.log(comp['area'] / (PIECES[t]['area2'] / 2 * s * s))))
    for t in TYPES:
        nv = len(PIECES[t]['verts'])
        if nv != len(poly) or (nv == 3 and t != tri):
            continue
        for ori in distinct_orientations(t):
            verts, _ = piece_points(t, ori, (0, 0, 0, 0))
            v = np.array([xy(p) for p in verts]) * s
            v = v - v.mean(axis=0)
            err = 0
            for q in poly:
                err += min(math.hypot(q[0] - c[0] - w[0], q[1] - c[1] - w[1]) for w in v)
            err /= nv
            if best is None or err < best[2]:
                best = (t, ori, err, c)
    return best


def main():
    s = float(sys.argv[1]) if len(sys.argv) > 1 else 32.5   # apparent piece size (pieces are shrunk by the white lines)
    sg = float(sys.argv[2]) if len(sys.argv) > 2 else 35.0  # true unit in pixels, for positions
    out = []
    for si, (sheet, xs, ys) in enumerate(SHEETS):
        comps = extract(sheet, xs, ys)
        cards = {}
        for comp in comps:
            if 'bad' in comp:
                bx, by, w, h = comp['bbox']
                cx, cy = bx + w / 2, by + h / 2
            else:
                cx, cy = comp['c']
            col = sum(1 for x in xs[1:-1] if cx > x)
            row = sum(1 for y in ys[1:-1] if cy > y)
            if cx < xs[0] or cx > xs[-1] or cy < ys[0] or cy > ys[-1]:
                continue
            # keep only the shape area: upper-left part of the card (text and icons are elsewhere)
            cards.setdefault((row, col), []).append(comp)
        for (row, col) in sorted(cards):
            x0, y0 = xs[col], ys[row]
            pieces, problems = [], []
            for comp in cards[(row, col)]:
                # the circled score sits bottom right: ignore it
                if 'bad' in comp:
                    bx, by, w, h = comp['bbox']
                    ccx, ccy = bx + w / 2, by + h / 2
                else:
                    ccx, ccy = comp['c']
                if ccx - x0 > 150 and ccy - y0 > 170:
                    continue
                if 'bad' in comp:
                    problems.append(comp)
                    continue
                if comp['area'] < 0.33 * s * s:
                    continue
                cl = classify(comp, s)
                if cl is None or cl[2] > 10:
                    problems.append({'bad': 'unclassified', 'c': [float(v) for v in comp['c']], 'area': comp['area'], 'err': None if cl is None else cl[2]})
                    continue
                pieces.append({'t': cl[0], 'ori': cl[1], 'c': cl[3], 'err': cl[2], 'area': comp['area']})
            # chain exact positions through shared dots
            placed = []
            todo = sorted(pieces, key=lambda p: (p['c'][0] + p['c'][1]))
            if todo:
                first = todo.pop(0)
                verts, _ = piece_points(first['t'], first['ori'], (0, 0, 0, 0))
                vc = np.array([xy(p) for p in verts]).mean(axis=0)
                origin_px = first['c'] - vc * sg  # pixel position of lattice origin
                placed.append({'t': first['t'], 'ori': first['ori'], 'pos': (0, 0, 0, 0), 'e': 0.0})
            while todo:
                best = None
                for pi, p in enumerate(todo):
                    verts, dots = piece_points(p['t'], p['ori'], (0, 0, 0, 0))
                    vc = np.array([xy(q) for q in verts]).mean(axis=0)
                    for a in placed:
                        _, adots = piece_points(a['t'], a['ori'], a['pos'])
                        for ad in adots:
                            for bd in dots:
                                pos = sub(ad, bd)
                                cpx = origin_px + (np.array(xy(pos)) + vc) * sg
                                e = float(np.hypot(*(cpx - p['c'])))
                                if best is None or e < best[0]:
                                    best = (e, pi, pos)
                e, pi, pos = best
                p = todo.pop(pi)
                placed.append({'t': p['t'], 'ori': p['ori'], 'pos': pos, 'e': round(e, 2)})
            out.append({
                'sheet': si, 'row': row, 'col': col,
                'pieces': [{'t': p['t'], 'ori': p['ori'], 'pos': list(p['pos'])} for p in placed],
                'origin_px': [float(origin_px[0]), float(origin_px[1])] if placed else None,
                'chain_err_px': [p['e'] for p in placed],
                'class_err_px': [round(p['err'], 2) for p in pieces],
                'problems': [{k: (v if not isinstance(v, np.ndarray) else v.tolist()) for k, v in pr.items()} for pr in problems],
            })
    os.makedirs(os.path.join(ROOT, 'tools', 'out'), exist_ok=True)
    with open(os.path.join(ROOT, 'tools', 'out', 'goals_raw.json'), 'w') as f:
        json.dump(out, f, indent=1)
    for g in out:
        print(g['sheet'], g['row'], g['col'], ''.join(p['t'] for p in g['pieces']),
              'chain', g['chain_err_px'], 'class', g['class_err_px'], 'PROBLEMS' if g['problems'] else '', g['problems'] or '')


if __name__ == '__main__':
    main()
