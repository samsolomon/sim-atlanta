"""Levels along both directions of GA 13 (Buford-Spring Connector) inside the strip, from the survey archive. Writes ga13.csv.

    python ga13.py ARCHIVE

As i85.py does it: bridges follow lidar class 17 and the rest class 2, smoothed over about 14 m. Two places differ.
Under I-85 the lidar sees only the deck above, so the levels interpolate between observations on either side.
On the northbound railroad bridge the class 17 returns include the parapet, so a wider spread is allowed.
Tier per row: m measured within 12 m, i interpolated.
"""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point

from i85 import SIGMA, STEP, chains
from register import track

HERE = Path(__file__).parent
WIDE = {'175629459'}          # spread up to 1.3 m
SHADOW = {'28686210': (110, 253), '964622427': (0, 119)}      # metres along these ways that lie under I-85 or its ramps


def main(folder):
    axes = json.loads((HERE/'axes.json').read_text())
    seen = defaultdict(dict)
    with (folder/'stations.csv').open() as f:
        for r in csv.DictReader(f):
            levels = json.loads(r['clusters'])
            if r['way'] in WIDE:
                levels = [[*q[:4], min(q[4], 1)] if q[4] <= 1.3 else q for q in levels]
            seen[r['way']][float(r['metres'])] = levels
    rows = []
    for run, keys in chains(axes, 'GA 13').items():
        known, at, points = [], 0, []
        for key in keys:
            line, bridge = LineString(axes[key]['pts']), axes[key]['tags'].get('bridge')
            a, b = SHADOW.get(key, (-1, -1))
            # Tracked on each side of the shadow by itself: the walk does not cross so long a gap.
            for some in ({s: q for s, q in seen[key].items() if s < a}, {s: q for s, q in seen[key].items() if s > b}):
                known += [(at+s, q[2]) for s, q in track(some, 17 if bridge else 2).items()]
            points += axes[key]['pts'][1 if points else 0:]
            at += line.length
        line, known = LineString(points), np.array(sorted(known))
        near = lambda s: np.abs(known[:, 0]-s).min()
        for s in [*np.arange(0, line.length, STEP), line.length]:
            w = np.exp(-((known[:, 0]-s)/SIGMA)**2/2)
            use = w > 1e-4
            if near(s) < 12 and use.sum() > 2:
                fit = np.polyfit(known[use, 0]-s, known[use, 1], 1, w=np.sqrt(w[use]))[1]
            else:
                fit = np.interp(s, known[:, 0], known[:, 1])
            p = line.interpolate(s)
            rows.append([run, round(float(s), 1), round(p.x, 2), round(p.y, 2), round(float(fit), 2), 'm' if near(s) < 12 else 'i'])
        mine = [r for r in rows if r[0] == run]
        s, y = np.array([r[1] for r in mine]), np.array([r[4] for r in mine])
        print(run, keys, 'length', round(line.length), 'worst miss', np.abs(np.interp(known[:, 0], s, y)-known[:, 1]).max().round(2),
              'steepest', round(float(np.abs(np.diff(y)/np.diff(s)).max()*100), 2), '%', 'measured', sum(r[5] == 'm' for r in mine), 'of', len(mine))
    with (HERE/'ga13.csv').open('w') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow('run s x z tread tier'.split())
        w.writerows(rows)


def study(world, output):
    """Make the two disposable study inputs. No change to the strip bake or the shared road kit."""
    import mainline
    from section import Ground
    from scipy.spatial import cKDTree

    mainline.main(world, str(output), 'ga13')
    raw = Ground(world)
    for file in (output, output.with_suffix('.supports.json')):
        source = json.loads(file.read_text())
        patch, = source['patches'].values()
        m = patch['manifest']
        xs = m['bounds']['minX']+np.arange(m['cols'])*m['stepM']
        zs = m['bounds']['minZ']+np.arange(m['rows'])*m['stepM']
        grid = np.array(patch['heights']).reshape(len(zs), len(xs))*m['scaleM']+m['offsetM']
        # Corrected stops at z -6800. Extrapolating its final slope put Piedmont above GA 13.
        for j in np.flatnonzero(zs > -6800):
            grid[j] = [raw(x, min(zs[j], -6500.001)) if zs[j] <= -6500 else np.nan for x in xs]
        grid = mainline.past_the_edge(grid, xs, zs)
        # Preview only the owner's pending ground cuts beneath the northern approaches. Leave all
        # crossings on the real grid so that the kit measures column lengths from the lower road.
        xx, zz = np.meshgrid(xs, zs)
        for road in patch['roads']:
            if road.get('run') not in ('nb', 'sb') or road.get('span') or max(z for x, z in road['pts']) > -7449:
                continue
            pts = np.array(road['pts'])
            s = np.r_[0, np.linalg.norm(np.diff(pts, axis=0), axis=1).cumsum()]
            t = np.arange(0, s[-1]+.5, .5)
            axis = np.column_stack([np.interp(t, s, q) for q in pts.T])
            width = source['ways'][str(road['way'])]['lanes']*3.55/2+1.675
            mask = (abs(xx-pts[:, 0].mean()) < s[-1]+20) & (abs(zz-pts[:, 1].mean()) < s[-1]+20)
            dist, near = cKDTree(axis).query(np.c_[xx[mask], zz[mask]])
            level = np.interp(t[near], s, road['deckNavd88M'])-.2
            grid[mask] = np.where(dist <= width+3.6, np.minimum(grid[mask], level), grid[mask])
        patch['heights'] = np.rint((grid.ravel()-m['offsetM'])/m['scaleM']).astype(int).tolist()
        if 'supports' in source['patches']:
            # The shared fixture only includes motor traffic. Register the rail and paths in
            # the kit's exclusion index, without drawing any of them into this road packet.
            axes = json.loads((HERE/'axes.json').read_text())
            for key in ('601780185', '166727929', '946485966', '1388534001', '1388539047'):
                axis = axes[key]
                rail = 'railway' in axis['tags']
                patch['rail' if rail else 'roads'].append(dict(way=int(key), kind='ground',
                    cls='rail' if rail else axis['tags']['highway'], pts=axis['pts']))
        file.write_text(json.dumps(source, separators=(',', ':')))


def piers(source, output):
    """Use the same skew support rows on both tiers where the standard bent cannot fit across GA 236."""
    from ga13_plain import BRIDGES, Crossing
    from mainline_pack import DATUM

    # The kit fits one single column here and no full-width northbound bent. The verges
    # and median run at an angle to GA 13. Seat individual posts on those three lines.
    def lindbergh(b):
        return 2940 < b[12] < 3010 and -7450 < b[14] < -7395

    boxes = [b for b in json.loads(source.read_text()) if not lindbergh(b)]
    for run in BRIDGES:
        for x, y, z in Crossing(run).supports():
            top, foot = y+.15, 247.5
            m = np.diag([1., top-foot, 1., 1.])
            m[3, :3] = x, (top+foot)/2-DATUM, z
            boxes.append(m.round(3).ravel().tolist())
    output.write_text(json.dumps(boxes, separators=(',', ':')))


if __name__ == '__main__':
    if sys.argv[1] == 'piers':
        piers(Path(sys.argv[2]), Path(sys.argv[3]))
    elif sys.argv[1] == 'study':
        study(Path(sys.argv[2]), Path(sys.argv[3]))
    else:
        main(Path(sys.argv[1]))
