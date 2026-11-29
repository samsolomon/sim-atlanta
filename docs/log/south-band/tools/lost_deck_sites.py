"""South band lost-deck sites: lidar surface over 6 m above the DEM, split into mapped bridges and
other ground.

The threshold, footprint mask and 200 m2 minimum follow pipeline/scripts/lost_deck.py `sites`
(branch samsolomon/gulch-undercroft, cca4f2ffd). New here: footprints come from OSM and Overture for
the band, and nodes under a mapped OSM bridge way are listed apart, because City draws those as
decks. Each other site reports its class mix and whether it meets grade (a ground node within 10 m
of it standing within 1.5 m of its surface), which tells a lost deck from a roof no footprint covers.

  python -I lost_deck_sites.py REPO SURFACE.npz OSM_DIR OVERTURE_RINGS.json OUT.json
"""
import gzip
import json
import sys
from pathlib import Path

import numpy as np
from matplotlib.path import Path as MP
from scipy import ndimage

REPO, SURF, OSM, OVERTURE, OUT = (Path(a).resolve() for a in sys.argv[1:6])
sys.path.insert(0, str(REPO / 'pipeline' / 'scripts'))
from vignette import project  # noqa: E402

LIFT, MIN_NODES = 6.0, 8
HALF = {'motorway': 11, 'motorway_link': 7, 'trunk': 9, 'primary': 9, 'secondary': 10, 'tertiary': 9,
        'residential': 7, 'unclassified': 7, 'service': 5, 'footway': 4, 'path': 4, 'steps': 4,
        'cycleway': 4, 'pedestrian': 6, 'rail': 6, 'subway': 7}  # metres; inferred half widths

