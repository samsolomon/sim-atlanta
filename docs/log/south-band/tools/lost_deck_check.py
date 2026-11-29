"""What each lost-deck candidate is made of, from the cached lidar tiles.

For every site in lost_deck_sites.py's output this reads the same EPT tiles and reports, inside the
site's nodes: the class histogram of all returns (not only 2, 6 and 17), the share of multi-return
pulses among the high class-6/17 returns and the median height spread within a node. A hard deck or
roof answers one return per pulse and is flat inside a node; tree canopy answers several and is rough.

  python -I lost_deck_check.py REPO SURFACE.npz SITES.json OUT.json
"""
import io
import json
import math
import sys
from pathlib import Path

import numpy as np

REPO, SURF, SITES, OUT = (Path(a).resolve() for a in sys.argv[1:5])
sys.path.insert(0, str(REPO / 'pipeline' / 'scripts'))
import laspy  # noqa: E402
from pyproj import Transformer  # noqa: E402
from scipy import ndimage  # noqa: E402
from vignette import K, LAT0, LON0, R  # noqa: E402

z = np.load(SURF)
surf, dem = z['surf'], z['dem']
minx, maxx, minz, maxz = z['bounds']
rows, cols = dem.shape
d = json.loads(SITES.read_text())
lost = np.isfinite(surf) & (surf - dem > 6)
lab, _ = ndimage.label(lost)
# a site is found again by its bounding box among the lost nodes; label nodes with the site index
site_of = np.full(dem.shape, -1)
sites = d['other'] + d['onBridge']
for k, s in enumerate(sites):
    j0, j1 = int((s['x'][0] - minx) // 5), int((s['x'][1] - minx) // 5) + 1
    r0, r1 = int((s['z'][0] - minz) // 5), int((s['z'][1] - minz) // 5) + 1
    window = np.zeros(dem.shape, bool)
    window[r0:r1, j0:j1] = True
    ids = lab[window & lost]
    if ids.size:
        top = np.bincount(ids).argmax()
        site_of[window & (lab == top)] = k

raw = sorted((REPO / 'data/raw/ept').glob('d-*.laz'))
meta = json.loads((REPO / 'data/raw/ept/ept.json').read_text())
eb = meta['bounds']
to3857 = Transformer.from_crs(4326, 3857, always_xy=True)
back = Transformer.from_crs(3857, 4326, always_xy=True)


def ll(x, zz):
    return LON0 + math.degrees(x / (R * K)), LAT0 - math.degrees(zz / R)


x0, y0 = to3857.transform(*ll(minx, maxz))
x1, y1 = to3857.transform(*ll(maxx, minz))
acc = [dict(classes={}, high=0, multi=0, z={}) for _ in sites]
for f in raw:
    depth, X, Y, _ = map(int, f.stem[2:].split('-'))
    size = (eb[3] - eb[0]) / 2 ** depth
    nx, ny = eb[0] + X * size, eb[1] + Y * size
    if nx > x1 or nx + size < x0 or ny > y1 or ny + size < y0:
        continue
    las = laspy.read(io.BytesIO(f.read_bytes()))
    m = (las.x >= x0) & (las.x <= x1) & (las.y >= y0) & (las.y <= y1)
    if not m.any():
        continue
    lon, lat = back.transform(np.asarray(las.x)[m], np.asarray(las.y)[m])
    x = (np.asarray(lon) - LON0) * math.radians(1) * R * K
    zz = -(np.asarray(lat) - LAT0) * math.radians(1) * R
    j = np.round((x - minx) / 5).astype(int)
    r = np.round((zz - minz) / 5).astype(int)
    ok = (r >= 0) & (r < rows) & (j >= 0) & (j < cols)
    k = np.full(len(j), -1)
    k[ok] = site_of[r[ok], j[ok]]
    if not (k >= 0).any():
        continue
    c = np.asarray(las.classification)[m]
    n = np.asarray(las.number_of_returns)[m]
    h = np.asarray(las.z)[m]
    node = r * cols + j
    for s in np.unique(k[k >= 0]):
        sel = k == s
        a = acc[s]
        for code, count in zip(*np.unique(c[sel], return_counts=True)):
            a['classes'][int(code)] = a['classes'].get(int(code), 0) + int(count)
        high = sel.copy()
        high[sel] = h[sel] - dem[r[sel], j[sel]] > 6
        high &= c != 7
        a['high'] += int(high.sum())
        a['multi'] += int((n[high] > 1).sum())
        hard = high & np.isin(c, (6, 17))
        for nd in np.unique(node[hard]):
            a['z'].setdefault(int(nd), []).extend(h[hard & (node == nd)].tolist())
out = []
for s, a in zip(sites, acc):
    spread = [float(np.percentile(v, 90) - np.percentile(v, 10)) for v in a['z'].values() if len(v) >= 4]
    total = sum(a['classes'].values())
    out.append(dict(centre=s['centre'], area=s['area'], liftMedian=s['liftMedian'], class6=s['class6'], class17=s['class17'],
                    levelEdgeNodes=s['levelEdgeNodes'], returns=total,
                    classShare={str(k): round(v / total, 3) for k, v in sorted(a['classes'].items())} if total else {},
                    multiReturnShare=round(a['multi'] / a['high'], 2) if a['high'] else None,
                    nodeSpreadM=round(float(np.median(spread)), 1) if spread else None))
def span(sel, key):
    v = [s[key] for s in sel if s[key] is not None]
    return (min(v), max(v)) if v else None


for s, site, src in zip(out, sites, ['other'] * len(d['other']) + ['onBridge'] * len(d['onBridge'])):
    s.update(list=src, x=site['x'], z=site['z'],
             hard=s['multiReturnShare'] is not None and s['multiReturnShare'] < 0.3 and (s['nodeSpreadM'] or 0) < 1)
OUT.write_text(json.dumps(out, separators=(',', ':')) + '\n')
for name in ('other', 'onBridge'):
    for zone, keep in (('north of z 1100', lambda s: s['z'][0] < 1100), ('z 1100-2700', lambda s: 1100 <= s['z'][0] < 2700),
                       ('z 2700-3100', lambda s: s['z'][0] >= 2700)):
        part = [s for s in out if s['list'] == name and keep(s)]
        for hard in (True, False):
            sel = [s for s in part if s['hard'] == hard]
            print(name, zone, 'hard' if hard else 'rough', len(sel), 'sites', sum(s['area'] for s in sel), 'm2',
                  'multi', span(sel, 'multiReturnShare'), 'spread', span(sel, 'nodeSpreadM'))
for s in out:
    if s['hard'] or s['class17'] >= .3 or (s['nodeSpreadM'] or 9) < 2:
        print(s['list'], s['hard'], s['x'], s['z'], s['centre'], s['area'], 'lift', s['liftMedian'], 'c6', s['class6'], 'c17', s['class17'], 'multi', s['multiReturnShare'], 'spread', s['nodeSpreadM'], s['classShare'])
