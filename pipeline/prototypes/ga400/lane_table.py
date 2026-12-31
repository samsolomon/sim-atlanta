"""The lanes of GA 400, I-85, their ramps and the streets on the two decks, as drawn, for the traffic layer.

Usage: python3 lane_table.py KIT-LANES.json [BEFORE.json]     (GA400_OUT of mainline.study.ts writes it beside the kit's meshes)
Writes lane-table.json, which is no part of any page: the traffic layer packs what it needs. With the table in use
BEFORE, `since` names it and the lanes that are new, changed or gone.
"""
import gzip
import hashlib
import json
import math
import sys
from pathlib import Path
import numpy as np
import shapely as sh
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1]/'scripts')]
import arms  # noqa: E402
import decks  # noqa: E402
import lenox_west  # noqa: E402

NORTH, EAST, SOUTH = -11300, 3500, -6500        # where the strip's roads end
FLAT = .03          # a lane's points thin out to this, across and up
REACH = 2.4         # a lane leads into another whose start lies this near its end: half a lane where the count changes
REACH_STREET = 3     # the same where a street lane turns at a corner
BESIDE = 7.2        # a lane that stops beside another gives way into it from this near
ONTO = 1            # a lane that ends this near the middle of another runs onto it, at the edge of a deck's area too
SLIT = 6            # a break in the drawn road this short, at a joint, does not end a lane
TURN = math.cos(math.radians(50))
MAIN = {'ga400': 'GA 400', 'i85': 'I-85'}


def tread(colour):
    """Which faces are road: asphalt, also on its way to ground paint where a street ends, and the pale decks."""
    return (colour == decks.ROAD).all(1) | (colour == decks.PALE).all(1) | arms.blend(colour)


class Treads:
    """The packed road surfaces, to read a height at a point."""
    def __init__(self):
        from test_ga400_i85 import pack
        # Mirror strip_road's replacement of the painted throat on both tiers.
        legs, tri, colour = pack('lenox-west.json.gz')
        leg = legs[lenox_west.KEY]
        self.west = tri[colour[:, 0] == 23]
        some = [self.west]
        cells, tri, colour = pack('mainline.json.gz')
        keep = tread(colour)
        offset = 0
        for key, cell in cells.items():
            if key == lenox_west.KEY:
                if hashlib.sha256(json.dumps(cell, sort_keys=True).encode()).hexdigest() != leg['source']:
                    raise ValueError('Stale Lenox west replacement')
                keep[offset + np.array(leg['remove'])] = False
                break
            offset += len(cell['idx'])//3
        else:
            raise ValueError('Missing Lenox west source cell')
        some.append(tri[keep])
        _, tri, colour = pack('i85.json.gz')
        some.append(tri[tread(colour)])
        tri = np.concatenate(some)
        n = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0])
        self.tri = tri[np.abs(n[:, 1]) > .8*np.linalg.norm(n, axis=1)]
        self.tree = sh.STRtree(sh.polygons(self.tri[:, :, [0, 2]]))

    def at(self, x, z, near):
        """The surface nearest a height, or None."""
        best = None
        for k in self.tree.query(sh.Point(x, z), predicate='intersects'):
            a, b, c = self.tri[k]
            m = np.array([[b[0]-a[0], c[0]-a[0]], [b[2]-a[2], c[2]-a[2]]])
            if abs(np.linalg.det(m)) > 1e-6:
                u, v = np.linalg.solve(m, [x-a[0], z-a[2]])
                y = a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])
                if best is None or abs(y-near) < abs(best-near):
                    best = y
        return best


def thin(p):
    """Fewer points, none of the lane further off than FLAT."""
    keep, stack = {0, len(p)-1}, [(0, len(p)-1)]
    while stack:
        a, b = stack.pop()
        if b-a < 2:
            continue
        d = p[b]-p[a]
        t = np.clip((p[a+1:b]-p[a])@d/max(d@d, 1e-9), 0, 1)
        off = np.linalg.norm(p[a+1:b]-p[a]-t[:, None]*d, axis=1)
        k = a+1+int(off.argmax())
        if off.max() > FLAT:
            keep.add(k)
            stack += [(a, k), (k, b)]
    return p[sorted(keep)]


