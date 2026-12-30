"""Write the road kit's input for one road: mapped ways with the agreed levels, over the corrected ground.

python mainline.py WORLD OUT [i85]     # GA 400 unless told otherwise
WORLD is a strip bake. Its ground is corrected in memory by the bake's own code. OUT is a scratch file.
"""
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np
from shapely import get_parts
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union

import arms
import decks
from i85 import chains
from section import Corrected, Ground

HERE = Path(__file__).parent
LIFT = .12          # the kit draws a road this far over its level
# The strip, and I-85's 300 m past its south edge, so the kit draws the road across the edge. mainline_pack.py cuts it
# there. Midtown's side draws the same ways at the same levels (i85-join.json).
CITY = {'38982156', '369529892'}
REACH = unary_union([box(-1000, -11300, 3500, -6500), box(1800, -6500, 3500, -6300)])
# Each road: its map name, its levels, and the window of ground the kit gets.
AREA = dict(minX=1780, maxX=3500, minZ=-11300, maxZ=-6300)
ROADS = {
    'ga400': ('GA 400', 'carriageways.csv', AREA),
    'i85': ('I 85', 'i85.csv', AREA),
    'ga13': ('GA 13', 'ga13.csv', AREA),
}


# The ramps each road is drawn with. The kit sees them together, so it opens the guard and widens the road where one
# leaves. Not here, and painted: the other short turn lanes at Lenox Road and
# Sidney Marcus, where the kit leaves holes at the forks, and GA 13's other ramps.
RAMPS = {
    'ga400': ('963910199', '963910198', '29346974', '885011444', '885011445', '678209709', '187141950', '884708288',      # Lenox Road
              '9236295', '1016564628', '975651169', '975651170',                                              # Sidney Marcus
              '274792331', '274792332', '274792333', '274792330', '493157850', '493157851', '274792329', '369529883', '274792328',  # I-85
              '46868871', '38985094', '96024372', '9234700', '96024373'),                                                  # I-85 to GA 13
    'i85': ('38985087', '543459736', '637254521'),
    'ga13': (),
}
PARTLY = {'543459736', '96024372', '9234700'}      # only the climb to the bridge is drawn
# Two mapped ways drawn as one, with this many lanes: the map says 2 for 56 m and then 4, and the kit pinches the road
# to a point where they meet.
JOINED = {'1016564628': ('957066458', 3)}
# These two part from one road of two lanes, each in its own lane. The map starts both in the middle of it.
ABREAST, LANE = {'369529883': -1, '46868871': 1}, 3.55
OTHER = {'ga400': 'i85', 'i85': 'ga400', 'ga13': 'i85'}
SLACK = .05         # metres a ramp's straight grades may miss its survey levels


def beside(road):
    """Eases a ramp to the road's own level while the two share pavement. The road is drawn level across, and its survey
    level there differs from the ramp's by up to 14 cm of crossfall, or 1 m where 637254521 dives away early."""
    ways, order = mainline(road)
    with (HERE/ROADS[road][1]).open() as f:
        rows = list(csv.DictReader(f))
    lines = []
    for run, keys in order.items():
        q = np.array([[float(r[k]) for k in ('x', 'z', 'tread')] for r in rows if r['run'] == run])
        axis = LineString(q[:, :2])
        lines.append((axis, [axis.project(Point(p)) for p in q[:, :2]], q[:, 2],
                      [(LineString(ways[k]['pts']), int(ways[k]['tags']['lanes'])*3.55/2+2) for k in keys]))

    def ease(p, y, half):
        for axis, along, level, parts in lines:
            gap = min(line.distance(p)-wide for line, wide in parts)-half
            miss = float(np.interp(axis.project(p), along, level))-y
            # A flyover crossing far above or below is left alone.
            y += miss*float(np.clip(1-gap/4, 0, 1)*np.clip((1.6-abs(miss))/.4, 0, 1))
        return y
    return ease


def drawn_line(key, pts):
    """A ramp's mapped line, moved where two ramps start in one lane."""
    if key in ABREAST:
        line, out = LineString(pts), []
        for s in sorted({*np.arange(0, 41, 5.), *(line.project(Point(p)) for p in pts)}):
            p, q = (np.array(line.interpolate(v).coords[0]) for v in (max(0, s-.5), s+.5))
            n = np.array([-(q-p)[1], (q-p)[0]])/np.hypot(*(q-p))
            t = min(1, s/40)
            out.append(tuple(np.round(np.array(line.interpolate(s).coords[0])-n*LANE/2*ABREAST[key]*(1-t*t*(3-2*t)), 3)))
        return out
    return pts


