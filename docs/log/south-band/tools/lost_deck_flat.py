"""Cross-check for decks the scan could miss: flat hard surfaces over 6 m up, whatever their class.

lost_deck_scan.py reads classes 2, 6 and 17 only. This pass reads every return except noise (7, 18)
from the cached tiles and marks a 5 m node as a flat high surface when at least 80% of its returns
are single returns more than 6 m above the DEM and those returns lie within 0.5 m (10th to 90th
percentile; a sloping deck of up to about 8% passes). Footprints and mapped bridges are removed as
in lost_deck_sites.py; what is left, in patches of 200 m2 or more, would be a deck that scan missed.

  python -I lost_deck_flat.py REPO SURFACE.npz OSM_DIR OVERTURE_RINGS.json OUT.json
"""
import gzip
import io
import json
import math
import sys
from pathlib import Path

import numpy as np

REPO, SURF, OSM, OVERTURE, OUT = (Path(a).resolve() for a in sys.argv[1:6])
sys.path.insert(0, str(REPO / 'pipeline' / 'scripts'))
import laspy  # noqa: E402
from matplotlib.path import Path as MP  # noqa: E402
from pyproj import Transformer  # noqa: E402
from scipy import ndimage  # noqa: E402
from vignette import K, LAT0, LON0, R, project  # noqa: E402

# the bridge corridors of lost_deck_sites.py (inferred half widths, metres), widened there by 2.5 m
HALF = {'motorway': 11, 'motorway_link': 7, 'trunk': 9, 'primary': 9, 'secondary': 10, 'tertiary': 9,
        'residential': 7, 'unclassified': 7, 'service': 5, 'footway': 4, 'path': 4, 'steps': 4,
        'cycleway': 4, 'pedestrian': 6, 'rail': 6, 'subway': 7}

z = np.load(SURF)
dem = z['dem']
minx, maxx, minz, maxz = z['bounds']
rows, cols = dem.shape
X, Z = np.meshgrid(minx + np.arange(cols) * 5, minz + np.arange(rows) * 5)
nodes, ways = {}, []
for f in sorted(OSM.glob('*.gz')):
    for e in json.loads(gzip.decompress(f.read_bytes()))['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = project(e['lon'], e['lat'])
        elif e['type'] == 'way':
            ways.append(e)
known = np.zeros(dem.shape, bool)  # footprints and mapped bridges
rings = [r for group in json.loads(OVERTURE.read_text()) for r in group]
for w in ways:
    t = w.get('tags', {})
    pts = [nodes[i] for i in w['nodes'] if i in nodes]
    if t.get('building', 'no') != 'no' or t.get('man_made') == 'bridge':
        rings.append(pts)
    kind = t.get('highway') or t.get('railway')
    if t.get('bridge', 'no') != 'no' and kind in HALF:
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            dx, dz = bx - ax, bz - az
            s = np.clip(((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz or 1), 0, 1)
            known |= np.hypot(ax + s * dx - X, az + s * dz - Z) < HALF[kind] + 2.5
for ring in rings:
    ring = np.asarray(ring)
    if len(ring) < 3:
        continue
    j0, j1 = max(int((ring[:, 0].min() - minx) // 5), 0), min(int((ring[:, 0].max() - minx) // 5) + 2, cols)
    r0, r1 = max(int((ring[:, 1].min() - minz) // 5), 0), min(int((ring[:, 1].max() - minz) // 5) + 2, rows)
    if j1 > j0 and r1 > r0:
        s = (slice(r0, r1), slice(j0, j1))
        known[s] |= MP(ring).contains_points(np.c_[X[s].ravel(), Z[s].ravel()]).reshape(X[s].shape)

meta = json.loads((REPO / 'data/raw/ept/ept.json').read_text())
eb = meta['bounds']
to3857 = Transformer.from_crs(4326, 3857, always_xy=True)
back = Transformer.from_crs(3857, 4326, always_xy=True)
x0, y0 = to3857.transform(LON0 + math.degrees(minx / (R * K)), LAT0 - math.degrees(maxz / R))
x1, y1 = to3857.transform(LON0 + math.degrees(maxx / (R * K)), LAT0 - math.degrees(minz / R))
total = np.zeros(rows * cols, np.int64)
high_nodes, high_z = [], []
for f in sorted((REPO / 'data/raw/ept').glob('d-*.laz')):
    depth, ex, ey, _ = map(int, f.stem[2:].split('-'))
    size = (eb[3] - eb[0]) / 2 ** depth
    nx, ny = eb[0] + ex * size, eb[1] + ey * size
    if nx > x1 or nx + size < x0 or ny > y1 or ny + size < y0:
        continue
    las = laspy.read(io.BytesIO(f.read_bytes()))
    m = (las.x >= x0) & (las.x <= x1) & (las.y >= y0) & (las.y <= y1) & ~np.isin(np.asarray(las.classification), [7, 18])
    if not m.any():
        continue
    lon, lat = back.transform(np.asarray(las.x)[m], np.asarray(las.y)[m])
    j = np.round(((np.asarray(lon) - LON0) * math.radians(1) * R * K - minx) / 5).astype(int)
    r = np.round((-(np.asarray(lat) - LAT0) * math.radians(1) * R - minz) / 5).astype(int)
    ok = (r >= 0) & (r < rows) & (j >= 0) & (j < cols)
    k = r[ok] * cols + j[ok]
    np.add.at(total, k, 1)
    h = np.asarray(las.z)[m][ok]
    high = (np.asarray(las.number_of_returns)[m][ok] == 1) & (h - dem.ravel()[k] > 6)
    high_nodes.append(k[high])
    high_z.append(h[high])
k, h = np.concatenate(high_nodes), np.concatenate(high_z)
order = np.argsort(k, kind='stable')
k, h = k[order], h[order]
flat = np.zeros(rows * cols, bool)
starts = np.r_[0, np.flatnonzero(np.diff(k)) + 1, len(k)]
for a, c in zip(starts[:-1], starts[1:]):
    node = k[a]
    if c - a >= 4 and c - a >= .8 * total[node]:
        flat[node] = np.percentile(h[a:c], 90) - np.percentile(h[a:c], 10) < .5
flat = flat.reshape(dem.shape)
missed = flat & ~known
lab, n = ndimage.label(missed)
sites = []
for i in range(1, n + 1):
    ii, jj = np.nonzero(lab == i)
    if len(ii) >= 8:
        sites.append(dict(area=len(ii) * 25, x=[int(X[0, jj.min()]), int(X[0, jj.max()])], z=[int(Z[ii.min(), 0]), int(Z[ii.max(), 0])]))
sites.sort(key=lambda s: -s['area'])
OUT.write_text(json.dumps(dict(flatHighNodes=int(flat.sum()), outsideFootprintsAndBridges=int(missed.sum()), sites=sites), indent=1) + '\n')
print('flat high nodes', int(flat.sum()), '; outside footprints and bridges', int(missed.sum()), '; patches >= 200 m2:', len(sites))
for s in sites:
    print(' ', s)