def runs(p, treads, near):
    """The longest stretch of a lane that lies on drawn road, at its height."""
    y = [treads.at(q[0], q[1], n) for q, n in zip(p, near)]
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    ok = np.array([v is not None and abs(v-n) < .6 for v, n in zip(y, near)])
    if not ok.any():
        return np.empty((0, 3))
    # Between and past the points on the road, the mapped level carries on, at the drawn road's distance from it.
    y = near+np.interp(s, s[ok], np.array([v-n for v, n, k in zip(y, near, ok) if k]))
    split = np.flatnonzero(np.diff(s[ok]) > SLIT)
    on = np.flatnonzero(ok)
    a, b = max(zip([on[0], *on[split+1]], [*on[split], on[-1]]), key=lambda r: s[r[1]]-s[r[0]])
    a = 0 if s[a] < SLIT else a
    b = len(p)-1 if s[-1]-s[b] < SLIT else b
    return np.c_[p, y][a:b+1]


def lead(lane, p):
    """Puts what the street deck draws of a ramp before the part the ramp's own strip has."""
    first, on = lane['raw'][0], (lane['raw'][1]-lane['raw'][0])[:2]
    before = p[(p[:, :2]-first[:2])@on/np.hypot(*on) < -.5]
    if len(before):
        if np.hypot(*(before[-1]-first)[:2]) > SLIT or abs(before[-1][2]-first[2]) > .3:
            raise ValueError(f"The two parts of way {lane['way']} do not meet")
        lane['raw'] = np.r_[before, lane['raw']]


def through(streets):
    """Lanes of each mapped piece. A short piece inside the junction carries what the road before and after it carries."""
    ways = streets.data['ways']
    head = lambda k, e: (lambda q: (q[1]-q[0] if e == 0 else q[-1]-q[-2])/np.hypot(*(q[1]-q[0] if e == 0 else q[-1]-q[-2])))(np.array(ways[k]['pts']))
    after = {k: [n for n in ways if np.hypot(*np.subtract(ways[n]['pts'][0], w['pts'][-1])) < .3 and head(n, 0)@head(k, 1) > math.cos(math.radians(35))] for k, w in ways.items()}
    up, down = ({k: w['lanes'] for k, w in ways.items()} for _ in range(2))
    for _ in range(6):
        for k, some in after.items():
            for n in some:
                if 'deck' in ways[n]:
                    up[n] = max(up[n], up[k])
                if 'deck' in ways[k]:
                    down[k] = max(down[k], down[n])
    return {k: max(w['lanes'], min(up[k], down[k])) if 'deck' in w else w['lanes'] for k, w in ways.items()}


def whole(kit):
    """The kit may lay one mapped way as several strips, end to end. A lane is one line, so put them together again."""
    out = {}
    for r in kit:
        way, had = str(r['way']), out.get(str(r['way']))
        if not had:
            out[way] = dict(way=r['way'], lanes=[dict(v) for v in r['lanes']])
            continue
        pairs = list(zip(had['lanes'], r['lanes']))
        meet = lambda a, b: math.dist(a['points'][-1][:2], b['points'][0][:2]) < .1
        if len(had['lanes']) != len(r['lanes']) or not (all(meet(a, b) for a, b in pairs) or all(meet(b, a) for a, b in pairs)):
            raise ValueError(f'Strips of way {way} do not meet')
        for a, b in pairs:
            first, last = (a, b) if meet(a, b) else (b, a)
            a.update(points=first['points']+last['points'][1:], next=last['next'])
    return out.values()


