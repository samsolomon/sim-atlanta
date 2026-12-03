"""MOCK ONLY (docs/plans/gulch-deck-slab.md): the Gulch deck as a built slab over the unchanged
ground. Footprint and heights from the lost-deck lidar fixture on branch undercroft-precinct,
as three flat terraces with straight edges, holes at big buildings.
usage: slab_mock.py precinct-fixture.json"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage
import contourpy
from matplotlib.path import Path as MP

ROOT = Path(__file__).resolve().parents[2]
B = ROOT / 'web/public/data/scene/downtown'
m = json.load(open(B / 'ground.json')); b = m['bounds']; Z0 = m['vertical']['sceneZeroNavd88M']
dem = np.frombuffer(open(B / 'ground.i16', 'rb').read(), dtype='<i2').reshape(m['rows'], m['cols']) * 0.1 - Z0
G = dem.copy()
for r, c, v in json.load(open(sys.argv[1]))['rows']:
    for q, val in enumerate(v): G[r, c + q] = max(val / 10 - Z0, dem[r, c + q])
deck = (G - dem) > 4
# 1 m raster, so the outline is not the 5 m staircase.
x0, x1, z0, z1 = -860, -200, -600, -90
xs, zs = np.arange(x0, x1, 1.0), np.arange(z0, z1, 1.0)
X, Z = np.meshgrid(xs, zs)
J, I = (X - b['minX']) / 5, (Z - b['minZ']) / 5
field = ndimage.map_coordinates(ndimage.gaussian_filter(deck.astype(float), 0.7), [I, J], order=1)
height = ndimage.map_coordinates(ndimage.median_filter(np.where(deck, G, np.nan_to_num(G)), 5), [I, J], order=1)
mask = field > 0.5
v = json.load(open(B / 'vignette.json'))
P = np.stack([X.ravel(), Z.ravel()], 1)
small = []
for bd in v['buildings']:
    r = bd.get('rings')
    if not r or len(r[0]) < 3: continue
    ring = np.array(r[0]); lo, hi = ring.min(0), ring.max(0)
    if hi[0] < x0 or lo[0] > x1 or hi[1] < z0 or lo[1] > z1: continue
    sel = np.flatnonzero((P[:, 0] >= lo[0]) & (P[:, 0] <= hi[0]) & (P[:, 1] >= lo[1]) & (P[:, 1] <= hi[1]))
    if not len(sel): continue
    inside = sel[MP(ring).contains_points(P[sel])]
    x, y = ring[:, 0], ring[:, 1]
    area = abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2
    if area > 600: mask.ravel()[inside] = False
    elif len(inside) and mask.ravel()[inside].mean() > 0.8: small.append(bd['id'])

def simplify(pts, tol):
    keep = np.zeros(len(pts), bool); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, c = stack.pop()
        if c <= a + 1: continue
        d = pts[c] - pts[a]; l = np.hypot(*d)
        dist = np.hypot(*(pts[a + 1:c] - pts[a]).T) if l < 1e-6 else np.abs((pts[a + 1:c, 0] - pts[a, 0]) * d[1] - (pts[a + 1:c, 1] - pts[a, 1]) * d[0]) / l
        k = int(np.argmax(dist))
        if dist[k] > tol: keep[a + 1 + k] = True; stack += [(a, a + 1 + k), (a + 1 + k, c)]
    return pts[keep]

# Keep r28's Centennial Olympic Park Dr junction: the slab stops short of its decks round it.
JUNCTION = (-593.5, -175.4)
junction = np.zeros(X.shape, bool)
for r in v['terrainTransport']['roads']:
    if r['kind'] != 'bridge' or r['cls'] not in ('tertiary', 'footway'): continue
    for (ax, az), (cx, cz) in zip(r['pts'], r['pts'][1:]):
        dx, dz = cx - ax, cz - az; t = np.clip(((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz or 1), 0, 1)
        junction |= np.hypot(ax + t * dx - X, az + t * dz - Z) < (18 if r['cls'] == 'tertiary' else 6)
mask &= ~(junction & (np.hypot(X - JUNCTION[0], Z - JUNCTION[1]) < 120))
# Terraces, nested: the whole footprint at the low level, the higher ones standing on it.
levels = [(-2.6, mask), (-1.0, mask & (ndimage.uniform_filter(height, 9) > -1.9)), (1.8, mask & (ndimage.uniform_filter(height, 9) > 0.6))]
out = []
for y, mk in levels:
    mk = ndimage.binary_opening(mk, iterations=3)
    gen = contourpy.contour_generator(xs, zs, mk.astype(float), fill_type='OuterOffset')
    points, offsets = gen.filled(0.5, 2)
    for pts, off in zip(points, offsets):
        rings = [simplify(pts[a:c], 2.5)[:-1] for a, c in zip(off[:-1], off[1:])]
        rings = [r for r in rings if len(r) >= 3]
        if not rings: continue
        o = rings[0]
        if abs(np.dot(o[:, 0], np.roll(o[:, 1], 1)) - np.dot(o[:, 1], np.roll(o[:, 0], 1))) / 2 < 400: continue
        out.append({'y': y, 'rings': [[[round(float(a), 1), round(float(c), 1)] for a, c in r] for r in rings]})
json.dump({'slabs': out, 'small': small}, open(ROOT / 'web/src/city/fixtures/slab-mock.json', 'w'), separators=(',', ':'))
area = sum(mk.sum() for _, mk in levels[:1])
print('slabs', len(out), [(s['y'], len(s['rings'])) for s in out], 'footprint m2', int(area), 'small buildings', len(small))