nodes, ways = {}, {}
for f in sorted(OSM.glob('*.gz')):
    for e in json.loads(gzip.decompress(f.read_bytes()))['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = project(e['lon'], e['lat'])
        elif e['type'] == 'way':
            ways[e['id']] = e
z = np.load(SURF)
surf, dem, count = z['surf'], z['dem'], z['count']
minx, maxx, minz, maxz = z['bounds']
R, C = dem.shape
xs, zs = minx + np.arange(C) * 5, minz + np.arange(R) * 5
X, Z = np.meshgrid(xs, zs)


def window(x0, x1, z0, z1):
    j0, j1 = max(int((x0 - minx) // 5), 0), min(int((x1 - minx) // 5) + 2, C)
    r0, r1 = max(int((z0 - minz) // 5), 0), min(int((z1 - minz) // 5) + 2, R)
    return (slice(r0, r1), slice(j0, j1)) if r1 > r0 and j1 > j0 else None


def fill(mask, ring):
    ring = np.asarray(ring)
    if len(ring) < 3:
        return
    s = window(ring[:, 0].min(), ring[:, 0].max(), ring[:, 1].min(), ring[:, 1].max())
    if s:
        P = np.c_[X[s].ravel(), Z[s].ravel()]
        mask[s] |= MP(ring).contains_points(P).reshape(X[s].shape)


def corridor(pts, half):
    mask = np.zeros(dem.shape, bool)
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        s = window(min(ax, bx) - half, max(ax, bx) + half, min(az, bz) - half, max(az, bz) + half)
        if not s:
            continue
        dx, dz = bx - ax, bz - az
        t = np.clip(((X[s] - ax) * dx + (Z[s] - az) * dz) / (dx * dx + dz * dz or 1), 0, 1)
        mask[s] |= np.hypot(ax + t * dx - X[s], az + t * dz - Z[s]) < half
    return mask


bld = np.zeros(dem.shape, bool)
for w in ways.values():
    if w.get('tags', {}).get('building', 'no') != 'no':
        fill(bld, [nodes[i] for i in w['nodes'] if i in nodes])
for rings in json.loads(OVERTURE.read_text()):
    for ring in rings:
        fill(bld, ring)

lift = surf - dem
bridge = np.zeros(dem.shape, bool)
structures = []
for i, w in ways.items():
    t = w.get('tags', {})
    kind = t.get('highway') or t.get('railway')
    pts = [nodes[n] for n in w['nodes'] if n in nodes]
    if t.get('man_made') == 'bridge':
        fill(bridge, pts)
    if t.get('bridge', 'no') == 'no' or kind not in HALF or len(pts) < 2:
        continue
    half = HALF[kind]
    bridge |= corridor(pts, half + 2.5)
    core = corridor(pts, 3.0) & np.isfinite(lift)
    if core.sum() < 2:
        continue
    v = lift[core]
    structures.append(dict(way=i, kind=kind, name=t.get('name'), nodes=int(core.sum()),
                           over6=int((v > LIFT).sum()), liftMedian=round(float(np.median(v)), 1),
                           liftMax=round(float(v.max()), 1), deckNavdMax=round(float(surf[core].max()), 1),
                           x=int(np.median(X[core])), z=int(np.median(Z[core]))))

lost = np.isfinite(lift) & (lift > LIFT) & ~bld
ground = (count[0] >= 4) & np.isfinite(surf) & (np.abs(surf - dem) < 1.0)


def sites(mask):
    lab, n = ndimage.label(mask)
    out = []
    for k, sl in enumerate(ndimage.find_objects(lab), 1):
        m = lab == k
        ii, jj = np.nonzero(m)
        if len(ii) < MIN_NODES:
            continue
        ring = ndimage.binary_dilation(m, iterations=2) & ~m
        meets = ring & ground
        # nodes of exposed ground beside the site that stand level with its surface
        level = 0
        for r, c in zip(*np.nonzero(meets)):
            w = (slice(max(r - 2, 0), r + 3), slice(max(c - 2, 0), c + 3))
            if m[w].any() and np.abs(surf[w][m[w]] - dem[r, c]).min() < 1.5:
                level += 1
        mix = count[:, ii, jj].sum(1)
        out.append(dict(area=len(ii) * 25, x=[int(xs[jj.min()]), int(xs[jj.max()])],
                        z=[int(zs[ii.min()]), int(zs[ii.max()])],
                        centre=[int(np.median(xs[jj])), int(np.median(zs[ii]))],
                        liftMedian=round(float(np.median(lift[m])), 1), liftMax=round(float(lift[m].max()), 1),
                        class2=round(float(mix[0] / mix.sum()), 2), class6=round(float(mix[1] / mix.sum()), 2),
                        class17=round(float(mix[2] / mix.sum()), 2), levelEdgeNodes=int(level),
                        nodes=(ii * C + jj).tolist()))  # row-major on the scan grid
    return sorted(out, key=lambda s: -s['area'])


other = sites(lost & ~bridge)
onbridge = sites(lost & bridge)
# inside footprints, for the stadium and other large structures (not lost ground; modelling input)
inside = {}
for name, box in dict(stadium=(83, 325, 1916, 2170), convocation=(232, 308, 1221, 1306)).items():
    s = window(*box)
    v = lift[s][np.isfinite(lift[s])]
    inside[name] = dict(nodes=int(v.size), over6=int((v > LIFT).sum()), liftMedian=round(float(np.median(v)), 1),
                        liftP90=round(float(np.percentile(v, 90)), 1))
row = lambda a, b: (Z >= a) & (Z < b)
summary = {f'{a}-{b}': dict(lostHa=round(float((lost & row(a, b)).sum() * 25 / 1e4), 2),
                            onBridgeHa=round(float((lost & bridge & row(a, b)).sum() * 25 / 1e4), 2),
                            otherHa=round(float((lost & ~bridge & row(a, b)).sum() * 25 / 1e4), 2),
                            noSurface=int((~np.isfinite(surf) & row(a, b) & ~bld).sum()))
           for a, b in ((900, 1100), (1100, 1500), (1500, 2300), (2300, 2700), (2700, 3101))}
OUT.write_text(json.dumps(dict(summary=summary, other=other, onBridge=onbridge,
                               structures=sorted(structures, key=lambda s: (s['z'], s['x'])), inside=inside), separators=(',', ':')) + '\n')
print(json.dumps(summary), json.dumps(inside))
print('other sites', len(other), ' bridge sites', len(onbridge))
for s in other[:30]:
    print(' ', s)
