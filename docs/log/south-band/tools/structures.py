"""Road and rail risk inventory for the proposed rows: bridges, banks, level crossings, covered ways.

Bridges come from OSM, with the lidar deck height at each (lost_deck_sites.py `structures`). Banks
are runs of 5 m ground nodes steeper than 0.35 (1.75 m between neighbours) with 3 m or more of
relief, within 45 m of a motorway way or 30 m of a railway; "diagonal" is the share of their nodes
whose slope runs 20-70 degrees off the grid axes, where a 5 m lattice draws a saw tooth.

  python -I structures.py REPO OSM_DIR SCAN_GROUND_DIR SITES.json OUT.json

OSM_DIR holds the row snapshots plus the archived south-band one, so seam structures are whole.
SCAN_GROUND_DIR is a ground bake covering the rows and the seam (z 900..3100 was used).
"""
import gzip
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage
from shapely.geometry import LineString, Point, box

REPO, OSM, GROUND, SITES, OUT = (Path(a).resolve() for a in sys.argv[1:6])
sys.path[:0] = [str(REPO / 'pipeline' / 'scripts'), str(REPO / 'docs/log/south-band/tools')]
from rows import ROWS, X  # noqa: E402
from vignette import project  # noqa: E402

Z0, Z1 = min(a for a, _ in ROWS.values()), max(b for _, b in ROWS.values())
BAND = box(X[0], Z0, X[1], Z1)
NEAR = box(X[0], Z0 - 100, X[1], Z1 + 320)  # structures at the seams and just past the south edge
nodes, ways = {}, {}
for f in sorted(OSM.glob('*.gz')):
    for e in json.loads(gzip.decompress(f.read_bytes()))['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = (project(e['lon'], e['lat']), e.get('tags', {}))
        elif e['type'] == 'way':
            ways[e['id']] = e
lines = {}
for i, w in ways.items():
    t = w.get('tags', {})
    pts = [nodes[n][0] for n in w['nodes'] if n in nodes]
    if len(pts) > 1 and ('highway' in t or t.get('railway') in ('rail', 'subway')):
        lines[i] = (LineString(pts), t)


def layer(t):
    value = t.get('layer', '1' if t.get('bridge', 'no') != 'no' else '0')
    return int(value) if value.lstrip('-').isdigit() else 0


def label(t):
    return t.get('name') or t.get('highway') or 'rail'


heights = {s['way']: s for s in json.loads(SITES.read_text())['structures']}
bridges = []
for i, (g, t) in lines.items():
    if t.get('bridge', 'no') == 'no' or not g.intersects(NEAR):
        continue
    under = sorted({label(u) for j, (h, u) in lines.items() if j != i and g.crosses(h) and layer(u) < layer(t)
                    and u.get('highway') not in ('footway', 'steps', 'path')})
    x0, z0, x1, z1 = g.bounds
    s = heights.get(i, {})
    bridges.append(dict(way=i, kind=t.get('highway') or 'rail', name=label(t), layer=layer(t), lengthM=round(g.length),
                        x=[round(x0), round(x1)], z=[round(z0), round(z1)], inBand=g.intersects(BAND),
                        crossesSeams=[z for z in sorted({a for a, _ in ROWS.values()} | {Z1}) if z0 < z < z1],
                        over=under, liftMaxM=s.get('liftMax'), liftMedianM=s.get('liftMedian'), deckNavdMaxM=s.get('deckNavdMax')))
bridges.sort(key=lambda b: (b['z'][0], b['x'][0]))
# Decks over decks: two bridge ways that cross in plan.
over_decks = []
ids = [s['way'] for s in bridges if s['kind'] not in ('footway', 'path', 'steps', 'cycleway')]
for k, i in enumerate(ids):
    for j in ids[k + 1:]:
        (g, t), (h, u) = lines[i], lines[j]
        if g.crosses(h):
            hit = g.intersection(h)
            p = hit.centroid
            if not BAND.covers(p):
                continue
            upper, lower = (i, j) if layer(t) >= layer(u) else (j, i)
            over_decks.append(dict(upper=upper, lower=lower, layers=[layer(lines[upper][1]), layer(lines[lower][1])],
                                   x=round(p.x), z=round(p.y)))

m = json.loads((GROUND / 'ground.json').read_text())
b = m['bounds']
H = np.fromfile(GROUND / 'ground.i16', '<i2').reshape(m['rows'], m['cols']) * 0.1
xs, zs = b['minX'] + np.arange(m['cols']) * 5, b['minZ'] + np.arange(m['rows']) * 5
X_, Z_ = np.meshgrid(xs, zs)


def near(pred, d):
    mask = np.zeros(H.shape, bool)
    for w in ways.values():
        if not pred(w.get('tags', {})):
            continue
        pts = [nodes[n][0] for n in w['nodes'] if n in nodes]
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            j0, j1 = max(int((min(ax, bx) - d - b['minX']) // 5), 0), min(int((max(ax, bx) + d - b['minX']) // 5) + 2, m['cols'])
            r0, r1 = max(int((min(az, bz) - d - b['minZ']) // 5), 0), min(int((max(az, bz) + d - b['minZ']) // 5) + 2, m['rows'])
            if j1 <= j0 or r1 <= r0:
                continue
            px, pz = X_[r0:r1, j0:j1], Z_[r0:r1, j0:j1]
            dx, dz = bx - ax, bz - az
            s = np.clip(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz or 1), 0, 1)
            mask[r0:r1, j0:j1] |= np.hypot(ax + s * dx - px, az + s * dz - pz) < d
    return mask


motorway = near(lambda t: t.get('highway') in ('motorway', 'motorway_link'), 45)
rail = near(lambda t: t.get('railway') == 'rail', 30) & ~motorway
gz_, gx = np.gradient(H, 5)
steep = np.hypot(gx, gz_) > 0.35
banks = []
for kind, mask in (('motorway', motorway), ('rail', rail)):
    lab, n = ndimage.label(steep & mask, structure=np.ones((3, 3)))
    for k, sl in enumerate(ndimage.find_objects(lab), 1):
        pad = (slice(max(sl[0].start - 2, 0), sl[0].stop + 2), slice(max(sl[1].start - 2, 0), sl[1].stop + 2))
        part = lab[pad] == k
        if part.sum() < 16:
            continue
        near_ = ndimage.binary_dilation(part, iterations=2)
        relief = float(H[pad][near_].max() - H[pad][near_].min())
        rr, cc = np.nonzero(lab == k)
        if relief < 3 or zs[rr.max()] < Z0 or zs[rr.min()] >= Z1:
            continue
        angle = np.degrees(np.arctan2(np.abs(gz_[rr, cc]), np.abs(gx[rr, cc])))
        banks.append(dict(near=kind, areaM2=len(rr) * 25, x=[int(xs[cc.min()]), int(xs[cc.max()])], z=[int(zs[rr.min()]), int(zs[rr.max()])],
                          centre=[int(np.median(xs[cc])), int(np.median(zs[rr]))], reliefM=round(relief, 1),
                          diagonal=round(float(((angle > 20) & (angle < 70)).mean()), 2),
                          uphillBearing=int(round(math.degrees(math.atan2(gx[rr, cc].sum(), -gz_[rr, cc].sum())))) % 360,
                          nodes=[[int(xs[c]), int(zs[r])] for r, c in zip(rr, cc)]))
banks.sort(key=lambda s: -s['areaM2'] * s['reliefM'])
crossings = []
for n, ((x, z), t) in nodes.items():
    if t.get('railway') == 'level_crossing' and BAND.covers(Point(x, z)):
        streets = sorted({label(w['tags']) for w in ways.values() if 'highway' in w.get('tags', {}) and n in w['nodes']})
        crossings.append(dict(node=n, x=round(x), z=round(z), streets=streets))
covered = [dict(way=i, kind=t.get('highway') or 'rail', name=label(t), lengthM=round(g.length), x=round(g.centroid.x), z=round(g.centroid.y))
           for i, (g, t) in lines.items() if g.intersects(BAND) and (t.get('tunnel', 'no') != 'no' or t.get('covered') == 'yes')]
OUT.write_text(json.dumps(dict(bridges=bridges, deckOverDeck=over_decks, banks=banks, levelCrossings=sorted(crossings, key=lambda c: c['z']), covered=covered),
                          separators=(',', ':')) + '\n')
inside = [s for s in bridges if s['inBand']]
walk = [s for s in inside if s['kind'] in ('footway', 'path', 'steps', 'cycleway')]
print(f'{len(inside)} bridge ways in band ({len(walk)} walks, {sum(s["kind"] == "rail" for s in inside)} rail); seams crossed:',
      [(s['way'], s['name'], s['z'], s['crossesSeams']) for s in bridges if s['crossesSeams']])
for s in bridges:
    if s not in walk:
        print(s['way'], s['kind'], s['name'], 'L', s['layer'], s['x'], s['z'], 'in' if s['inBand'] else 'out', 'lift', s['liftMaxM'], s['over'])
for s in banks:
    print({k: v for k, v in s.items() if k != 'nodes'})
print(len(crossings), 'level-crossing nodes;', len(covered), 'covered ways')
for o in over_decks:
    print('deck over deck', o)
