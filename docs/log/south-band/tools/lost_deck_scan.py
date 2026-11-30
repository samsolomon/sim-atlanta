"""South band lost-deck scan: lidar surface per 5 m ground node, before any site classification.

Adapted from pipeline/scripts/lost_deck.py `scan` on branch samsolomon/gulch-undercroft (cca4f2ffd):
same EPT source, depth, classes (2, 6, 17) and 25th percentile per node. This copy takes the ground
bake as an argument, bins the returns tile by tile (the band is larger than the downtown board) and
also keeps the per-class return counts and class-17 and class-6 medians, which the site pass uses.

  python -I lost_deck_scan.py REPO GROUND_DIR OUT.npz
"""
import io
import json
import math
import sys
from pathlib import Path

import numpy as np

REPO, GROUND, OUT = (Path(a).resolve() for a in sys.argv[1:4])
sys.path.insert(0, str(REPO / 'pipeline' / 'scripts'))
import laspy  # noqa: E402
from pyproj import Transformer  # noqa: E402
from king_memorial_corridor import EPT, RAW, fetch  # noqa: E402
from vignette import K, R  # noqa: E402

MAXD = 12  # EPT depth, as lost_deck.py
CLASSES = (2, 6, 17)  # ground, building, bridge deck

m = json.loads((GROUND / 'ground.json').read_text())
H = np.fromfile(GROUND / 'ground.i16', '<i2').reshape(m['rows'], m['cols']) * 0.1  # NAVD88 m
b = m['bounds']
lon0, lat0 = m['horizontal']['originLon'], m['horizontal']['originLat']


def ll(x, z):
    return lon0 + math.degrees(x / (R * K)), lat0 - math.degrees(z / R)


w, n = ll(b['minX'] - 5, b['minZ'] - 5)
e, s = ll(b['maxX'] + 5, b['maxZ'] + 5)
meta = json.loads(fetch(f'{EPT}/ept.json', RAW / 'ept/ept.json'))
to3857 = Transformer.from_crs(4326, 3857, always_xy=True)
x0, y0 = to3857.transform(w, s)
x1, y1 = to3857.transform(e, n)
eb = meta['bounds']
keys = []


def hierarchy(key):
    return json.loads(fetch(f'{EPT}/ept-hierarchy/{key}.json', RAW / f'ept/h-{key}.json'))


def visit(h, key):
    d, X, Y, Z = map(int, key.split('-'))
    size = (eb[3] - eb[0]) / 2 ** d
    nx0, ny0 = eb[0] + X * size, eb[1] + Y * size
    if nx0 > x1 or nx0 + size < x0 or ny0 > y1 or ny0 + size < y0 or key not in h:
        return
    if h[key] == -1:
        h = hierarchy(key)
    if h.get(key, 0) > 0:
        keys.append(key)
    if d >= MAXD:
        return
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                visit(h, f'{d + 1}-{2 * X + dx}-{2 * Y + dy}-{2 * Z + dz}')


visit(hierarchy('0-0-0-0'), '0-0-0-0')
print(len(keys), 'EPT tiles to depth', MAXD, flush=True)

from concurrent.futures import ThreadPoolExecutor  # noqa: E402
with ThreadPoolExecutor(8) as pool:
    list(pool.map(lambda k: fetch(f'{EPT}/ept-data/{k}.laz', RAW / f'ept/d-{k}.laz'), keys))
print('tiles cached', flush=True)

back = Transformer.from_crs(3857, 4326, always_xy=True)
nodes, ys, cls = [], [], []
size_bytes = 0
for i, k in enumerate(keys):
    raw = (RAW / f'ept/d-{k}.laz').read_bytes()
    size_bytes += len(raw)
    las = laspy.read(io.BytesIO(raw))
    c = np.asarray(las.classification)
    mk = (las.x >= x0) & (las.x <= x1) & (las.y >= y0) & (las.y <= y1) & np.isin(c, CLASSES)
    if not mk.any():
        continue
    lon, lat = back.transform(np.asarray(las.x)[mk], np.asarray(las.y)[mk])
    x = (np.asarray(lon) - lon0) * math.radians(1) * R * K
    z = -(np.asarray(lat) - lat0) * math.radians(1) * R
    j = np.round((x - b['minX']) / 5).astype(int)
    r = np.round((z - b['minZ']) / 5).astype(int)
    ok = (r >= 0) & (r < m['rows']) & (j >= 0) & (j < m['cols'])
    nodes.append((r[ok] * m['cols'] + j[ok]).astype(np.int32))
    ys.append(np.asarray(las.z)[mk][ok].astype(np.float32))
    cls.append(c[mk][ok].astype(np.uint8))
nodes, ys, cls = np.concatenate(nodes), np.concatenate(ys), np.concatenate(cls)
print(len(ys), 'returns of classes', CLASSES, 'from', size_bytes, 'bytes of LAZ', flush=True)

N = m['rows'] * m['cols']
surf = np.full(N, np.nan)
count = np.zeros((3, N), np.int32)
med = np.full((3, N), np.nan)
order = np.argsort(nodes, kind='stable')
nodes, ys, cls = nodes[order], ys[order], cls[order]
starts = np.r_[0, np.flatnonzero(np.diff(nodes)) + 1, len(nodes)]
for a, c in zip(starts[:-1], starts[1:]):
    k = nodes[a]
    v, t = ys[a:c], cls[a:c]
    if len(v) >= 4:
        surf[k] = np.percentile(v, 25)
    for q, code in enumerate(CLASSES):
        sel = v[t == code]
        count[q, k] = len(sel)
        if len(sel):
            med[q, k] = np.median(sel)
shape = (m['rows'], m['cols'])
OUT.parent.mkdir(parents=True, exist_ok=True)
np.savez_compressed(OUT, surf=surf.reshape(shape), dem=H, count=count.reshape(3, *shape),
                    med=med.reshape(3, *shape), bounds=[b['minX'], b['maxX'], b['minZ'], b['maxZ']])
print('saved', OUT, 'nodes with surface', int(np.isfinite(surf).sum()), 'of', N)
