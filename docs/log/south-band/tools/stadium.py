"""Center Parc Stadium: the ground the DEM gives under it, street level around it, and its decks.

The lost-deck scan masks building footprints, and the stadium's footprint covers its concourses and
gate plazas, so it is read apart here: bare-earth heights inside and 15 m outside the outline, and
the lidar surface over the DEM inside it, with the nodes that are flat (a deck or roof).

  python -I stadium.py REPO OSM_ROWS_DIR SURFACE.npz OUT.json
"""
import gzip
import io
import json
import math
import sys
from pathlib import Path

import laspy
import numpy as np
from matplotlib.path import Path as MP
from pyproj import Transformer
from shapely.geometry import Point, Polygon
from shapely.ops import polygonize, unary_union
from shapely.geometry import LineString

W, OSM, SURF, OUT = (Path(a).resolve() for a in sys.argv[1:5])
sys.path.insert(0, str(W / 'pipeline' / 'scripts'))
from vignette import K, LAT0, LON0, R, project  # noqa: E402

els = {}
for f in OSM.glob('*.gz'):
    for e in json.loads(gzip.decompress(f.read_bytes()))['elements']:
        els[e['type'], e['id']] = e
nodes = {i: project(e['lon'], e['lat']) for (t, i), e in els.items() if t == 'node'}
outers = [LineString([nodes[n] for n in els['way', m['ref']]['nodes']]) for m in els['relation', 3421244]['members']
          if m['role'] == 'outer' and ('way', m['ref']) in els]
shape = unary_union(list(polygonize(unary_union(outers))))
z = np.load(SURF)
surf, dem = z['surf'], z['dem']
minx, maxx, minz, maxz = z['bounds']
rows, cols = dem.shape
X, Z = np.meshgrid(minx + np.arange(cols) * 5, minz + np.arange(rows) * 5)


def mask(g):
    out = np.zeros(dem.shape, bool)
    for part in getattr(g, 'geoms', [g]):
        inside = MP(np.asarray(part.exterior.coords)).contains_points(np.c_[X.ravel(), Z.ravel()]).reshape(dem.shape)
        for hole in part.interiors:
            inside &= ~MP(np.asarray(hole.coords)).contains_points(np.c_[X.ravel(), Z.ravel()]).reshape(dem.shape)
        out |= inside
    return out


inside = mask(shape)
ring = mask(shape.buffer(15)) & ~inside


def stats(v):
    return dict(nodes=int(v.size), min=round(float(v.min()), 1), p10=round(float(np.percentile(v, 10)), 1),
                median=round(float(np.median(v)), 1), p90=round(float(np.percentile(v, 90)), 1), max=round(float(v.max()), 1))


cx, cz = shape.centroid.x, shape.centroid.y
angle = np.degrees(np.arctan2(X - cx, -(Z - cz))) % 360
sides = {name: stats(dem[ring & (np.abs((angle - a + 180) % 360 - 180) <= 45)])
         for name, a in (('north', 0), ('east', 90), ('south', 180), ('west', 270))}
lift = surf - dem
v = lift[inside & np.isfinite(lift)]
# flat nodes inside the outline: single returns over 6 m, within 0.5 m (as lost_deck_flat.py)
meta = json.loads((W / 'data/raw/ept/ept.json').read_text())
eb = meta['bounds']
to = Transformer.from_crs(4326, 3857, always_xy=True)
back = Transformer.from_crs(3857, 4326, always_xy=True)
bx0, bz0, bx1, bz1 = shape.bounds
x0, y0 = to.transform(LON0 + math.degrees(bx0 / (R * K)), LAT0 - math.degrees(bz1 / R))
x1, y1 = to.transform(LON0 + math.degrees(bx1 / (R * K)), LAT0 - math.degrees(bz0 / R))
total = np.zeros(rows * cols, np.int64)
ks, hs = [], []
for f in sorted((W / 'data/raw/ept').glob('d-*.laz')):
    d, ex, ey, _ = map(int, f.stem[2:].split('-'))
    s = (eb[3] - eb[0]) / 2 ** d
    nx, ny = eb[0] + ex * s, eb[1] + ey * s
    if nx > x1 or nx + s < x0 or ny > y1 or ny + s < y0:
        continue
    las = laspy.read(io.BytesIO(f.read_bytes()))
    m = (las.x >= x0) & (las.x <= x1) & (las.y >= y0) & (las.y <= y1) & ~np.isin(np.asarray(las.classification), [7, 18])
    if not m.any():
        continue
    lon, lat = back.transform(np.asarray(las.x)[m], np.asarray(las.y)[m])
    j = np.round(((np.asarray(lon) - LON0) * math.radians(1) * R * K - minx) / 5).astype(int)
    r = np.round((-(np.asarray(lat) - LAT0) * math.radians(1) * R - minz) / 5).astype(int)
    k = r * cols + j
    np.add.at(total, k, 1)
    h = np.asarray(las.z)[m]
    high = (np.asarray(las.number_of_returns)[m] == 1) & (h - dem.ravel()[k] > 6)
    ks.append(k[high])
    hs.append(h[high])
k, h = np.concatenate(ks), np.concatenate(hs)
levels = []
for node in np.flatnonzero(inside.ravel()):
    v_ = h[k == node]
    if v_.size >= 4 and v_.size >= .8 * total[node] and np.percentile(v_, 90) - np.percentile(v_, 10) < .5:
        levels.append(float(np.median(v_) - dem.ravel()[node]))
hist, edges = np.histogram(levels, bins=[6, 8, 10, 12, 15, 20, 25, 30, 45])
out = dict(areaM2=round(shape.area), dem=stats(dem[inside]), streetRing15m=stats(dem[ring]), sides=sides,
           surfaceOverDem=dict(nodes=int(v.size), over6=int((v > 6).sum()), median=round(float(np.median(v)), 1),
                               p90=round(float(np.percentile(v, 90)), 1)),
           flatNodesOver6=dict(nodes=len(levels), heightHistogram={f'{int(a)}-{int(b)} m': int(c) for a, b, c in zip(edges[:-1], edges[1:], hist)}))
OUT.write_text(json.dumps(out, indent=1) + '\n')
print(json.dumps(out, indent=1))
