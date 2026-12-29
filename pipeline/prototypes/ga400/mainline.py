"""Write the road kit's input for the GA 400 mainline: mapped ways with the agreed levels, over the corrected ground.

python mainline.py WORLD OUT
WORLD is a strip bake. Its ground is corrected in memory by the bake's own code. OUT is a scratch file.
"""
import csv
import json
import sys
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point
from shapely.ops import unary_union

from section import Corrected, Ground

HERE = Path(__file__).parent
BOUNDS = dict(minX=1900, maxX=3100, minZ=-11300, maxZ=-6850)


def mainline():
    """Both carriageways' mapped ways in driving order."""
    axes = json.loads((HERE/'axes.json').read_text())
    ways = {k: v for k, v in axes.items() if v['tags'].get('highway') == 'motorway' and v['tags'].get('ref') == 'GA 400'}
    north = lambda k: -ways[k]['pts'][0][1]
    south = lambda k: ways[k]['pts'][-1][1] > ways[k]['pts'][0][1]
    return ways, {'sb': sorted(filter(south, ways), key=north, reverse=True),
                  'nb': sorted((k for k in ways if not south(k)), key=north)}


# Southbound loses its outside lane where the exit to Sidney Marcus Boulevard leaves. The ground is shaped for three
# lanes only down to there, so the drop is drawn over the metres before it: way with three lanes, way with two.
DROP = ('123355333', '484029154', 90)


def drop_early(ways):
    wide, narrow, metres = DROP
    line = LineString(ways[wide]['pts'])
    at = line.length-metres
    joint = list(line.interpolate(at).coords[0])
    before = [p for p in ways[wide]['pts'] if line.project(Point(p)) < at-1]
    after = [p for p in ways[wide]['pts'] if line.project(Point(p)) > at+1]
    return {**ways, wide: {**ways[wide], 'pts': [*before, joint]}, narrow: {**ways[narrow], 'pts': [joint, *after, *ways[narrow]['pts'][1:]]}}

EASE = 3.             # degrees at one mapped point before it is rounded
REACH = 20.            # metres of road either side that share the turn
GROUND = -7680         # south of here the roads are on or beside the bridges, which come with their own change


def rounded(ways, keys):
    """The mapped points are 20 to 60 m apart, so a curve shows a corner at some of them. Round those."""
    line = [(tuple(p), k) for k in keys for p in ways[k]['pts'][:-1]]+[(tuple(ways[keys[-1]]['pts'][-1]), keys[-1])]
    out = {k: [] for k in keys}
    for i, (p, key) in enumerate(line):
        first = i and line[i-1][1] != key
        curve, middle = [p], 0
        if 0 < i < len(line)-1 and p[1] < GROUND:
            p, a, b = (np.array(q) for q in (p, line[i-1][0], line[i+1][0]))
            back, on = np.hypot(*(a-p)), np.hypot(*(b-p))
            u, v = (a-p)/back, (b-p)/on
            # A bend shows more where the edges are closing in, so the lane drop takes all of its own.
            if np.degrees(np.arccos(np.clip(-u@v, -1, 1))) > (2. if key in DROP else EASE):
                near = min(REACH, .45*back, .45*on)
                t = np.linspace(0, 1, 5)[:, None]
                curve = [tuple(q) for q in (1-t)**2*(p+u*near)+2*t*(1-t)*p+t**2*(p+v*near)]
                middle = 2
        if first:
            # The curve passes through the joint: each way takes its half.
            out[line[i-1][1]] += curve[:middle+1]
            out[key] += curve[middle:]
        else:
            out[key] += curve
    return {**ways, **{k: {**ways[k], 'pts': [list(map(float, q)) for q in v]} for k, v in out.items()}}


# Streets, ramps and I-85 lanes that pass under the bridges. Drawn by others: here only so that no column
# lands on them.
UNDER = {'motorway': ('motorway', None), 'motorway_link': ('motorway', 'link'), 'primary': ('primary', None),
         'secondary': ('secondary', None)}


