"""Turn the Blender renders into the pictures the kit uses.

    python production/src/post.py

Reads production/build/renders/final_<shot>.png (falls back to the low-resolution preview
<shot>.png) and writes production/build/img/*.jpg for the rule book and box, and the files for
Board Game Arena's Game Metadata Manager into production/out/bga/.
"""
import os, sys
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = os.path.join(ROOT, 'build', 'renders')
IMG = os.path.join(ROOT, 'build', 'img')
BGA = os.path.join(ROOT, 'out', 'bga')
REND = os.path.join(ROOT, 'out', 'renders')
for d in (IMG, BGA, REND):
    os.makedirs(d, exist_ok=True)

def load(shot):
    for name in ('final_%s.png' % shot, shot + '.png'):
        p = os.path.join(R, name)
        if os.path.exists(p):
            if not name.startswith('final_'):
                print('  (using the preview of %s: final render not found)' % shot)
            return Image.open(p).convert('RGB')
    raise SystemExit('no render for ' + shot)

def grade(im, vignette=0.28, contrast=1.06, colour=1.06):
    """A light finish: a little contrast and colour, and darker corners to hold the eye in the middle."""
    im = ImageEnhance.Contrast(im).enhance(contrast)
    im = ImageEnhance.Color(im).enhance(colour)
    if vignette:
        w, h = im.size
        mask = Image.new('L', (256, 256), 0)
        d = ImageDraw.Draw(mask)
        d.ellipse((-70, -70, 326, 326), fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(48)).resize((w, h), Image.BICUBIC)
        dark = ImageEnhance.Brightness(im).enhance(1 - vignette)
        im = Image.composite(im, dark, mask)
    return im

def fit(im, w, h, cy=0.5, cx=0.5):
    """Scale and crop to exactly w x h, keeping the point (cx, cy) of the picture in view."""
    k = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x = min(max(0, round(im.width * cx - w / 2)), im.width - w)
    y = min(max(0, round(im.height * cy - h / 2)), im.height - h)
    return im.crop((x, y, x + w, y + h))

shots = {s: grade(load(s)) for s in ('cover', 'table', 'banner', 'closeup', 'cards')}
for s, im in shots.items():
    im.save(os.path.join(IMG, s + '.jpg'), quality=90)
    im.save(os.path.join(REND, 'tanimos_' + s + '.jpg'), quality=93)

# Board Game Arena: banner 1386 x 400 (no text), display pictures 1140 x 760
fit(shots['banner'], 1386, 400).save(os.path.join(BGA, 'banner.jpg'), quality=90)
fit(shots['banner'], 1386, 400).save(os.path.join(BGA, 'banner.webp'), quality=88)
for i, (s, cy) in enumerate([('table', 0.5), ('closeup', 0.5), ('cards', 0.5), ('cover', 0.6)], 1):
    fit(shots[s], 1140, 760, cy).save(os.path.join(BGA, 'display_%d_%s.jpg' % (i, s)), quality=90)

# files made later by box.mjs and the box render
def to_webp(src, dst, size=None):
    if os.path.exists(src):
        im = Image.open(src)
        if size:
            im = im.resize(size, Image.LANCZOS)
        im.save(dst, quality=92, method=6)
        return True
    return False
box = os.path.join(R, 'final_box.png')
if os.path.exists(box):
    im = Image.open(box).convert('RGBA')
    bb = im.getbbox()                       # trim the empty border, then pad to a square
    im = im.crop(bb)
    side = max(im.size) + 24
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    sq.resize((840, 840), Image.LANCZOS).save(os.path.join(BGA, 'box.png'))
    sq.resize((840, 840), Image.LANCZOS).save(os.path.join(BGA, 'box.webp'), quality=92, method=6)
    sq.resize((280, 280), Image.LANCZOS).save(os.path.join(BGA, 'box_280.png'))
print('pictures written to build/img, out/renders and out/bga')
