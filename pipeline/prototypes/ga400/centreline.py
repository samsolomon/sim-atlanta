"""GA 400 and the Red Line on one reference line. See docs/plans/ga400-centreline.md.
Run from the repo root with the survey archive (see README.md) as argument.
Writes median.csv (both tracks and both carriageways) and carriageways.csv.
"""
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point

HERE = Path(__file__).parent
LON0, LAT0, R = -84.3916, 33.7539, 6_371_008.8
K = math.cos(math.radians(LAT0))
NORTH = -11300
STEP = 5
# Median entry, where both tracks start to share one level. South of it Canterbury owns the beds.
ENTRY = 780
# Buckhead berth, one grade for both tracks: from, to, centre, bed there, slope. Fitted to the
# measured beds, which stay within 0.07 m of it. Blends into them over 20 m at each end.
BERTH = 2230, 2390, 2310, 291.00, -.00863
SIGMA = 14  # metres, as in ../canterbury/profile.py
AXES = json.loads((HERE/'axes.json').read_text())


def chains(match):
    """Join the directed ways end to end. Every line runs northbound."""
    ways = [v['pts'] for v in AXES.values() if match(v['tags'])]
    starts = {tuple(p[0]): p for p in ways}
    ends = {tuple(p[-1]) for p in ways}
    out = []
    for p in ways:
        if tuple(p[0]) in ends:
            continue
        line = list(p)
        while tuple(line[-1]) in starts:
            line += starts[tuple(line[-1])][1:]
        out.append(LineString(line if line[0][1] > line[-1][1] else line[::-1]))
    west, east = sorted(out, key=lambda g: g.interpolate(g.project(Point(2200, -10500))).x)
    return west, east


class Survey:
    def __init__(self, folder):
        self.folder, self.cache = folder, {}
        self.boxes = json.loads((HERE/'windows.json').read_text())
        self.tree = cKDTree(self.boxes)
        self.dem = rasterio.open(folder/'x74y375.tif')
        self.band = self.dem.read(1)
        self.project = Transformer.from_crs('EPSG:4326', self.dem.crs, always_xy=True)

    def near(self, p, r):
        d, j = self.tree.query([p.x, p.y], p=np.inf)
        for block in ('B2', 'B3') if d < 145-r else ():
            x, z = self.boxes[j]
            path = self.folder/'cloud'/f'{block}_{x}_{z}.npy'
            if path not in self.cache:
                a = np.load(path)
                self.cache[path] = a, cKDTree(a[:, :2]) if len(a) else None
            a, tree = self.cache[path]
            if tree:
                yield block, a[tree.query_ball_point([p.x, p.y], r)]

    def bands(self, p, classes):
        """Flat groups of returns at one station: class and median height."""
        out = []
        for _, q in self.near(p, 2.4):
            for c in classes:
                h = np.sort(q[q[:, 3] == c, 2])
                for g in np.split(h, np.flatnonzero(np.diff(h) > .5)+1):
                    if len(g) >= 4 and np.ptp(g) < .9:
                        out.append((c, float(np.median(g))))
        return out

    def bare(self, p):
        lon, lat = LON0+math.degrees(p.x/(R*K)), LAT0-math.degrees(p.y/R)
        return float(self.band[self.dem.index(*self.project.transform(lon, lat))])

    def covered(self, p):
        return self.tree.query([p.x, p.y], p=np.inf)[0] < 143


def profile(survey, line, stations, classes, seeds):
    """Walk out from seeds, one on each side of the long covers, on the open surface. Structures overhead are too far away in height
    to be picked up. Class 4 is used for the rail bank only, where it is flat and continuous."""
    pts = [line.interpolate(s) for s in stations]
    bands = [survey.bands(p, classes) for p in pts]
    if 6 not in classes:  # the highway is only on bridges south of Sidney Marcus
        bands = [[b for b in q if b[0] == 2 or p.y > -8000] for p, q in zip(pts, bands)]
    found = {}
    for z, level, sign in [(z, y, sign) for z, y in seeds for sign in (1, -1)]:
        i0 = min(range(len(pts)), key=lambda i: abs(pts[i].y-z))
        if not bands[i0] or min(abs(b[1]-level) for b in bands[i0]) > .45:
            raise ValueError(f'Seed at {z} does not meet a surface')
        last, h, slope = i0, level, 0
        for i in range(i0, len(pts) if sign > 0 else -1, sign):
            gap = abs(stations[i]-stations[last])
            if gap and i in found:
                break
            if not bands[i]:
                continue
            guess = h+slope*min(gap, 60)
            c, y = min(bands[i], key=lambda b: abs(b[1]-guess))
            if abs(y-guess) > .45+.035*min(gap, 60):
                continue
            if gap:
                slope = .5*slope+.5*(y-h)/gap
            found[i], last, h = (y, c), i, y
    known = sorted(found)
    raw, tier = [], []
    for i, p in enumerate(pts):
        if i in found:
            raw.append(found[i][0]); tier.append('m')
        elif not survey.covered(p):
            raw.append(survey.bare(p)); tier.append('d')
        else:
            raw.append(None); tier.append('i')
    fixed = [i for i, h in enumerate(raw) if h is not None]
    fit = []
    for s in stations:
        w = [(math.exp(-((stations[i]-s)/SIGMA)**2/2), stations[i]-s, raw[i]) for i in fixed
             if abs(stations[i]-s) < 4*SIGMA]
        span = [d for _, d, _ in w]
        if not w or min(span) > 0 or max(span) < 0 or min(map(abs, span)) > 10:
            fit.append(None)
            continue
        a, b, c = (sum(k*d**n for k, d, _ in w) for n in (0, 1, 2))
        p, q = sum(k*h for k, _, h in w), sum(k*d*h for k, d, h in w)
        fit.append((c*p-b*q)/(a*c-b*b) if a*c-b*b > 1e-6 else p/a)
    ok = [i for i, h in enumerate(fit) if h is not None]
    level = np.interp(stations, [stations[i] for i in ok], [fit[i] for i in ok])
    worst = max((abs(level[i]-raw[i]), i) for i in known)
    grade = np.diff(level)/np.diff(stations)*100
    longest = max(b-a for a, b in zip(known, known[1:]))*STEP
    print(f'  {len(known)} measured of {len(pts)}, residual max {worst[0]:.2f} at z {pts[worst[1]].y:.0f}, '
          f'grade {grade.min():.2f}..{grade.max():.2f}%, longest gap {longest} m')
    return level, tier


