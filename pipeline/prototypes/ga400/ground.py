"""Write pipeline/scripts/tile_ground.json: where the strip bake seats its ground, and at what level.

python ground.py TRACK SHA
TRACK is the track owner's buckhead-track.json and SHA the commit it came from.
"""
import csv
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point

import arms
from mainline import ROADS, mainline, ramps

HERE = Path(__file__).parent
# Half a three-lane road with shoulders, the ballast pair plus slack from its midline, and the same
# from a single track. Wider, the single tracks would fatten the surveyed embankments.
ROAD, RAIL, TRACK = 7.125, 8, 5
# North Line south of the split, both tracks: open, bridge, open. The survey shows the embankment
# starting near -8297. OpenStreetMap ends the bridge at -8282.
COMMON = [('set', -8106, -8247), ('cap', -8247, -8297), ('set', -8297, -8659)]
RED = [('cap', -8659, -9478)]        # Canterbury deck. The walled bank beyond it is a track mesh.
# From the track owner: west, then east. The 3 m caps just inside the Lenox tunnel's mouths are from the stations
# owner: the ground there may only come down, so it cannot stand in a portal. The west one at the southwest mouth is
# 2.8 m: at 3 m it also pulled down the ground under the drive that crosses behind the headwall.
GOLD = [[('cap', -8659, -9922), ('set', -9922, -10054), ('cap', -10054, -10056.8), ('cap', -10336, -10339), ('set', -10339, -12000)],
        [('cap', -8659, -9920), ('set', -9920, -10048), ('cap', -10048, -10051), ('cap', -10324, -10327), ('set', -10327, -12000)]]
BALLAST, PAIR = 1.6, 4.5             # half width of one track's ballast, and of both from their midline
# Track in the open, on a deck or in a tunnel's mouth, where the far ground has to stay below the bed. The Gold spans
# end where the caps inside the Lenox mouths do. West, then east.
FAR = {'Red': ('RED', [[(-8106, -12000)]]*2),
       'Gold': ('GOLD', [[(-8659, -10056.8), (-10336, -12000)], [(-8659, -10051), (-10324, -12000)]])}
# Bare steps the cuts leave, as stations. Empty since the road pack draws a wall at each one.
UNWALLED = []
OPEN = 1190                          # the median is open track from here to the strip edge
# The sunken court in front of the Financial Center's lobby: COURT, COURT_DEPTH and COURT_EAST in
# web/scripts/tiles/roads/afc-facade.ts. The survey puts it at 295.9 to 296.3.
COURT, COURT_DEPTH, COURT_EAST, COURT_BAYS = 296, 3, 9, 6
# Over the southwest Lenox tunnel mouth, across the tracks just behind the headwall. The westPortal reservation in
# tile_reserves.py digs out up to 6 m of hill there. The survey has the ground behind the wall at 283.1 to 283.9.
LENOX_COVER, LENOX_REACH = [(2915.1, -10055.4, 283.6), (2934.26, -10067.19, 284.0)], 14
NORTH, EAST, PAST = -11300, 3500, 20  # the strip's edges, and how far a run that meets one carries on


# GA 13 under I-85. The survey's bare ground keeps the I-85 embankment across it, 7 m up, though both roadways are
# measured on either side. Midway between them, [x, z, level], with one reach over both and their shoulders.
GA13, GA13_REACH = [(3196.5, -7708, 253.2), (3121, -7618, 251.0)], 18
# Beside it the ground climbs to the old bank: how far out it stands on the west and on the east, and how high. The
# west side is short because I-85's bridges end there. As steep on the east, the ink drew each step of the ground.
BANK = [(2*i, 3.6*i, 1.5*i) for i in range(1, 7)]
# Each road leaves the level ground near a corner of it. These carry both on to the old ground, inside OPENED.
GA13_ENDS = {
    'south': ([(3123, -7628, 251.05), (3111, -7613.5, 251.1)], 8), 'south shoulder': ([(3118, -7634, 251.1), (3102, -7614, 251.2)], 7),
    'north': ([(3189, -7690, 252.8), (3202, -7705, 253.5)], 8), 'north shoulder': ([(3190, -7680, 252.8), (3208, -7702, 253.5)], 7)}
# The level ground stays inside LEVEL. OPENED is where the ground may change south of tile_ground.SOUTH.
LEVEL = [3100, 3210, -7715, -7610]
OPENED = {'squares': ['0/42/30'], 'bounds': [3100, 3250, -7725, -7595],
          'reason': 'GA 13 passes under I-85 here, and the bare ground still had a 7 m bank across it.'}