def beneath(roads):
    axes = json.loads((HERE/'axes.json').read_text())
    decks = unary_union([LineString(r['pts']).buffer(12) for r in roads if r['pts'][0][1] > -8000 or r['pts'][-1][1] > -8000])
    ways, out = {}, []
    for key, v in axes.items():
        kind = UNDER.get(v['tags'].get('highway'))
        if not kind or v['tags'].get('ref') == 'GA 400' or v['tags'].get('bridge') or len(v['pts']) < 2:
            continue
        if LineString(v['pts']).intersection(decks).length < 5:
            continue
        cls, sub = kind
        pts = [[round(p[0], 3), round(p[1], 3)] for p in v['pts']]
        if cls == 'motorway':
            ways[key] = dict(version=1, lanes=int(v['tags'].get('lanes', 1)), link=sub == 'link', road='I-85', kind='ground', hov=False, pts=pts)
        out.append(dict(way=int(key), cls=cls, kind='ground', name=v['tags'].get('name'), pts=pts, **({'sub': sub} if sub else {})))
    return ways, out


def main(world, out):
    ways, order = mainline()
    ways = drop_early(ways)
    for keys in order.values():
        ways = rounded(ways, keys)
    with (HERE/'carriageways.csv').open() as f:
        rows = list(csv.DictReader(f))
    result, roads = {}, []
    for run, keys in order.items():
        line = np.array([[float(r[k]) for k in ('x', 'z', 'tread')] for r in rows if r['run'] == run])
        axis = LineString(line[:, :2])
        along = [axis.project(Point(p)) for p in line[:, :2]]
        for last, key in zip([None, *keys], keys):
            w, tags = ways[key], ways[key]['tags']
            if last and ways[last]['pts'][-1] != w['pts'][0]:
                raise ValueError(f'Gap in the mainline before {key}')
            bridge = bool(tags.get('bridge'))
            # Keep the mapped line. Add a level point only where a straight grade would miss the survey
            # profile by more than 2 cm: every extra point is another row of road triangles.
            shape = LineString(w['pts'])
            at = sorted({0., shape.length, *(shape.project(Point(q)) for q in w['pts'][1:-1])})
            level = lambda s: float(np.interp(axis.project(shape.interpolate(s)), along, line[:, 2]))
            fine = np.arange(0, shape.length, 2.)
            true = np.array([level(s) for s in fine])
            while True:
                miss = np.abs(np.interp(fine, at, [level(s) for s in at])-true)
                if miss.max() <= .02:
                    break
                at = sorted({*at, float(fine[miss.argmax()])})
            pts = [[*shape.interpolate(s).coords[0], level(s)] for s in at]
            result[key] = dict(version=1, lanes=int(tags['lanes']), link=False, road='GA 400', kind='bridge' if bridge else 'ground',
                               hov=False, pts=[[round(v, 3) for v in p[:2]] for p in pts])
            roads.append(dict(way=int(key), cls='motorway', kind='bridge', name=tags.get('name'), rampApproach=not bridge,
                              span=bridge, run=run, pts=result[key]['pts'], deckNavd88M=[round(p[2], 3) for p in pts]))
    ground = Corrected(Ground(world))
    b = BOUNDS
    xs, zs = np.arange(b['minX'], b['maxX']+1, 5), np.arange(b['minZ'], b['maxZ']+1, 5)
    heights = [round(ground(x, z)*100-25000) for z in zs for x in xs]
    manifest = dict(version=1, bounds=b, vertical=dict(crs='EPSG:5703', sceneZeroNavd88M=323.8),
                    encoding='signed int16 little-endian', scaleM=.01, offsetM=250, noData=-32768,
                    rows=len(zs), cols=len(xs), stepM=5, sha256='ga400-mainline')
    under, others = beneath(roads)
    # Two files, because one run has one table of motorways: a ramp in it opens the main road's guard and
    # moves its edge, and the ramps are not drawn yet.
    for name, extra, table in (('mainline', [], {}), ('supports', others, under)):
        patch = dict(manifest=manifest, heights=heights, roads=roads+extra, rail=[])
        path = Path(out) if name == 'mainline' else Path(out).with_suffix('.supports.json')
        path.write_text(json.dumps(dict(ways={**result, **table}, patches={name: patch})))
    print('beneath', [(r['way'], r['cls'], r.get('sub')) for r in others])
    print({r['way']: (r['run'], len(r['pts']), r['span']) for r in roads})


if __name__ == '__main__':
    main(*sys.argv[1:])