def across(line, p, t):
    n = LineString([(p.x-t[1]*u, p.y+t[0]*u) for u in (-75, 75)]).intersection(line)
    if n.is_empty:
        return None
    q = min(getattr(n, 'geoms', [n]), key=lambda g: g.distance(p))
    return (q.x-p.x)*-t[1]+(q.y-p.y)*t[0], line.project(q)


def main(folder):
    survey = Survey(folder)
    sb, nb = chains(lambda t: t.get('ref') == 'GA 400')
    west, east = chains(lambda t: t.get('name') == 'MARTA 400 Line')
    runs = {}
    road, rail = (2, 17), (2, 3, 4, 6, 17)
    for name, line, classes, seeds in (
            ('sb', sb, road, [(-10117, 283.4), (-10365, 292.3), (-10600, 291.9)]),
            ('nb', nb, road, [(-10117, 281.9), (-10365, 291.7), (-10600, 291.8)]),
            ('west', west, rail, [(-10117, 283.3), (-10365, 292.1), (-10600, 290.7)]),
            ('east', east, rail, [(-10117, 283.3), (-10365, 292.1), (-10600, 290.7)])):
        stations = list(range(0, int(line.length), STEP))
        print(name)
        runs[name] = line, stations, *profile(survey, line, stations, classes, seeds)

    def at(name, s):
        _, stations, level, tier = runs[name]
        return round(float(np.interp(s, stations, level)), 2), tier[min(len(tier)-1, round(s/STEP))]

    # The approved Canterbury table owns the beds up to its last 100 m, then hand over.
    for track in json.loads((HERE.parent/'canterbury'/'profile.json').read_text()):
        if track['route'] != 'red':
            continue
        line, stations, level, tier = runs[track['track'].removeprefix('400-')]
        rows = track['rows']
        own = [line.project(Point(x, z)) for _, x, _, z in rows]
        for i, s in enumerate(stations):
            if s <= own[-1]:
                share = min(1, (own[-1]-s)/100)
                level[i] += share*(np.interp(s, own, [h+323.8 for _, _, h, _ in rows])-level[i])
                tier[i] = 'c'

    # The line midway between the two tracks. Chainage 0 is at the Canterbury split.
    middle = []
    for s in range(0, int(west.length), STEP):
        p = west.interpolate(s)
        q = east.interpolate(east.project(p))
        middle.append(((p.x+q.x)/2, (p.y+q.y)/2))
    ref = LineString(middle)
    with (HERE/'median.csv').open('w') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow('s x z tx tz sb_off sb_y sb_tier w_off w_bed w_tier e_off e_bed e_tier nb_off nb_y nb_tier design_bed'.split())
        for s in range(0, int(ref.length), 10):
            p = ref.interpolate(s)
            if p.y < NORTH:
                break
            a, b = ref.interpolate(max(0, s-3)), ref.interpolate(s+3)
            d = math.dist((a.x, a.y), (b.x, b.y))
            t = (b.x-a.x)/d, (b.y-a.y)/d
            beds = []
            row = [s, round(p.x, 2), round(p.y, 2), round(t[0], 4), round(t[1], 4)]
            for name in ('sb', 'west', 'east', 'nb'):
                hit = across(runs[name][0], p, t)
                row += [round(hit[0], 2), *at(name, hit[1])] if hit else ['', '', '']
                if name in ('west', 'east') and hit:
                    beds.append(row[-2])
            bed = ''
            if s >= ENTRY:
                begin, end, centre, level, slope = BERTH
                share = max(0, min(1, 1-max(begin-s, s-end)/20))
                bed = sum(beds)/2
                bed = round(bed+share*(level+slope*(s-centre)-bed), 2)
            w.writerow(row+[bed])
    with (HERE/'carriageways.csv').open('w') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow('run s x z tread tier'.split())
        for name in ('sb', 'nb'):
            line = runs[name][0]
            for s in range(0, int(line.length), 10):
                p = line.interpolate(s)
                if p.y < NORTH:
                    break
                w.writerow([name, s, round(p.x, 2), round(p.y, 2), *at(name, s)])


if __name__ == '__main__':
    main(Path(sys.argv[1]))
