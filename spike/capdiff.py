# Tile spike 0b, capped level 1-2 prototype: each tile at level N against the same view at level 0,
# masked to the tile's own ground rectangle (UI boxes out), composites level 0 | level N | diff x4.
# python capdiff.py <dir with <tier>-<clock>-<tile>L<n>-tiles.png> <out>
import os, sys, json
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
import part1  # noqa: E402

# Level 1 and 2 tile rectangles (scene metres x0, x1, z0, z1): leaf i spans x -30600 + 800 i.
def rect(i0, j0, n): return (-30600 + 800 * i0, -30600 + 800 * (i0 + n), -32100 + 800 * j0, -32100 + 800 * (j0 + n))
TILES = {'bofaL1': rect(38, 36, 2), 'bofaL2': rect(36, 36, 4), 'houseL1': rect(40, 34, 2), 'houseL2': rect(40, 32, 4), 'edgeL1': rect(36, 40, 2), 'edgeL2': rect(36, 40, 4)}
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
rows = []
for name in sorted(os.listdir(src)):
    if not name.endswith('-tiles.png') or '-f0-' in name: continue
    # <tier>-<clock>-<tile>-f<n>-tiles.png against <tier>-<clock>-<tile>-f0-tiles.png
    tier, clock, tile, f = name.replace('-tiles.png', '').split('-')
    ref = f'{tier}-{clock}-{tile}-f0-tiles.png'
    if not os.path.exists(os.path.join(src, ref)): continue
    A = part1.load(os.path.join(src, ref)); B = part1.load(os.path.join(src, name))
    h, w = A.shape[:2]
    cam = json.load(open(os.path.join(src, ref.replace('.png', '.cam.json'))))
    part1.FOOT = TILES[tile]
    m = part1.mask_for(cam, w, h)
    uip = os.path.join(src, ref.replace('.png', '.ui.json'))
    if os.path.exists(uip):
        k = w / cam['w']
        for x0, y0, x1, y1 in json.load(open(uip)): m[max(0, int(y0 * k)):int(y1 * k) + 1, max(0, int(x0 * k)):int(x1 * k) + 1] = False
    diff = (np.abs(A - B).max(-1) > 24) & m
    share = diff.sum() / max(1, m.sum())
    rows.append((f'{tier}-{clock}-{tile}', f, m.mean(), share))
    d = np.clip(np.abs(A - B) * 4, 0, 255).astype(np.uint8); d[~m] = (d[~m] * 0.25).astype(np.uint8)
    comp = Image.new('RGB', (w * 3, h + 28), 'white')
    comp.paste(Image.fromarray(A.astype(np.uint8)), (0, 28)); comp.paste(Image.fromarray(B.astype(np.uint8)), (w, 28)); comp.paste(Image.fromarray(d), (2 * w, 28))
    dr = ImageDraw.Draw(comp)
    for x, t in [(8, f'{tier} {clock} {tile}: level 0'), (w + 8, f'capped {tile[-2:]} ({f})'), (2 * w + 8, f'DIFF x4 in the tile: {share:.1%}')]:
        dr.text((x, 8), t, fill='black')
    sc = 1600 / comp.width if comp.width > 1600 else 1
    comp.resize((int(comp.width * sc), int(comp.height * sc))).save(os.path.join(out, f'{tier}-{clock}-{tile}.jpg'), quality=88)
print('tile\tforce\tmask share\tdiff')
for r in rows: print(f'{r[0]}\t{r[1]}\t{r[2]:.0%}\t{r[3]:.1%}')
