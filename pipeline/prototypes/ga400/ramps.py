"""Levels along the Lenox and Sidney Marcus ramps, from the same survey archive as centreline.py.
Run from the repo root with the archive as argument. Writes ramps.csv and prints the joints.
"""
import csv
import math
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from shapely.geometry import LineString

import centreline as c
from register import track


def ways(folder):
    """Ramp axes in Five Points metres, from the archived OpenStreetMap extracts."""
    import xml.etree.ElementTree as ET
    with (folder/'links.csv').open() as f:
        group = {r['id']: r['group'] for r in csv.DictReader(f) if r['group'] in ('Lenox', 'Marcus/85')}
    found = {}
    for path in sorted(folder.glob('*.xml')):
        root = ET.parse(path).getroot()
        nodes = {n.get('id'): (math.radians(float(n.get('lon'))-c.LON0)*c.R*c.K,
                               -math.radians(float(n.get('lat'))-c.LAT0)*c.R) for n in root.iter('node')}
        for w in root.iter('way'):
            if w.get('id') in group:
                pts = [nodes[n.get('ref')] for n in w.iter('nd') if n.get('ref') in nodes]
                tags = {t.get('k'): t.get('v') for t in w.iter('tag')}
                if len(pts) > len(found.get(w.get('id'), ([],))[0]):
                    found[w.get('id')] = pts, tags, group[w.get('id')]
    return found


def main(folder):
    survey, ends, out, runs = c.Survey(folder), defaultdict(list), [], []
    joints = defaultdict(list)
    for key, (pts, tags, group) in sorted(ways(folder).items(), key=lambda w: (w[1][2], w[0])):
        line, bridge = LineString(pts), bool(tags.get('bridge'))
        cl = 17 if bridge else 2
        stations = [*np.arange(0, line.length, 5), line.length]
        samples = {}
        for s in stations:
            hits = [('', cl, y, 4, 0) for _, y in survey.bands(line.interpolate(s), (cl,))]
            if hits:
                samples[s] = hits
        walk = track(samples, cl) if samples else {}
        inside = [s for s in stations if survey.covered(line.interpolate(s))]
        known = {s: (q[2], 'm') for s, q in walk.items()}
        if not bridge:
            known |= {s: (survey.bare(line.interpolate(s)), 'd') for s in stations if s not in inside}
        if not known:
            print(key, 'no level')
            continue
        runs.append((key, tags, group, line, bridge, stations, known, pts))
        for p, s in ((pts[0], stations[0]), (pts[-1], stations[-1])):
            if s in known:
                joints[p].append(known[s][0])
    for key, tags, group, line, bridge, stations, known, pts in runs:
        # An end with no return of its own takes the measured level of the way it joins.
        for p, s in ((pts[0], stations[0]), (pts[-1], stations[-1])):
            if s not in known and joints[p]:
                known[s] = float(np.mean(joints[p])), 'j'
        ks = sorted(known)
        level = np.interp(stations, ks, [known[s][0] for s in ks])
        for s, y in zip(stations, level):
            p = line.interpolate(s)
            out.append([key, group, tags.get('lanes', ''), int(bridge), round(float(s), 1), round(p.x, 2), round(p.y, 2),
                        round(float(y), 2), known.get(s, (0, 'i'))[1]])
        for p, i in ((pts[0], 0), (pts[-1], -1)):
            ends[round(p[0], 1), round(p[1], 1)].append((key, round(float(level[i]), 2), known.get(stations[i], (0, 'i'))[1]))
    with (c.HERE/'ramps.csv').open('w') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow('way group lanes bridge s x z tread tier'.split())
        w.writerows(out)
    with (c.HERE/'carriageways.csv').open() as f:
        road = [(r['run'], float(r['x']), float(r['z']), float(r['tread'])) for r in csv.DictReader(f)]
    for p, q in sorted(ends.items(), key=lambda e: e[0][1]):
        near = min(road, key=lambda r: math.dist(r[1:3], p))
        main_line = [(near[0], near[3], 'main')] if math.dist(near[1:3], p) < 6 else []
        levels = [v[1] for v in q+main_line]
        if len(levels) > 1:
            print(p, f'step {max(levels)-min(levels):.2f}', q+main_line)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
