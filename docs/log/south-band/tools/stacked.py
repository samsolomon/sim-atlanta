"""Stacked and split-level decks beyond a bridge crossing a bridge, and a camera for every structure.

Two lidar checks: 5 m nodes whose class-17 returns split into two levels (a gap of 3 m or more with
3 returns each side; a lower deck is only seen where the upper one leaves it open), and pairs of
bridge ways within 20 m of each other whose decks differ by 1.5 m or more where they run closest.
Then one City camera (x, z, bearing, tilt, distance) for each bridge way in the band, each bank and
each level crossing, at-grade ramp chain and motorway merge or diverge: bridges are viewed square to
their axis, banks looking uphill, ramps and gores along the direction of travel. Merges and diverges
are read from OSM way direction.

  python -I stacked.py REPO OSM_DIR SURFACE.npz STRUCTURES.json OUT.json CAMERAS.md
"""
import gzip
import io
import json
import math
import sys
from pathlib import Path

import laspy
import numpy as np
from pyproj import Transformer
from scipy import ndimage
from shapely.geometry import LineString, box

REPO, OSM, SURF, STRUCTURES, OUT, CAMERAS = (Path(a).resolve() for a in sys.argv[1:7])
sys.path[:0] = [str(REPO / 'pipeline' / 'scripts'), str(REPO / 'docs/log/south-band/tools')]
from rows import ROWS, X  # noqa: E402
from vignette import K, LAT0, LON0, R, project  # noqa: E402

