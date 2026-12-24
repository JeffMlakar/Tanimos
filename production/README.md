# Tanimos production kit

Everything needed to show the game on Board Game Arena and to make a physical copy.
All of it is **generated** from the game's own geometry (`tanimos/modules/js/geo.js`) and the
36 goal cards (`data/goals.json`): a shape, a dot or a card can never differ between the print
files, the pictures and the BGA implementation.

## What is in `out/`

| Folder | File | What it is |
|---|---|---|
| `print/` | `tanimos_rulebook.pdf` | Rule book, 6 pages, US Letter |
| | `tanimos_cards.pdf` | 36 goal cards and 4 player aids, poker size, 9 to a sheet, with the card back as the last page |
| | `tanimos_shapes.pdf` | Cutting sheet: 6 tangram sets per sheet, front and back. **Print twice** for the 84 shapes |
| | `tanimos_score_track.pdf` | Score track 0–20, offer mat, 4 markers |
| | `tanimos_card_box.pdf` | A tuck box for the cards (inside 66 × 91 × 17 mm), to cut and glue |
| | `*_black_and_white.pdf` | Cards and shapes in the designer's original look |
| | `stl/tanimos_*.stl` | The five shapes for 3D printing: 25 mm per unit, 4 mm thick, a dimple for every dot on both faces |
| `box/` | `front.png`, `back.png`, `side.png`, `top.png` | Box art at 12 px/mm for a 200 × 200 × 45 mm box |
| `renders/` | `tanimos_*.jpg` | The 3D pictures at full size |
| `bga/` | see `bga/README.md` | Box, icon, title, banner and display pictures in BGA's formats, with the texts for the game page |

## Making a physical copy

1. **Shapes.** Print `tanimos_shapes.pdf` twice, both sides, at 100 % (check the 50 mm line).
   Glue to 2 mm card or foam board and cut along every black line. Or 3D-print 24 small, 12 medium
   and 24 large triangles, 12 squares and 12 parallelograms from the STL files and paint the dimples.
2. **Cards.** Print pages 1–5 of `tanimos_cards.pdf` on heavy paper and page 6 on the back of
   each sheet (flip on the long edge). Cut along the marks. They fit poker-size sleeves.
3. **Score track.** Print `tanimos_score_track.pdf` once. `tanimos_card_box.pdf` gives a box for the cards.
4. **Rule book.** Print `tanimos_rulebook.pdf` double-sided.

For a print shop: the cards are 63.5 × 88.9 mm, without bleed. A shop that needs 3 mm bleed can be
served by changing `sheet()` in `src/cards.mjs`.

## The look

- **Colours** are those of the BGA colour style: large triangle blue `#1f6fd0`, medium green
  `#1b9e4b`, small red `#d7263d`, square black, parallelogram white; ink `#15171c`, paper `#f6f1e7`.
- **Wordmark**: letters cut on a grid with 45° corners, like the shapes. It is drawn in
  `src/lib.mjs` (`wordmark`), not typed in a font.
- **Emblem**: the tangram square in the five colours.
- **Text**: Roboto (Apache 2.0 licence), which must be installed on the machine that builds the PDFs.
- **3D pictures**: lacquered shapes with inlaid dots on a walnut table, built and lit in
  `blender/render.py`. The table position in the "game in progress" pictures is a real one, from
  a bot game (`src/gen_scene.mjs`), so every shape in it is legally placed.

## Rebuilding

Needs Node, Python with Pillow, Google Chrome (used headless to turn HTML into PDF and PNG) and
Blender 3.5. From the repository root:

```
node production/src/gen_scene.mjs --cards          # table position + card textures for Blender
blender -b -P production/blender/render.py -- cover --out production/build/renders/final_cover.png
        (also: banner, table, closeup, cards; about 5–10 minutes each on the CPU)
python production/src/post.py                      # grade the renders, write the BGA pictures
node production/src/box.mjs                        # box art, BGA title and icon
blender -b -P production/blender/render.py -- box --out production/build/renders/final_box.png
python production/src/post.py                      # again, for the BGA box picture
node production/src/print.mjs                      # cards, shapes, score track
node production/src/rulebook.mjs                   # rule book
blender -b -P production/blender/render.py -- stl  # STL files
```

`production/build/` holds intermediate files and is not committed.
On this machine Blender 3.5 could not load its GPU kernels (it waited on "Loading render kernels"
for more than 8 minutes with OptiX and with CUDA), so the script renders on the CPU by default;
`--device OPTIX` or `--device CUDA` selects the GPU.

## Decisions that are the designer's to confirm

- **84 shapes** in a physical copy (12 tangram sets), and "a type that has run out cannot be
  chosen" — ruling R18 in `docs/RULES-ANALYSIS.md`, from `src/supply_stats.mjs`.
- The printed rule book is `docs/RULES.md` rewritten for the table. Provisional rulings carry a †.
- Cards are portrait and poker size; the designer's originals are nearly square. The three scores
  each have a small picture of what they mean (the silhouette, its mirror image, the exact pieces).
- The figure on a card is drawn in the shape colours; the black-and-white files keep the original look.
