"""Track the surface of each directed way. See README.md for the evidence limits."""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point


def track(samples, cl):
    # Like ramp-register, allow 1.2 m per step and 8% across shadowed stations.
    # Seed from both ends of each visible section. Prefer the longest consistent
    # walk rather than ground at a ramp end that is itself on a viaduct.
    choices = {}
    for s, levels in samples.items():
        accepted = [q for q in levels if q[1] == cl and q[4] <= 1]
        if accepted:
            choices[s] = accepted
    best = {}
    for start, levels in choices.items():
        for seed in levels:
            path = {start: seed}
            for sign in (-1, 1):
                last, h = start, seed[2]
                for s in sorted((v for v in choices if sign*(v-start)>0), reverse=sign<0):
                    if abs(s-last) > 80:
                        break
                    q = min(choices[s], key=lambda v: abs(v[2]-h))
                    if abs(q[2]-h) > 1.2 + .08*max(0, abs(s-last)-5):
                        continue
                    path[s] = q
                    last, h = s, q[2]
            if len(path) > len(best):
                best = path
    return best


def profile(key, tags, samples, at):
    # Exclude other parts of very long ways across gaps in the windows.
    nearby = {s: levels for s, levels in samples.items() if abs(s-at)<120}
    cl = 17 if tags.get('bridge') else 2
    if key in ('696984690','1030568067','1030568113'):
        cl = 17  # Peachtree walks share the deck
    if key == '38985105':
        cl = 2  # class 2 continues across this mapped span
    if key == '764119216':
        return 284.0, 'inferred', 'buried culvert, provisional below 285.49 m low ground'
    if key in ('719041228','28961265','719041227','484063135'):
        # The 2018 surface over the creek at 38985105 is tagged class 2.
        # Bracket from open channel samples instead of tracking that deck.
        anchors = {'719041228': (690, 810, 240.94, 240.87),
                   '28961265': (6690, 6850, 242.4, 243.7),
                   '719041227': (0, 65, 243.7, 243.7),
                   '484063135': (2920, 3000, 241.53, 241.61)}
        a,b,h,k = anchors[key]
        return np.interp(at,[a,b],[h,k]), 'inferred', 'nearby channel elevation proxy'
    if key == '946485966':
        return np.interp(at,[225,440],[247.2,244.76]), 'inferred', 'trail between open ends, class 2 on deck'

    if key == '561210742':
        return 301.2, 'inferred', 'class 6 over service drive, cover top proxy'
    if key in ('301861464','1030568090'):
        return (297.4 if key=='301861464' else 296.8), 'inferred', 'covered walk, roof minus estimated 4 m'
    if tags.get('railway') == 'subway' and tags.get('bridge'):
        band = next(q for q in samples[at] if q[1] == 6)
        return band[2], 'measured', f'{band[0]} class 6 n={band[3]} elevated band only, railhead unassigned'
    if tags.get('tunnel'):
        # Portal samples on the open pavement. Class 17 inside belongs to the street.
        ends = [0,max(samples)]
        h = [min(q[2] for q in samples[s] if q[1]==2) for s in ends]
        return np.interp(at, ends, h), 'inferred', 'covered pavement between class 2 portals'
    walk = track(nearby, cl)
    if len(walk) < 2:
        return None, 'inferred', 'no continuous return, DEM proxy'
    ss = sorted(walk)
    q = walk.get(at)
    if q and min((abs(v-at) for v in ss if v!=at),default=999)<=12:
        return q[2], 'measured', f'{q[0]} class {cl} n={q[3]} range={q[4]}'
    why = 'between' if ss[0]<at<ss[-1] else 'nearest'
    return np.interp(at, ss, [walk[s][2] for s in ss]), 'inferred', f'gap, {why} class {cl} stations'


def register(folder):
    axes = json.loads((folder/'axes.json').read_text())
    obs = defaultdict(dict)
    with (folder/'stations.csv').open() as f:
        for r in csv.DictReader(f):
            obs[r['way']][float(r['metres'])] = json.loads(r['clusters'])
    with (folder/'crossings.csv').open() as f:
        rows = list(csv.DictReader(f))
    result = []
    for r in rows:
        x,z = int(r['x']),int(r['z'])
        upper = r['upper_candidate']
        lower = r['a'] if upper == r['b'] else r['b']
        pair = [x,z]
        for key in [upper,lower]:
            a = axes[key]
            d = LineString(a['pts']).project(Point(x,z))
            at = min(a['hits'], key=lambda s: abs(s-d))
            y,tier,why = profile(key,a['tags'],obs[key],at)
            if y is None and tier == 'inferred':
                y = float(r['ground_NAVD88'])
            pair.extend([key,at,round(float(y),2) if y is not None else None,tier,why])
        result.append(pair)
    with (folder/'register.csv').open('w') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow('x z upper s1 top tier1 evidence1 lower s2 bottom tier2 evidence2'.split())
        writer.writerows(sorted(result,key=lambda r:r[1]))


if __name__ == '__main__':
    register(Path(sys.argv[1]))
