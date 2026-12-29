"""Levels along both directions of I-85 inside the strip, from the survey archive. Writes i85.csv.

    python i85.py ARCHIVE

Bridges follow lidar class 17 and the rest class 2, as register.py picks them, smoothed over about 14 m.
West of the archive the levels are the class 17 rows Midtown's deck is drawn from (highway-four/east-sections.json),
so the two meet at x 1800. Tier per row: m measured within 12 m, i interpolated.
"""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point

from register import track

HERE = Path(__file__).parent
STEP, SIGMA = 10, 14
# Class 2 continues across this mapped span (register.py).
GROUND_CLASS = {'38985105'}


def chains(axes):
    """Both directions, each in driving order."""
    ways = {k: v for k, v in axes.items() if v['tags'].get('ref') == 'I 85'}
    start = {tuple(v['pts'][0]): k for k, v in ways.items()}
    ends = {tuple(v['pts'][-1]) for v in ways.values()}
    out = []
    for first in (k for k, v in ways.items() if tuple(v['pts'][0]) not in ends):
        run = [first]
        while tuple(ways[run[-1]]['pts'][-1]) in start:
            run.append(start[tuple(ways[run[-1]]['pts'][-1])])
        out.append(run)
    if len(out) != 2 or sum(map(len, out)) != len(ways):
        raise ValueError(f'I-85 no longer joins into two lines: {out}')
    # Northbound leaves Midtown, so it starts further west.
    return dict(zip(('nb', 'sb'), sorted(out, key=lambda r: ways[r[0]]['pts'][0][0])))


def main(folder):
    axes = json.loads((HERE/'axes.json').read_text())
    seen = defaultdict(dict)
    with (folder/'stations.csv').open() as f:
        for r in csv.DictReader(f):
            seen[r['way']][float(r['metres'])] = json.loads(r['clusters'])
    rows = []
    for run, keys in chains(axes).items():
        known, at = [], 0
        points = []
        for key in keys:
            line, bridge = LineString(axes[key]['pts']), axes[key]['tags'].get('bridge')
            path = track(seen[key], 17 if bridge and key not in GROUND_CLASS else 2)
            known += [(at+s, q[2]) for s, q in path.items()]
            print(run, key, 'bridge' if bridge else 'ground', round(line.length), 'm', len(path), 'of', len(seen[key]), 'stations',
                  (min(q[2] for q in path.values()), max(q[2] for q in path.values())) if path else None)
            points += axes[key]['pts'][1 if points else 0:]
            at += line.length
        line = LineString(points)
        first = min(s for s, _ in known) if run == 'nb' else max(s for s, _ in known)
        for part in json.loads((HERE.parent/'highway-four'/'east-sections.json').read_text()):
            if not {str(o['way']) for o in part['owners']} & set(keys):
                continue
            for x, z, _, middle, *_ in part['rows']:
                s = line.project(Point(x, z))
                if line.distance(Point(x, z)) < 1 and (s < first-20 if run == 'nb' else s > first+20):
                    known.append((s, middle))
        known = np.array(sorted(known))
        near = lambda s: np.abs(known[:, 0]-s).min()
        for s in np.arange(0, line.length, STEP):
            w = np.exp(-((known[:, 0]-s)/SIGMA)**2/2)
            use = w > 1e-4
            if near(s) < 12 and use.sum() > 2:
                d = known[use, 0]-s
                fit = np.polyfit(d, known[use, 1], 1, w=np.sqrt(w[use]))[1]
            else:
                fit = np.interp(s, known[:, 0], known[:, 1])
            p = line.interpolate(s)
            rows.append([run, int(s), round(p.x, 2), round(p.y, 2), round(float(fit), 2), 'm' if near(s) < 12 else 'i'])
        mine = np.array([r[4] for r in rows if r[0] == run])
        miss = np.interp(known[:, 0], np.arange(len(mine))*STEP, mine)-known[:, 1]
        print(run, 'length', round(line.length), 'worst miss', np.abs(miss).max().round(2), 'steepest', (np.abs(np.diff(mine)).max()/STEP*100).round(2), '%',
              'measured', sum(r[5] == 'm' for r in rows if r[0] == run), 'of', len(mine))
    with (HERE/'i85.csv').open('w') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow('run s x z tread tier'.split())
        w.writerows(rows)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