def ramps(road):
    """Each ramp way inside the strip: its line as [x, z, level], and whether it is a bridge."""
    axes = json.loads((HERE/'axes.json').read_text())
    rows = {}
    for name in ('ramps.csv', 'i85-ramps.csv'):
        with (HERE/name).open() as f:
            for r in csv.DictReader(f):
                rows.setdefault(r['way'], []).append([float(r[k]) for k in ('x', 'z', 'tread')])
    out, ease, streets = {}, beside(road), decks.load()
    for key in RAMPS[road]:
        more, lanes = JOINED.get(key, (None, int(axes[key]['tags'].get('lanes') or 1)))
        seen = np.array(rows[key]+(rows[more][1:] if more else []))
        axis = LineString(seen[:, :2])
        mapped = [tuple(p[:2]) for p in axes[key]['pts']+(axes[more]['pts'][1:] if more else [])]
        whole = LineString(drawn_line(key, mapped))
        ends = sorted(whole.project(Point(p)) for p in (seen[0, :2], seen[-1, :2]))
        if key in ABREAST:
            ends = 0, whole.length
        line = substring(whole, *ends).intersection(box(-1000, -11300, 3500, -6500))
        if line.geom_type != 'LineString' or line.length < 1:
            raise ValueError(f'Ramp {key} leaves the strip')
        along = [axis.project(Point(p)) for p in seen[:, :2]]
        surveyed = lambda p: float(np.interp(axis.project(p), along, seen[:, 2]))
        if key in arms.CHANGES:
            # arms.py draws its first metres, where a turn lane of Lenox Road joins it.
            line = max(get_parts(line.difference(Polygon(arms.AREAS['Lenox Road over GA 400']))), key=lambda q: q.length)
        # A ramp that starts from a street deck begins at the deck's edge and level, not at the street's centreline.
        street = [d for d in streets if any(d.shape.contains(Point(p)) and abs(float(d.level(*p))-surveyed(Point(p))) < 2 for p in (line.coords[0], line.coords[-1]))]
        for d in street:
            line = max(get_parts(line.difference(d.shape.buffer(-.2))), key=lambda q: q.length)

        def level(s):
            p = line.interpolate(s)
            y = ease(p, surveyed(p), lanes*3.55/2+1.2)
            for d in street:
                for end in (0., line.length):
                    q = line.interpolate(end)
                    if d.shape.distance(q) < .5:
                        y += (float(d.level(q.x, q.y))+decks.LIFT-LIFT-surveyed(q))*max(0., 1-abs(s-end)/20)
            return y
        at = sorted({0., line.length, *(line.project(Point(p)) for p in line.coords)})
        fine = np.arange(0, line.length, 2.)
        true = np.array([level(s) for s in fine])
        while True:
            miss = np.abs(np.interp(fine, at, [level(s) for s in at])-true)
            if miss.max() <= SLACK:
                break
            at = sorted({*at, float(fine[miss.argmax()])})
        out[key] = [[*line.interpolate(s).coords[0], level(s)] for s in at], bool(axes[key]['tags'].get('bridge')), lanes
    return out


def inside(pts):
    """A mapped line within REACH."""
    line = LineString([p[:2] for p in pts]).intersection(REACH)
    return [] if line.is_empty or line.length < 1 else [[round(v, 3) for v in p] for p in line.coords]


def mainline(road='ga400'):
    """Both carriageways' mapped ways in driving order."""
    axes = json.loads((HERE/'axes.json').read_text())
    if road != 'ga400':
        order = {run: [k for k in keys if inside(axes[k]['pts'])] for run, keys in chains(axes, ROADS[road][0]).items()}
        return {k: {**axes[k], 'pts': inside(axes[k]['pts'])} for keys in order.values() for k in keys}, order
    ways = {k: v for k, v in axes.items() if v['tags'].get('highway') == 'motorway' and v['tags'].get('ref') == 'GA 400'}
    north = lambda k: -ways[k]['pts'][0][1]
    south = lambda k: ways[k]['pts'][-1][1] > ways[k]['pts'][0][1]
    return ways, {'sb': sorted(filter(south, ways), key=north, reverse=True),
                  'nb': sorted((k for k in ways if not south(k)), key=north)}


