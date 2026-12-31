"""Add a support where the kit leaves a gap of more than one span with room for one: at bridge joints, and where a ramp joins.

    python i85_bents.py IN.supports.json KIT-piers.json     # rewrites KIT-piers.json

IN.supports.json is mainline.py's second file and KIT-piers.json the study's column output. Each new support copies the
nearest kit support on the same road: same cap and columns, turned and lifted to its own place, feet in its own ground.
"""
import json
import sys
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point

# Where mainline.study.ts finds the gaps (JOINTS there): road, and the spot to start looking from.
# The last one, by the merge, also carries the short bridge 38985087.
JOINTS = (('nb', 2527, -6811), ('sb', 3205, -7695), ('sb', 2714, -7170), ('sb', 2519, -6836), ('nb', 3186, -7661))
SEARCH, ROOM, TALL = 15, 1.0, 2.5     # metres along the road, beside a lane below, and least column height


def main(source, piers):
    patch = json.loads(Path(source).read_text())
    ways, patch = patch['ways'], patch['patches']['supports']
    m, grid = patch['manifest'], np.array(patch['heights'])
    grid = grid.reshape(m['rows'], m['cols'])*m['scaleM']+m['offsetM']

    def ground(x, z):
        u, v = (x-m['bounds']['minX'])/m['stepM'], (z-m['bounds']['minZ'])/m['stepM']
        return grid[int(v):int(v)+2, int(u):int(u)+2].min()

    runs = {}
    for r in patch['roads']:
        if 'run' in r:
            runs.setdefault(r['run'], []).extend([*p, h] for p, h in zip(r['pts'], r['deckNavd88M']))
    below = [(LineString(r['pts']), (ways[str(r['way'])]['lanes']*3.55/2+1.2 if str(r['way']) in ways else 7)) for r in patch['roads'] if 'run' not in r]
    boxes = [np.array(b) for b in json.loads(Path(piers).read_text())]
    wide = lambda b: np.hypot(b[0], b[2])
    caps = [b for b in boxes if wide(b) > 3]
    new = []
    for run, x, z in JOINTS:
        pts = np.array(runs[run])
        pts = pts[np.r_[True, np.hypot(*np.diff(pts[:, :2], axis=0).T) > 1e-6]]
        line = LineString(pts[:, :2])
        along = np.r_[0, np.cumsum(np.hypot(*np.diff(pts[:, :2], axis=0).T))]
        level = lambda s: float(np.interp(s, along, pts[:, 2]))-323.8
        mine = [b for b in caps if line.distance(Point(b[12], b[14])) < 1]
        cap = min(mine, key=lambda b: np.hypot(b[12]-x, b[14]-z))
        own = line.project(Point(cap[12], cap[14]))
        feet = [b for b in boxes if wide(b) < 3 and abs(b[13]+b[5]/2-cap[13]+cap[5]/2) < .01 and np.hypot(b[12]-cap[12], b[14]-cap[14]) < wide(cap)/2]
        side = np.array([cap[0], cap[2]])/wide(cap)
        across = [float((np.array([b[12], b[14]])-(cap[12], cap[14]))@side) for b in feet]
        start = line.project(Point(x, z))
        for s in sorted(np.arange(start-SEARCH, start+SEARCH+1), key=lambda s: abs(s-start)):
            p, a, b = (np.array(line.interpolate(q).coords[0]) for q in (s, s-1, s+1))
            way = (b-a)/np.hypot(*(b-a))
            turn = np.array([way[1], -way[0]])
            turn = turn if turn@side > 0 else -turn
            top = cap[13]-cap[5]/2+level(s)-level(own)
            spots = [p+turn*o for o in across]
            if all(top+323.8-ground(*q) > TALL and all(l.distance(Point(q)) > half+ROOM for l, half in below) for q in spots):
                break
        else:
            raise ValueError(f'No room for a support near {x}, {z}')

        def moved(b, q, y, tall):
            out = b.copy()
            deep = np.hypot(b[8], b[10])*np.sign(b[8:11:2]@way or 1)
            out[[0, 2]], out[[8, 10]], out[5] = turn*wide(b)*np.sign(b[0:3:2]@turn), way*deep, tall
            out[12:15] = q[0], y, q[1]
            return out
        new.append(moved(cap, p, top+cap[5]/2, cap[5]))
        for b, q in zip(feet, spots):
            foot = ground(*q)-323.8-.3
            new.append(moved(b, q, (top+foot)/2, top-foot))
        print(run, 'support at', p.round(1).tolist(), len(feet), 'columns')
    # On the southern viaduct the corrected ground admits more bents. Use two
    # outer feet wherever both are clear, keeping every cap and its station.
    # A blocked outer foot still needs the kit's centre column.
    supports = boxes+new
    omit = set()
    for beam in supports:
        if wide(beam) <= 3 or not -6900 < beam[14] < -6500:
            continue
        feet = [b for b in supports if wide(b) < 3 and
                abs(b[13]+b[5]/2-beam[13]+beam[5]/2) < .01 and
                np.hypot(b[12]-beam[12], b[14]-beam[14]) < wide(beam)/2]
        if len(feet) == 3:
            middle, = [b for b in feet if np.hypot(b[12]-beam[12], b[14]-beam[14]) < .01]
            omit.add((middle[12], middle[14]))
            print('two outer feet, omit centre at', middle[[12, 14]].round(3).tolist())
    Path(piers).write_text(json.dumps([b.round(3).tolist() for b in supports
                                      if wide(b) > 3 or (b[12], b[14]) not in omit]))


if __name__ == '__main__':
    main(*sys.argv[1:])
