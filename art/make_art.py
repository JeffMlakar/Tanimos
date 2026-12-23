"""Tanimos box, icon and banner art, drawn from the tangram geometry with Pillow.

    python art/make_art.py          # writes art/out/*.png

Everything is generated: change the constants and run again. The pictures are original
(a tangram square opening up over a green table) and contain no third-party material.
"""
import math, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), 'out')
COL = {'L': (31, 111, 208), 'M': (27, 158, 75), 'S': (215, 38, 61), 'Q': (22, 22, 22), 'P': (253, 253, 251)}
DOT = {'L': (255, 255, 255), 'M': (255, 255, 255), 'S': (255, 255, 255), 'Q': (255, 255, 255), 'P': (17, 17, 17)}
FELT_IN, FELT_OUT = (96, 148, 114), (52, 92, 68)

# The classic tangram square on a 4 x 4 grid: (type, corners, direction it slides away when "exploded")
SQUARE = [
    ('L', [(0, 0), (4, 0), (2, 2)], (0, -1)),
    ('L', [(0, 0), (2, 2), (0, 4)], (-1, 0)),
    ('M', [(2, 4), (4, 2), (4, 4)], (0.75, 0.75)),
    ('Q', [(3, 1), (4, 2), (3, 3), (2, 2)], (0.55, 0)),
    ('S', [(4, 0), (4, 2), (3, 1)], (1.1, -0.35)),
    ('S', [(2, 2), (3, 3), (1, 3)], (0, 0.3)),
    ('P', [(0, 4), (1, 3), (3, 3), (2, 4)], (-0.35, 1.0)),
]
# long sides that carry a dot in the middle: sides of length 2*sqrt(2) or 4 grid units ... in grid
# units the game's "1" is sqrt(2), so a side gets a middle dot when it is twice a basic length.
def mid_dots(t, pts):
    out = []
    n = len(pts)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        l = math.dist(a, b)
        if (t == 'L') or (t == 'M' and l > 2.5):
            out.append(i)
    return out

def inset_point(pts, i, inset):
    n = len(pts)
    p, a, b = pts[i], pts[i - 1], pts[(i + 1) % n]
    def unit(u, v):
        l = math.dist(u, v); return ((v[0] - u[0]) / l, (v[1] - u[1]) / l)
    d1, d2 = unit(p, a), unit(p, b)
    bis = (d1[0] + d2[0], d1[1] + d2[1]); bl = math.hypot(*bis)
    half = math.acos(max(-1, min(1, d1[0] * d2[0] + d1[1] * d2[1]))) / 2
    k = inset / math.sin(half) / bl
    return (p[0] + bis[0] * k, p[1] + bis[1] * k)

def centroid(pts):
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))

def felt(w, h):
    img = Image.new('RGB', (w, h), FELT_OUT)
    px = img.load()
    cx, cy, R = w / 2, h / 2, math.hypot(w, h) / 2
    for y in range(h):
        for x in range(w):
            t = min(1, math.hypot(x - cx, y - cy) / R) ** 1.4
            px[x, y] = tuple(round(FELT_IN[i] + (FELT_OUT[i] - FELT_IN[i]) * t) for i in range(3))
    return img

def draw_tangram(img, cx, cy, unit, angle_deg, explode, outline=6, shadow=True):
    """Draw the 7 shapes centred on (cx, cy); unit = pixels per grid unit."""
    a = math.radians(angle_deg); ca, sa = math.cos(a), math.sin(a)
    def tr(p, off):
        x, y = p[0] - 2 + off[0] * explode, p[1] - 2 + off[1] * explode
        return (cx + unit * (x * ca - y * sa), cy + unit * (x * sa + y * ca))
    if shadow:
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
        for t, pts, off in SQUARE:
            sd.polygon([(x + unit * 0.09, y + unit * 0.12) for x, y in (tr(p, off) for p in pts)], fill=(0, 0, 0, 110))
        sh = sh.filter(ImageFilter.GaussianBlur(unit * 0.07))
        img.alpha_composite(sh)
    d = ImageDraw.Draw(img)
    for t, pts, off in SQUARE:
        scr = [tr(p, off) for p in pts]
        d.polygon(scr, fill=COL[t] + (255,))
        d.line(scr + [scr[0]], fill=(12, 12, 12, 255), width=outline, joint='curve')
        r = unit * 0.075
        c = centroid(pts)
        dots = [inset_point(pts, i, 0.2) for i in range(len(pts))]
        for i in mid_dots(t, pts):
            p, q = pts[i], pts[(i + 1) % len(pts)]
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            l = math.dist(m, c)
            dots.append((m[0] + (c[0] - m[0]) / l * 0.2, m[1] + (c[1] - m[1]) / l * 0.2))
        for p in dots:
            x, y = tr(p, off)
            d.ellipse([x - r, y - r, x + r, y + r], fill=DOT[t] + (255,))

def font(size):
    for name in ('segoeuib.ttf', 'arialbd.ttf', 'DejaVuSans-Bold.ttf'):
        try: return ImageFont.truetype(name, size)
        except OSError: pass
    return ImageFont.load_default()

def title(img, text, cx, y, size, spacing=0.12):
    d = ImageDraw.Draw(img); f = font(size)
    widths = [d.textlength(ch, font=f) for ch in text]
    total = sum(widths) + size * spacing * (len(text) - 1)
    x = cx - total / 2
    for ch, w in zip(text, widths):
        d.text((x + size * 0.035, y + size * 0.05), ch, font=f, fill=(0, 0, 0, 150))
        d.text((x, y), ch, font=f, fill=(253, 253, 251, 255), stroke_width=max(2, size // 28), stroke_fill=(12, 12, 12, 255))
        x += w + size * spacing

def save(img, name, size):
    os.makedirs(OUT, exist_ok=True)
    img.convert('RGB').resize(size, Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)
    print('wrote', name, size)

def main():
    S = 2  # supersampling
    # box front: 1000 x 1000
    w = h = 1000 * S
    img = felt(w // 4, h // 4).resize((w, h), Image.BICUBIC).convert('RGBA')
    draw_tangram(img, w * 0.5, h * 0.60, 118 * S, -14, 0.42, outline=5 * S)
    title(img, 'TANIMOS', w / 2, h * 0.055, 150 * S)
    save(img, 'box.png', (1000, 1000))
    # icon: 512 x 512, the closed square only
    w = h = 512 * S
    img = felt(w // 4, h // 4).resize((w, h), Image.BICUBIC).convert('RGBA')
    draw_tangram(img, w / 2, h / 2, 98 * S, 0, 0.0, outline=5 * S)
    save(img, 'icon.png', (512, 512))
    # banner: 1386 x 400
    w, h = 1386 * S, 400 * S
    img = felt(w // 4, h // 4).resize((w, h), Image.BICUBIC).convert('RGBA')
    draw_tangram(img, w * 0.875, h * 0.52, 50 * S, -14, 0.42, outline=4 * S)
    draw_tangram(img, w * 0.105, h * 0.50, 50 * S, 20, 0.0, outline=4 * S)
    title(img, 'TANIMOS', w * 0.485, h * 0.30, 112 * S)
    save(img, 'banner.png', (1386, 400))

if __name__ == '__main__':
    main()