# The other roads where they lie on the ground. The survey's bare ground there is smoothed over 5 m, so it stood up to 0.9 m over
# I-85's outer lanes. These runs only cut. Past half the lanes: the kit's 1.8 m shoulder, or 0.7 m on a ramp, and
# the guard on its edge.
SHOULDER, NARROW, PAST_END = 2.1, 1.0, 20
MEDIAN = -8885          # median.csv seats GA 400 from here north
ROADS_OPENED = {'squares': ['0/41/30', '0/41/31', '0/42/30'], 'bounds': [2555, 3410, -8100, -6845],
              'reason': 'I-85, GA 400 and their ramps lie on the ground here, and the bare ground covered their edges.'}


def roads():
    """Every other drawn road where it lies on the ground: name, half width, [x, z, level]. I-85, GA 400 south of the
    median survey, and the ramps. A run carries on 20 m under the bridge it leads to, and stops at a street."""
    for road, name in (('i85', 'I-85'), ('ga400', 'GA 400')):
        ways, order = mainline(road)
        with (HERE/ROADS[road][1]).open() as f:
            rows = list(csv.DictReader(f))
        for run, keys in order.items():
            level = np.array([[float(r[k]) for k in ('x', 'z', 'tread')] for r in rows if r['run'] == run])
            line = LineString(level[:, :2])
            along = [line.project(Point(p)) for p in level[:, :2]]
            for key in keys:
                tags = ways[key]['tags']
                if tags.get('bridge'):
                    continue
                a, b = (line.project(Point(ways[key]['pts'][k])) for k in (0, -1))
                at = np.unique(np.r_[a-PAST_END, np.arange(a, b, 5), b, b+PAST_END])
                points = [(*line.interpolate(s).coords[0], np.interp(s, along, level[:, 2])) for s in at]
                points = [p for p in points if road == 'i85' or p[1] > MEDIAN]
                if len(points) > 1:
                    yield f'{name} {key}', int(tags['lanes'])*3.55/2+SHOULDER, points
        links = ramps(road)
        node = lambda p: tuple(np.round(p[:2], 1))
        bridges = {node(p) for pts, bridge, _ in links.values() if bridge for p in (pts[0], pts[-1])}
        for key, (pts, bridge, lanes) in links.items():
            if bridge:
                continue
            p = [np.array(q, float) for q in pts]
            for end, inner in ((0, 1), (-1, -2)):
                if node(p[end]) in bridges:
                    out = p[end]-p[inner]
                    p.insert(0 if end == 0 else len(p), p[end]+out/np.hypot(*out[:2])*PAST_END)
            yield f'Ramp {key}', lanes*3.55/2+NARROW, p


def kept(reach, east=0, box=LEVEL):
    """The part of the GA 13 line, moved `east` metres to its side, whose whole width stays inside a box."""
    a, b = np.array(GA13)
    ahead = (b-a)[:2]/np.hypot(*(b-a)[:2])
    a, b = (p+(ahead[1]*east, -ahead[0]*east, 0) for p in (a, b))
    wide = np.abs(ahead[::-1])*reach
    at = [t for t in np.linspace(0, 1, 1001) if (a+(b-a)*t)[0]-wide[0] >= box[0] and (a+(b-a)*t)[0]+wide[0] <= box[1]
          and (a+(b-a)*t)[1]-wide[1] >= box[2] and (a+(b-a)*t)[1]+wide[1] <= box[3]]
    return [tuple(a+(b-a)*t) for t in (at[0], at[-1])]


def cut(track, start, stop):
    """The part of a northbound [x, z, y] axis between two northings."""
    t = np.array(track)
    start, stop = min(start, t[0, 1]), max(stop, t[-1, 1])
    ends = [[float(np.interp(-z, -t[:, 1], t[:, 0])), z, float(np.interp(-z, -t[:, 1], t[:, 2]))] for z in (start, stop)]
    return [ends[0], *t[(t[:, 1] < start) & (t[:, 1] > stop)].tolist(), ends[1]]


def onward(points):
    """Carry a run that meets the strip's north or east edge past it, straight on at its own grade.

    The survey table ends 8 m short of the north edge. Ends are square, so even a run that stops on an edge
    misses the nodes on one side of a skewed line.
    """
    p = np.array(points, float)
    b = p[-1]
    if b[1] > NORTH+PAST/2 and b[0] < EAST-1:
        return points
    a = p[:-1][np.hypot(*(p[:-1]-b)[:, :2].T) >= 5][-1]
    return [*points, b+(b-a)/np.hypot(*(b-a)[:2])*PAST]