def build(kit):
    import mainline
    treads, lanes = Treads(), {}
    levels, road_of = {}, {}
    for road in ('ga400', 'i85'):
        for q in mainline.laid(road)[1]:
            levels[str(q['way'])] = (sh.LineString(q['pts']), np.array(q['deckNavd88M']))
            road_of[str(q['way'])] = (MAIN[road], 'ramp' if q['run'].startswith('ramp') else 'main')
    def level(way, p):
        line, y = levels[way]
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(line.coords), axis=0).T))]
        return np.interp([line.project(sh.Point(q)) for q in p], s, y)+decks.LIFT
    def dense(p):
        line = sh.LineString(p)
        s = np.unique(np.r_[np.arange(0, line.length, 3), line.length, [line.project(sh.Point(q)) for q in p]].round(4))
        return np.array([line.interpolate(v).coords[0] for v in s])
    def add(way, k, count, p, near, **more):
        got = runs(p, treads, near)
        if len(got) > 1:
            lanes[f'{way}/{k}'] = dict(way=int(way), lane=k, lanes=count, **more, raw=got)
    for r in whole(r for r in kit if str(r['way']) in levels):
        way = str(r['way'])
        if way in levels:
            for k, lane in enumerate(r['lanes']):
                p = dense([q[:2] for q in lane['points']])
                add(way, k, len(r['lanes']), p, level(way, p), road=road_of[way][0], kind=road_of[way][1], kit=[f'{a}/{b}' for a, b in lane['next']])
    edges = [sh.box(-1e5, NORTH, EAST, SOUTH).exterior]
    for s in arms.load():
        count_of = through(s)
        edges.append(s.area.exterior)
        for way, (mid, n, half, _, _) in s.lanes.items():
            count = count_of[way]
            drawn = way in levels       # 187141950: a ramp, but its first metres are drawn with the deck
            for k in range(count):
                p = dense(mid+n*((k+.5-count/2)*decks.LANE))
                on = sh.contains_xy(s.deck.shape, p[:, 0], p[:, 1])
                p = p[on | sh.contains_xy(s.area, p[:, 0], p[:, 1])]
                if len(p) > 1:
                    near = np.where(sh.contains_xy(s.deck.shape, p[:, 0], p[:, 1]), s.deck.level(*p.T), s.level(p))+decks.LIFT
                    if drawn:
                        lead(lanes[f'{way}/{k}'], runs(p, treads, near))
                    else:
                        add(way, k, count, p, near, road=s.deck.name.split(' over')[0], kind='street', kit=[])
    # 29347048 enters from the north. The last panel replaces the first
    # 24 m of 678209709, already traced by the kit. Stop at the way joint.
    # Each panel's first and last vertices are the west/east leading corners.
    panels = treads.west.reshape(-1, 2, 3, 3)
    west, east = panels[:, 0, 0], panels[:, 1, 2]
    center = (west+east)/2
    for k, side in enumerate((1, -1)):
        p = center[:, [0, 2]].copy()
        p[:, 0] += side * (east[:, 0]-west[:, 0]) * decks.LANE/(4*(decks.LANE+lenox_west.SHOULDER))
        p = dense(p)
        add('29347048', k, 2, p, np.interp(p[:, 1], center[:, 2], center[:, 1]),
            road='GA 400', kind='ramp', kit=[f'678209709/{k+1}'])
    # The two outer lanes only open on the four-lane kit, beyond the
    # final skew joint. Their projected lines otherwise run on the shoulders.
    a, b = panels[-1, 0, 1:3, :][:, [0, 2]]
    forward = np.array([a[1]-b[1], b[0]-a[0]]) / np.linalg.norm(b-a)
    for k in (0, 3):
        ramp = lanes[f'678209709/{k}']
        raw = ramp['raw']
        ramp['raw'] = raw[(raw[:, :2]-a) @ forward >= -.1]
    join(lanes, edges)
    out = []
    for name, v in lanes.items():
        p = v.pop('raw')
        del v['kit']
        out.append(dict(id=name, **v, points=thin(p).round(2).tolist()))
    for v in out:
        # At the end of the drawn area: the heading in driving order, and the climb in metres per metre.
        for end, (a, b) in dict(starts=(0, 1), stops=(-2, -1)).items():
            if v.get(end) == 'edge':
                d = np.subtract(v['points'][b], v['points'][a])
                v[end+'Heading'] = [round(float(q), 4) for q in d/np.hypot(*d[:2])]
    packs = {name: (HERE/f'{name}.json.gz').read_bytes() for name in ('mainline', 'i85')}
    return dict(lenoxWestSha256=hashlib.sha256((HERE/'lenox-west.json.gz').read_bytes()).hexdigest(),
                tier='inferred', laneWidthM=decks.LANE, levels='NAVD88 metres, the drawn tread', cityZeroM=323.8,
                packs={name: hashlib.sha256(b).hexdigest() for name, b in packs.items()},
                i85Squares=sorted(json.loads(gzip.decompress(packs['i85']))), through=routes(out), lanes=out)


def routes(lanes):
    """Every way through on the main roads alone, from one end of the drawn area to another."""
    of, out = {v['id']: v for v in lanes if v['kind'] == 'main'}, []
    def go(chain):
        v = of[chain[-1]]
        if v.get('stops') == 'edge':
            out.append(chain)
        for n in v['next']:
            if n in of and n not in chain:
                go([*chain, n])
    for k, v in of.items():
        if v.get('starts') == 'edge':
            go([k])
    return out