EASE = 3.             # degrees at one mapped point before it is rounded
TURN = 20.             # metres of road either side that share the turn
BESIDE = 15.           # metres between centrelines where a ramp and the road still share pavement


def rounded(ways, keys, beside_ramps):
    """The mapped points are 20 to 60 m apart, so a curve shows a corner at some of them. Round those,
    but not beside a ramp, which was laid against the road as mapped."""
    line = [(tuple(p), k) for k in keys for p in ways[k]['pts'][:-1]]+[(tuple(ways[keys[-1]]['pts'][-1]), keys[-1])]
    out = {k: [] for k in keys}
    for i, (p, key) in enumerate(line):
        first = i and line[i-1][1] != key
        curve, middle = [p], 0
        if 0 < i < len(line)-1 and not beside_ramps.contains(Point(p)):
            p, a, b = (np.array(q) for q in (p, line[i-1][0], line[i+1][0]))
            back, on = np.hypot(*(a-p)), np.hypot(*(b-p))
            u, v = (a-p)/back, (b-p)/on
            if np.degrees(np.arccos(np.clip(-u@v, -1, 1))) > EASE:
                near = min(TURN, .45*back, .45*on)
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


def beneath(roads, ref):
    axes = json.loads((HERE/'axes.json').read_text())
    decks = unary_union([LineString(r['pts']).buffer(12) for r in roads if r['pts'][0][1] > -8000 or r['pts'][-1][1] > -8000 or ref != 'GA 400'])
    ways, out = {}, []
    for key, v in axes.items():
        kind = UNDER.get(v['tags'].get('highway'))
        if not kind or v['tags'].get('ref') == ref or v['tags'].get('bridge') or len(v['pts']) < 2:
            continue
        if LineString(v['pts']).intersection(decks).length < 5:
            continue
        cls, sub = kind
        pts = [[round(p[0], 3), round(p[1], 3)] for p in v['pts']]
        if cls == 'motorway':
            ways[key] = dict(version=1, lanes=int(v['tags'].get('lanes', 1)), link=sub == 'link', road='I-85', kind='ground', hov=False, pts=pts)
        out.append(dict(way=int(key), cls=cls, kind='ground', name=v['tags'].get('name'), pts=pts, **({'sub': sub} if sub else {})))
    return ways, out


def past_the_edge(grid, xs, zs):
    """City's own ground south of the strip (square east-s1), and its last column carried on west of x 1800."""
    folder = HERE.parents[2]/'web/public/data/scene/square-board/east-s1'
    m = json.loads((folder/'ground.json').read_text())
    b, step = m['bounds'], m['stepM']
    h = np.fromfile(folder/'ground.i16', '<i2').reshape(m['rows'], m['cols'])*m['scaleM']+m['offsetM']
    for j, z in enumerate(zs):
        for i, x in enumerate(xs):
            if math.isnan(grid[j, i]) and z >= b['minZ']:
                grid[j, i] = h[round((z-b['minZ'])/step), max(0, round((x-b['minX'])/step))]
    for row in grid:
        good = np.flatnonzero(~np.isnan(row))
        row[:] = np.interp(np.arange(len(row)), good, row[good])
    return grid


def laid(road):
    """A road and its ramps as the kit takes them: its table of motorways, and each way's line and levels."""
    ref, levels, _ = ROADS[road]
    ways, order = mainline(road)
    if road == 'ga400':
        beside_ramps = unary_union([LineString([p[:2] for p in pts]) for pts, _, _ in ramps(road).values()]).buffer(BESIDE)
        for keys in order.values():
            ways = rounded(ways, keys, beside_ramps)
    with (HERE/levels).open() as f:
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
            # City already holds the two ways that cross the edge. The kit takes their width and lanes from there.
            result[key] = dict(version=1, lanes=int(tags['lanes']), link=False, road=ref.replace('I ', 'I-'), kind='bridge' if bridge else 'ground',
                               hov=False, pts=[[round(v, 3) for v in p[:2]] for p in pts])
            roads.append(dict(way=int(key), cls='motorway', kind='bridge', name=tags.get('name'), rampApproach=not bridge,
                              span=bridge, run=run, pts=result[key]['pts'], deckNavd88M=[round(p[2], 3) for p in pts]))
    main = list(result)
    for key, (pts, bridge, lanes) in ramps(road).items():
        flat = [[round(v, 3) for v in p[:2]] for p in pts]
        # The kit only sees a join where both lines hold the very same point, and some differ by 3 mm.
        # Not on a bridge: there the kit would bend the ramp's levels to the road's, 30 cm off the survey.
        for end in () if bridge else (0, -1):
            flat[end] = next((q for k in main for q in result[k]['pts'] if math.dist(q, flat[end]) < .02), flat[end])
        result[key] = dict(version=1, lanes=lanes, link=True, road=ref.replace('I ', 'I-'), kind='bridge' if bridge else 'ground', hov=False, pts=flat)
        roads.append(dict(way=int(key), cls='motorway', sub='link', kind='bridge', name=None, rampApproach=not bridge, span=bridge,
                          run='ramp '+key, pts=flat, deckNavd88M=[round(p[2], 3) for p in pts]))
    return result, roads