def court():
    """The middle of the level court, west to east along the South Tower's north wall, 0.2 m high for UNDER."""
    ring = json.loads((HERE/'afc.json').read_text())['towers'][2]['ring']
    west, east = np.array(ring[2]), np.array(ring[1])
    long = np.hypot(*(east-west))
    along = (east-west)/long
    out = np.array([along[1], -along[0]])
    # Ends are square, so carry on 4 m to seat the nodes of the cells that cross each end.
    return [(*(west+along*u+out*(COURT_DEPTH-.2)/2), COURT+.2) for u in (long/COURT_BAYS-.9-4, long-COURT_EAST+4)]


def main(path, sha):
    raw = Path(path).read_bytes()
    tracks, runs = json.loads(raw), []

    def add(name, mode, reach, points, clear=BALLAST):
        runs.append(dict(id=name, mode=mode, reach=reach, clear=clear, points=[[round(v, 2) for v in p] for p in onward(points)]))

    with (HERE/'median.csv').open() as f:
        rows = [{k: float(v) if v else math.nan for k, v in r.items() if not k.endswith('tier')} for r in csv.DictReader(f)]
    for k, name in (('sb', 'GA 400 west'), ('nb', 'GA 400 east')):
        add(name, 'set', ROAD, [(r['x']-r['tz']*r[k+'_off'], r['z']+r['tx']*r[k+'_off'], r[k+'_y'])
                                for r in rows if not math.isnan(r[k+'_y']+r[k+'_off'])], ROAD)
    for i, side in enumerate(('west', 'east')):
        for mode, a, b in COMMON:
            add(f'North Line {side} {a}', mode, TRACK, cut(tracks['RED'][i], a, b))
        for mode, a, b in RED:
            add(f'Red {side} {a}', mode, TRACK, cut(tracks['RED'][i], a, b))
        for mode, a, b in GOLD[i]:
            add(f'Gold {side} {a}', mode, TRACK, cut(tracks['GOLD'][i], a, b))
    # Beside the road the rail takes the lower of its bed and both roads, or the median ripples.
    median = [(r['x'], r['z'], min(r['design_bed'], r['sb_y'], r['nb_y'])) for r in rows if r['s'] >= OPEN]
    add('Red median', 'set', RAIL, median, PAIR)
    # The tracks spread to 13.5 m apart around the Buckhead platforms, past the midline's reach.
    north, _, level = zip(*[(-z, x, y) for x, z, y in median])
    for i, side in enumerate(('west', 'east')):
        add(f'Red median {side}', 'set', TRACK, [(x, z, min(y, float(np.interp(-z, north, level))))
                                                 for x, z, y in cut(tracks['RED'][i], median[0][1], median[-1][1])])
    add('Financial Center court', 'set', 8.4, court(), 1.8)
    add('Lenox southwest cover', 'fill', LENOX_REACH, LENOX_COVER, .1)
    add('GA 13 under I-85', 'set', GA13_REACH, kept(GA13_REACH), 7)
    for end, (line, reach) in GA13_ENDS.items():
        add(f'GA 13 {end} end', 'cap', reach, line, 1.6)
    for west, east, up in BANK:
        reach = GA13_REACH+(west+east)/2
        add(f'GA 13 bank {west} m', 'cap', reach, [(x, z, y+up) for x, z, y in kept(reach, (east-west)/2, OPENED['bounds'])])
    for name, reach, line in arms.cuts():
        add(name, 'cap', reach, line, reach)
    for name, half, points in roads():
        add(name, 'cap', half, points, half)
    rails = [dict(id=f'{name} {side} {a}', points=[[round(v, 2) for v in p] for p in cut(tracks[key][i], a, b)])
             for name, (key, spans) in FAR.items() for i, side in enumerate(('west', 'east')) for a, b in spans[i]]
    source = {'track': {'commit': sha, 'sha256': hashlib.sha256(raw).hexdigest()},
              'median': {'sha256': hashlib.sha256((HERE/'median.csv').read_bytes()).hexdigest()}}
    table = {'about': 'Metres from Five Points and NAVD88. Generated by pipeline/prototypes/ga400/ground.py. Tier: inferred.',
             'source': source, 'runs': runs, 'unwalled': UNWALLED, 'opened': [OPENED, ROADS_OPENED], 'rails': rails}
    table['trees'] = arms.trees()          # tile_strip.py plants these
    (HERE.parents[1]/'scripts/tile_ground.json').write_text(json.dumps(table, separators=(',', ':'))+'\n')
    print(len(runs), 'runs', sum(len(r['points']) for r in runs), 'points')


if __name__ == '__main__':
    main(*sys.argv[1:])