def join(lanes, edges):
    """next: lanes that carry straight on. into: the lane a stopping lane gives way to, and where along it."""
    heads = {k: v['raw'][0] for k, v in lanes.items()}
    ways = lambda p, a: (p[a+1]-p[a])[:2]/max(np.hypot(*(p[a+1]-p[a])[:2]), 1e-9)
    lines = {k: sh.LineString(v['raw'][:, :2]) for k, v in lanes.items()}
    fed = set()
    for k, v in lanes.items():
        tail, d = v['raw'][-1], ways(v['raw'], len(v['raw'])-2)
        v['next'] = [n for n in v['kit'] if n in lanes and np.hypot(*(heads[n]-tail)[:2]) < 4 and abs(heads[n][2]-tail[2]) < .6]
        if not v['next']:
            some = [(np.hypot(*(h-tail)[:2]), n) for n, h in heads.items() if n != k and lanes[n]['way'] != v['way'] and abs(h[2]-tail[2]) < .6 and ways(lanes[n]['raw'], 0)@d > TURN]
            for off, n in sorted(some):
                if off < (REACH_STREET if v['kind'] == lanes[n]['kind'] == 'street' else REACH) and lanes[n]['way'] not in {lanes[o]['way'] for o in v['next']}:
                    v['next'].append(n)
        fed.update(v['next'])
    def beside(k, p, d):
        best = None
        for n, line in lines.items():
            # Within its own road a lane gives way only where the road narrows: the other one goes on past it.
            if n == k or lanes[n]['way'] == lanes[k]['way'] and min(line.project(sh.Point(p[:2])), line.length-line.project(sh.Point(p[:2]))) < 2:
                continue
            at = line.project(sh.Point(p[:2]))
            off = line.distance(sh.Point(p[:2]))
            raw = lanes[n]['raw']
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(raw[:, :2], axis=0).T))]
            i = min(max(int(np.searchsorted(s, at))-1, 0), len(s)-2)
            if off < BESIDE and abs(np.interp(at, s, raw[:, 2])-p[2]) < .8 and ways(raw, i)@d > math.cos(math.radians(25)) and (best is None or off < best[0]):
                best = off, n, round(at, 1)
        return best and dict(lane=best[1], atM=best[2], off=best[0])
    def open_end(v, p):
        # Lenox Road's outer lanes run out where the street narrows into the painted one.
        return min(e.distance(sh.Point(p[:2])) for e in edges) < (arms.LEAVE+2 if v['kind'] == 'street' and 'Lenox' in v['road'] else 6)
    for k, v in lanes.items():
        p = v['raw']
        for free, q, d, lead, end in ((not v['next'], p[-1], ways(p, len(p)-2), 'into', 'stops'), (k not in fed, p[0], ways(p, 0), 'from', 'starts')):
            b = beside(k, q, d) if free else None
            on = b and b.pop('off') < ONTO
            if free and open_end(v, q) and not on:
                v[end] = 'edge'
            elif b:
                v[lead] = b
            elif free:
                # At a junction with a street of another direction, or where the road carries on as ground paint.
                near = [n for n, line in lines.items() if n != k and lanes[n]['way'] != v['way'] and lanes[n]['kind'] == 'street' and line.distance(sh.Point(q[:2])) < BESIDE]
                level = any(abs(lanes[n]['raw'][np.hypot(*(lanes[n]['raw'][:, :2]-q[:2]).T).argmin(), 2]-q[2]) < .8 for n in near)
                v[end] = 'junction' if level else 'paint'


def since(before, table):
    """What differs from an earlier table, for those who checked their work against it."""
    a, b = ({v['id']: v for v in t['lanes']} for t in (json.loads(before), table))
    return dict(sha256=hashlib.sha256(before).hexdigest(), added=sorted(b.keys()-a.keys()), removed=sorted(a.keys()-b.keys()),
                changed=sorted(k for k in a.keys() & b.keys() if a[k] != b[k]))


if __name__ == '__main__':
    table = build(json.loads(Path(sys.argv[1]).read_text()))
    if len(sys.argv) > 2:
        table['since'] = since(Path(sys.argv[2]).read_bytes(), table)
    rows = ',\n'.join(json.dumps(v, separators=(',', ':')) for v in table.pop('lanes'))
    (HERE/'lane-table.json').write_text(json.dumps(table)[:-1]+', "lanes": [\n'+rows+'\n]}\n')
    print(rows.count('\n')+1, 'lanes', (HERE/'lane-table.json').stat().st_size//1024, 'KB')