def main(world, out, road='ga400'):
    ref, _, b = ROADS[road]
    result, roads = laid(road)
    # Where the two roads and their ramps meet, the kit has to see both. mainline_pack.py keeps this road's faces.
    other, beyond = laid(OTHER[road])
    ground = Corrected(Ground(world))
    xs, zs = np.arange(b['minX'], b['maxX']+1, 5), np.arange(b['minZ'], b['maxZ']+1, 5)
    grid = np.array([[ground(x, z) for x in xs] for z in zs])
    grid = past_the_edge(grid, xs, zs)
    heights = [round(h*100-25000) for h in grid.ravel()]
    manifest = dict(version=1, bounds=b, vertical=dict(crs='EPSG:5703', sceneZeroNavd88M=323.8),
                    encoding='signed int16 little-endian', scaleM=.01, offsetM=250, noData=-32768,
                    rows=len(zs), cols=len(xs), stepM=5, sha256=road+'-mainline')
    under, others = beneath(roads, ref)
    # A ramp drawn here is not also a lane beneath. Where only its end is drawn, its painted rest still is, and goes
    # by its own number: the kit knows one line per way.
    mine = {*RAMPS[road], *(more for more, _ in JOINED.values())}
    others = [r for r in others if str(r['way']) not in mine or str(r['way']) in PARTLY]
    under = {k: v for k, v in under.items() if k not in mine}
    for r in others:
        key = str(r['way'])
        if key in RAMPS[road]:
            rest = LineString(r['pts']).difference(LineString(result[key]['pts']).buffer(.05))
            r.update(way=int(key+'0'), pts=[[round(v, 3) for v in p] for p in rest.coords])
            under[key+'0'] = {**result[key], 'kind': 'ground', 'pts': r['pts']}
    if road == 'ga400':
        # I-85 and its ramps are bridges here too, below GA 400 and the flyovers. No column may stand on them.
        axes, (ways, runs) = json.loads((HERE/'axes.json').read_text()), mainline('i85')
        decks = {k: (ways[k]['pts'], int(axes[k]['tags']['lanes']), False) for keys in runs.values() for k in keys if ways[k]['tags'].get('bridge')}
        decks |= {k: (pts, lanes, True) for k, (pts, bridge, lanes) in ramps('i85').items() if bridge}
        for key, (pts, lanes, link) in decks.items():
            flat = [[round(v, 3) for v in p[:2]] for p in pts]
            under[key+'0'] = dict(version=1, lanes=lanes, link=link, road='I-85', kind='ground', hov=False, pts=flat)
            others.append(dict(way=int(key+'0'), cls='motorway', kind='ground', name=None, pts=flat, **({'sub': 'link'} if link else {})))
    # Two files, because one run has one table of motorways: a lane beneath in it would open a guard above.
    for name, extra, table in (('mainline', beyond, other), ('supports', others, under)):
        patch = dict(manifest=manifest, heights=heights, roads=roads+extra, rail=[])
        path = Path(out) if name == 'mainline' else Path(out).with_suffix('.supports.json')
        path.write_text(json.dumps(dict(ways={k: v for k, v in {**result, **table}.items() if k not in CITY}, patches={name: patch})))
    print('beneath', [(r['way'], r['cls'], r.get('sub')) for r in others])
    print({r['way']: (r['run'], len(r['pts']), r['span']) for r in roads})


if __name__ == '__main__':
    main(*sys.argv[1:])
