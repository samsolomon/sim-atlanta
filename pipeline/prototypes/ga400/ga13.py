"""Levels along both directions of GA 13 (Buford-Spring Connector) inside the strip, from the survey archive. Writes ga13.csv.

    python ga13.py ARCHIVE

As i85.py does it: bridges follow lidar class 17 and the rest class 2, smoothed over about 14 m. Two places differ.
Under I-85 the lidar sees only the deck above, so the levels are the ones ground.py laid there, between the measured
road on both sides. On the northbound railroad bridge the class 17 returns include the parapet, so a wider spread is allowed.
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


if __name__ == '__main__':
    main(Path(sys.argv[1]))
