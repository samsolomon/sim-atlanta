"""Levels along both directions of I-85 inside the strip, from the survey archive. Writes i85.csv, and i85-ramps.csv
for the bridges between it and GA 13's ramps.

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
# One-lane bridges between I-85 and painted ramps: which end is on I-85.
SHORT = {'38985087': -1, '637254521': 0}
# Longer ones over I-85 and GA 13. Neither touches I-85 inside the strip.
LONG = ('38985094', '96024373')
# Mapped on the ground, but these last metres still climb to the bridge: way, the bridge it meets, and how much is drawn.
# The rest is painted.
LANDING = (('543459736', '38985087', 45), ('96024372', '38985094', 30), ('9234700', '96024373', 26))


def chains(axes, ref='I 85'):
    """Both directions, each in driving order."""
    ways = {k: v for k, v in axes.items() if v['tags'].get('ref') == ref}
    start = {tuple(v['pts'][0]): k for k, v in ways.items()}
    ends = {tuple(v['pts'][-1]) for v in ways.values()}
    out = []
    for first in (k for k, v in ways.items() if tuple(v['pts'][0]) not in ends):
        run = [first]
        while tuple(ways[run[-1]]['pts'][-1]) in start:
            run.append(start[tuple(ways[run[-1]]['pts'][-1])])
        out.append(run)
    if len(out) != 2 or sum(map(len, out)) != len(ways):
        raise ValueError(f'{ref} no longer joins into two lines: {out}')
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

    short(axes, seen, rows)


def short(axes, seen, rows):
    """Levels of the short bridges, in ramps.csv's columns. The end on I-85 takes I-85's own level there."""
    out = []
    for key, end in SHORT.items():
        line = LineString(axes[key]['pts'])
        path = track(seen[key], 17)
        known = {s: q[2] for s, q in path.items()}
        at = [0., line.length][end]
        joint = Point(line.coords[end])
        road = min((LineString([(r[2], r[3]) for r in rows if r[0] == run]) for run in ('nb', 'sb')), key=joint.distance)
        own = [r for r in rows if LineString(road.coords).distance(Point(r[2], r[3])) < .01]
        level = float(np.interp(road.project(joint), [road.project(Point(r[2], r[3])) for r in own], [r[4] for r in own]))
        measured = float(np.interp(at, sorted(known), [known[s] for s in sorted(known)]))
        print(key, len(path), 'of', len(seen[key]), 'stations, on I-85', round(level, 2), 'measured on the ramp', round(measured, 2), 'off the line', round(road.distance(joint), 2))
        # Ease into it over the last 25 m.
        fix = lambda s: (level-measured)*max(0., 1-abs(s-at)/25)
        ks = sorted(known)
        for s in [*np.arange(0, line.length, 5), line.length]:
            p = line.interpolate(s)
            y = float(np.interp(s, ks, [known[k] for k in ks]))+fix(s)
            out.append([key, 'I-85', 1, 1, round(float(s), 1), round(p.x, 2), round(p.y, 2), round(y, 2), 'm' if min(abs(s-k) for k in ks) < 5 else 'i'])
    for key in LONG:
        line = LineString(axes[key]['pts'])
        path = track(seen[key], 17)
        ks = sorted(path)
        print(key, len(path), 'of', len(seen[key]), 'stations', path[ks[0]][2], 'to', path[ks[-1]][2])
        for s in [*np.arange(0, line.length, 5), line.length]:
            p = line.interpolate(s)
            near = min(abs(s-k) for k in ks)
            out.append([key, 'I-85', axes[key]['tags']['lanes'], 1, round(float(s), 1), round(p.x, 2), round(p.y, 2),
                        round(float(np.interp(s, ks, [path[k][2] for k in ks])), 2), 'm' if near < 5 else 'i'])
    for key, bridge, reach in LANDING:
        line = LineString(axes[key]['pts'])
        first = tuple(line.coords[0]) in (tuple(axes[bridge]['pts'][0]), tuple(axes[bridge]['pts'][-1]))
        joint = next(r for r in (out if first else out[::-1]) if r[0] == bridge and np.hypot(r[5]-line.coords[0 if first else -1][0], r[6]-line.coords[0 if first else -1][1]) < .02)
        path = track(seen[key], 2)
        levels = {s: q[2] for s, q in path.items() if min(s, line.length-s) > 1} | {0. if first else line.length: joint[7]}
        ks = sorted(levels)
        from_, to = (0., float(reach)) if first else (line.length-reach, line.length)
        for s in [*np.arange(from_, to, 5), to]:
            p = line.interpolate(s)
            out.append([key, 'I-85', 1, 0, round(float(s-from_), 1), round(p.x, 2), round(p.y, 2),
                        round(float(np.interp(s, ks, [levels[k] for k in ks])), 2), 'm' if min(abs(s-k) for k in ks) < 5 else 'i'])
    with (HERE/'i85-ramps.csv').open('w') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow('way group lanes bridge s x z tread tier'.split())
        w.writerows(out)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