Z0, Z1 = min(a for a, _ in ROWS.values()), max(b for _, b in ROWS.values())
s = json.loads(STRUCTURES.read_text())
nodes, ways = {}, {}
for f in sorted(OSM.glob('*.gz')):
    for e in json.loads(gzip.decompress(f.read_bytes()))['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = project(e['lon'], e['lat'])
        elif e['type'] == 'way':
            ways[e['id']] = e
z = np.load(SURF)
surf, dem = z['surf'], z['dem']
minx, maxx, minz, maxz = z['bounds']
rows, cols = dem.shape
walk = ('footway', 'path', 'steps', 'cycleway')
bridges = [b for b in s['bridges'] if b['inBand']]
lines = {b['way']: LineString([nodes[n] for n in ways[b['way']]['nodes'] if n in nodes]) for b in bridges}

# side by side at different levels
band = box(X[0], Z0, X[1], Z1)
road = [b for b in bridges if b['kind'] not in walk]
beside = []
for k, a in enumerate(road):
    for b in road[k + 1:]:
        g, h = lines[a['way']], lines[b['way']]
        if g.distance(h) > 20 or g.crosses(h):
            continue
        diffs = []
        for d in np.arange(0, g.length + 1, 5):
            p = g.interpolate(d)
            q = h.interpolate(h.project(p))
            if p.distance(q) > 20 or p.distance(q) < 6 or not band.covers(p):
                continue
            vals = []
            for pt in (p, q):
                r, c = int(round((pt.y - minz) / 5)), int(round((pt.x - minx) / 5))
                if 0 <= r < rows and 0 <= c < cols and np.isfinite(surf[r, c]) and surf[r, c] - dem[r, c] > 3:
                    vals.append(surf[r, c])
            if len(vals) == 2:
                diffs.append((abs(vals[0] - vals[1]), p.x, p.y))
        if diffs:
            m = max(diffs)
            if m[0] >= 1.5:
                beside.append(dict(ways=[a['way'], b['way']], differenceM=round(float(m[0]), 1), x=round(m[1]), z=round(m[2])))

# nodes with two class-17 levels
meta = json.loads((REPO / 'data/raw/ept/ept.json').read_text())
eb = meta['bounds']
to = Transformer.from_crs(4326, 3857, always_xy=True)
back = Transformer.from_crs(3857, 4326, always_xy=True)
x0, y0 = to.transform(LON0 + math.degrees(X[0] / (R * K)), LAT0 - math.degrees(Z1 / R))
x1, y1 = to.transform(LON0 + math.degrees(X[1] / (R * K)), LAT0 - math.degrees(Z0 / R))
ks, hs = [], []
for f in sorted((REPO / 'data/raw/ept').glob('d-*.laz')):
    d, ex, ey, _ = map(int, f.stem[2:].split('-'))
    size = (eb[3] - eb[0]) / 2 ** d
    nx, ny = eb[0] + ex * size, eb[1] + ey * size
    if nx > x1 or nx + size < x0 or ny > y1 or ny + size < y0:
        continue
    las = laspy.read(io.BytesIO(f.read_bytes()))
    m = (las.x >= x0) & (las.x <= x1) & (las.y >= y0) & (las.y <= y1) & (np.asarray(las.classification) == 17)
    if not m.any():
        continue
    lon, lat = back.transform(np.asarray(las.x)[m], np.asarray(las.y)[m])
    j = np.round(((np.asarray(lon) - LON0) * math.radians(1) * R * K - minx) / 5).astype(int)
    r = np.round((-(np.asarray(lat) - LAT0) * math.radians(1) * R - minz) / 5).astype(int)
    ks.append(r * cols + j)
    hs.append(np.asarray(las.z)[m])
k, h = np.concatenate(ks), np.concatenate(hs)
order = np.lexsort((h, k))
k, h = k[order], h[order]
two = np.zeros(rows * cols, bool)
gap = np.zeros(rows * cols)
starts = np.r_[0, np.flatnonzero(np.diff(k)) + 1, len(k)]
for a, c in zip(starts[:-1], starts[1:]):
    v = h[a:c]
    if len(v) >= 6:
        d = np.diff(v)
        i = int(np.argmax(d[2:len(v) - 3])) + 2
        if d[i] >= 3:
            two[k[a]] = True
            gap[k[a]] = d[i]
two, gap = two.reshape(rows, cols), gap.reshape(rows, cols)
lab, n = ndimage.label(two, structure=np.ones((3, 3)))
levels = []
for i in range(1, n + 1):
    rr, cc = np.nonzero(lab == i)
    if len(rr) >= 2:
        levels.append(dict(nodes=len(rr), x=int(minx + 5 * np.median(cc)), z=int(minz + 5 * np.median(rr)),
                           gapMedianM=round(float(np.median(gap[rr, cc])), 1)))
levels.sort(key=lambda a: -a['nodes'])

# cameras
cams = []
for b in bridges:
    g = lines[b['way']]
    piece = g.intersection(band)
    if piece.geom_type != 'LineString':
        piece = max(piece.geoms, key=lambda p: p.length)
    mid = piece.interpolate(.5, normalized=True)
    (ax, az), (bx, bz) = piece.coords[0], piece.coords[-1]
    axis = math.degrees(math.atan2(bx - ax, -(bz - az))) % 180
    dist = int(min(max(piece.length * .9, 150), 450))
    cams.append(dict(kind='walk bridge' if b['kind'] in walk else 'rail bridge' if b['kind'] in ('rail', 'subway') else 'road bridge',
                     id=f'way {b["way"]}', name=b['name'], cam=[round(mid.x), round(mid.y), int(round(axis + 90)) % 360, 62, dist],
                     liftM=b['liftMaxM'], over=b['over']))
for i, bank in enumerate(sorted(s['banks'], key=lambda a: (a['z'][0], a['x'][0])), 1):
    cx, cz = bank['centre']
    nx_, nz_ = min(bank['nodes'], key=lambda p: (p[0] - cx) ** 2 + (p[1] - cz) ** 2)
    cz2 = min(max(nz_, Z0), Z1)
    dist = int(min(max(math.hypot(bank['x'][1] - bank['x'][0], bank['z'][1] - bank['z'][0]) * 1.3, 160), 420))
    cams.append(dict(kind='bank', id=f'bank {i}', name=f'{bank["near"]} bank, {bank["reliefM"]} m, {bank["areaM2"]} m2, diagonal {bank["diagonal"]}',
                     cam=[nx_, cz2, bank['uphillBearing'], 62, dist]))
groups = []
for c in s['levelCrossings']:
    for g_ in groups:
        if math.hypot(c['x'] - g_[0]['x'], c['z'] - g_[0]['z']) < 60:
            g_.append(c)
            break
    else:
        groups.append([c])
for g_ in groups:
    x = round(sum(c['x'] for c in g_) / len(g_))
    zz = round(sum(c['z'] for c in g_) / len(g_))
    streets = sorted({t for c in g_ for t in c['streets']})
    cams.append(dict(kind='level crossing', id='node ' + str(g_[0]['node']), name=f'{", ".join(streets)} ({len(g_)} track nodes)', cam=[x, zz, 20, 60, 170]))
# ramps at grade (link ways that are not bridges, chained end to end), and every merge and diverge
motor = {i: w for i, w in ways.items() if w.get('tags', {}).get('highway') in ('motorway', 'motorway_link')}


def inside(n):
    return n in nodes and X[0] <= nodes[n][0] <= X[1] and Z0 <= nodes[n][1] <= Z1


grade = {i: w for i, w in motor.items() if w['tags']['highway'] == 'motorway_link' and w['tags'].get('bridge', 'no') == 'no'
         and any(inside(n) for n in w['nodes'])}
starts_at, ends_at = {}, {}
for i, w in motor.items():
    starts_at.setdefault(w['nodes'][0], []).append(i)
    ends_at.setdefault(w['nodes'][-1], []).append(i)


def follows(i):
    """The one at-grade link that continues way i with nothing else joining or leaving, or None."""
    n = motor[i]['nodes'][-1]
    nxt = starts_at.get(n, [])
    through = sum(n in w['nodes'][1:-1] for w in motor.values())
    return nxt[0] if len(nxt) == 1 and len(ends_at[n]) == 1 and not through and nxt[0] in grade else None


followed = {follows(i) for i in grade} - {None}
done, chains = set(), []
for i in sorted(grade, key=lambda i: (i in followed, i)):  # chain heads first
    chain = []
    while i is not None and i not in done:
        chain.append(i)
        done.add(i)
        i = follows(i)
    if chain:
        chains.append(chain)


def lanes(i):
    return f'{i} ({motor[i]["tags"].get("lanes", "?")} lanes)'


for chain in chains:
    pts = [nodes[n] for i in chain for n in motor[i]['nodes'] if n in nodes]
    piece = LineString(pts).intersection(band)
    if piece.geom_type != 'LineString':
        piece = max(piece.geoms, key=lambda p: p.length)
    mid = piece.interpolate(.5, normalized=True)
    a, b = piece.interpolate(.4, normalized=True), piece.interpolate(.6, normalized=True)
    heading = int(round(math.degrees(math.atan2(b.x - a.x, -(b.y - a.y))))) % 360  # looking along the direction of travel
    cams.append(dict(kind='ramp at grade', id='way ' + ' + '.join(map(str, chain)),
                     name=f'{round(piece.length)} m in band; ' + ', '.join(lanes(i) for i in chain),
                     cam=[round(mid.x), round(mid.y), heading, 55, int(min(max(piece.length * .9, 150), 450))]))
for n in sorted({n for w in motor.values() for n in w['nodes'] if inside(n)}, key=lambda n: (nodes[n][1], nodes[n][0])):
    coming, going = [], []
    for i, w in motor.items():
        for k, m_ in enumerate(w['nodes']):
            if m_ == n:
                if k > 0:
                    coming.append(i)
                if k < len(w['nodes']) - 1:
                    going.append(i)
    if len(coming) < 2 and len(going) < 2:
        continue
    kind = 'merge and diverge' if len(coming) > 1 and len(going) > 1 else 'diverge' if len(going) > 1 else 'merge'
    w = motor[(coming or going)[0]]
    k = w['nodes'].index(n)
    p, q = nodes[w['nodes'][max(k - 1, 0)]], nodes[w['nodes'][min(k + 1, len(w['nodes']) - 1)]]
    heading = int(round(math.degrees(math.atan2(q[0] - p[0], -(q[1] - p[1]))))) % 360
    cams.append(dict(kind=kind, id=f'node {n}', name='in ' + ', '.join(map(lanes, coming)) + '; out ' + ', '.join(map(lanes, going)),
                     cam=[round(nodes[n][0]), round(nodes[n][1]), heading, 55, 160]))
OUT.write_text(json.dumps(dict(besideAtDifferentLevels=beside, twoLevelNodes=levels, cameras=cams), separators=(',', ':')) + '\n')
text = ['# South band: a camera for every road and rail structure', '',
        'Generated by [`tools/stacked.py`](tools/stacked.py). Open as `/?view=city&cam=x,z,bearing,tilt,distance`.',
        '**Unverified:** City clamps its view to today\'s board (south edge z = 1100). Bridges are viewed square',
        'to their axis from one side; try the opposite bearing if something blocks the view. Ramps, merges and',
        'diverges look along the direction of travel (OSM way order); lane counts are OSM `lanes` tags.', '',
        'Heights are the highest lidar surface within 3 m of the way: under another deck they are the upper',
        'deck\'s. Do not profile from them.', '',
        '| Kind | Source | What | Lidar height over DEM, m | Camera |', '|---|---|---|---:|---|']
for c in cams:
    what = c['name'] + (f' over {", ".join(c["over"])}' if c.get('over') else '')
    text.append(f'| {c["kind"]} | {c["id"]} | {what} | {c.get("liftM") if c.get("liftM") is not None else ""} | `{",".join(map(str, c["cam"]))}` |')
CAMERAS.write_text('\n'.join(text) + '\n')
print('beside at different levels', beside)
print('two-level class-17 node groups', len(levels), levels[:14])
print(len(cams), 'cameras', {kind: sum(c['kind'] == kind for c in cams) for kind in sorted({c['kind'] for c in cams})})
