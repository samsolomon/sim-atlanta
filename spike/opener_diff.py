# Opener test: base (today's board) vs tiles, per tier, clock and shot.
# python opener_diff.py <dir with opener.mjs PNGs> <out dir>
# Writes a captioned BEFORE | AFTER | DIFF composite per pair and prints mean abs diff and the
# share of pixels that differ by more than 24 (of 255) in any channel.
import os, sys
from PIL import Image, ImageChops, ImageDraw

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
rows = []
for name in sorted(os.listdir(src)):
    if not name.endswith('-base.png'):
        continue
    t = name.replace('-base.png', '-tiles.png')
    if not os.path.exists(os.path.join(src, t)):
        continue
    a = Image.open(os.path.join(src, name)).convert('RGB')
    b = Image.open(os.path.join(src, t)).convert('RGB').resize(a.size)
    d = ImageChops.difference(a, b)
    px = list(d.getdata())
    mean = sum(sum(p) for p in px) / (3 * len(px))
    big = sum(1 for p in px if max(p) > 24) / len(px)
    key = name.replace('-base.png', '')
    rows.append((key, mean, big))
    w = 640
    h = int(a.height * w / a.width)
    heat = d.point(lambda v: min(255, v * 4))
    comp = Image.new('RGB', (w * 3, h + 28), 'white')
    for i, im in enumerate((a, b, heat)):
        comp.paste(im.resize((w, h)), (i * w, 28))
    dr = ImageDraw.Draw(comp)
    for i, cap in enumerate(('TODAY (release 35 tree)', 'TILES', f'DIFF x4  mean {mean:.1f}  >24: {big:.1%}')):
        dr.text((i * w + 8, 8), f'{key}  {cap}', fill='black')
    comp.save(os.path.join(out, key + '.jpg'), quality=80)
for key, mean, big in rows:
    print(f'{key}\tmean {mean:.1f}\tchanged {big:.1%}')
