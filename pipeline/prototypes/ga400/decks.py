"""The street decks over GA 400: flat slabs with the main road's guard, depth and columns. mainline_pack.py adds them.

Each deck is one sloping plane inside an outline, both from lidar (decks.json). Its landings run LAP metres on over
the retaining walls' tops. Columns stand in two lines, between each road and its nearest track.
"""
import csv
import json
from pathlib import Path

import numpy as np
import shapely as sh
import shapely.ops
from scipy.interpolate import CubicSpline

HERE = Path(__file__).parent
ROAD, CONCRETE, UNDER, WALK = (23, 24, 28), (149, 141, 124), (99, 91, 79), (170, 163, 148)
PALE = (108, 103, 91)    # the two street decks' worn concrete, estimated from the USGS NAIP aerial
BED = (-2, -2, -2)       # not a colour: beds wear the paint of the lawn at LAWN, so they follow the season
LAWN = (2560, -9980)     # a lawn in the garden bridge's own square, 0/41/27
LAP = 4                  # metres a deck reaches onto the bank
LIFT, KERB = .12, .15    # the kit's tread above the survey, and a sidewalk above the tread
PLANTER = .6             # a garden bridge's beds above its path, estimated from photos
FOOT, TOP, TALL = .36, .17, .84                 # the same guard as the main road (mainline_pack.py)
ACROSS, ALONG, APART = 1.2, 1.6, 10             # the kit's column, and the space between two
GUARD, TRAIN = 7.2, 1.89                        # half widths of a road with its guard, and of a train
SPARE = .3                                      # least room beside a column
WHITE, YELLOW = (218, 210, 190), (202, 134, 17)
LANE, STRIPE, DASH, PITCH = 3.55, .28, 3, 12    # the kit's lane, line width and dash
PAINT = .03              # paint above the tread, as on the main road
EDGE = 1.6                                      # a column keeps this far inside the deck's edge


def rounded(ring, spans, landings):
    """The outline with each run of corners in `spans` drawn as a curve of eight pieces through its survey points."""
    keep, new = {}, []
    inside = {k for a, b in spans for k in range(a+1, b)}
    for k, p in enumerate(ring):
        if k in inside:
            continue
        keep[k] = len(new)
        new.append(p)
        for a, b in spans:
            if a == k:
                q = ring[a:b+1]
                s = np.r_[0, np.cumsum(np.sqrt(np.hypot(*np.diff(q, axis=0).T)))]
                curve = CubicSpline(s, q)(np.linspace(0, s[-1], 9)[1:-1])
                new += list(curve)
    return np.array(new), [[keep[i], keep[j]] for i, j in landings]


class Deck:
    def __init__(self, d):
        self.name, self.depth, self.plane, self.origin = d['name'], d['depth'], d['plane'], d['origin']
        self.walks, self.wide, self.lines = d['walks'], d.get('width'), d['lines']
        if 'axis' in d:
            # The slab is straight. The mapped line is the path that winds between its beds.
            way = np.array(json.loads((HERE/'axes.json').read_text())[d['axis']]['pts'])[:, :2]
            ends = way[[0, -1]].copy()
            reach = (ends[1]-ends[0])/np.hypot(*(ends[1]-ends[0]))*LAP
            ends += np.array([-reach, reach])
            self.line = sh.LineString(ends)
            ring = np.array(sh.set_precision(self.line.buffer(self.wide/2, cap_style='flat', join_style='mitre'), .01).exterior.coords[:-1])
            open_ = [k for k in range(len(ring)) if min(sh.Point((ring[k]+ring[(k+1) % len(ring)])/2).distance(sh.Point(e)) for e in ends) < .5]
        else:
            ring, open_, middle = np.array(d['outline'], float), [], np.mean(d['outline'], 0)
            ring, landings = rounded(ring, d.get('round', []), d['landings'])
            for i, j in landings:
                a, b = ring[i].copy(), ring[j].copy()
                n = np.array([-(b-a)[1], (b-a)[0]])/np.hypot(*(b-a))
                n *= LAP*np.sign(n@((a+b)/2-middle))
                ring[i], ring[j] = a+n, b+n
                open_.append(i)
        self.ring, self.open = ring, set(open_)
        self.shape = sh.Polygon(ring)
        axes = json.loads((HERE/'axes.json').read_text())
        self.ways = [(sh.LineString(np.array(axes[k]['pts'])[:, :2]).simplify(.1), int(axes[k]['tags']['lanes'])) for k in self.lines]
        # (outline, height above the tread, colour) of everything raised on the deck
        self.raised = [(sh.Polygon(w), KERB, WALK) for w in self.walks]
        self.tread = WALK if 'path' in d else PALE
        if 'path' in d:
            path = sh.LineString([ends[0], *way, ends[1]]).simplify(.15).buffer(d['path']/2, cap_style='flat', join_style='mitre')
            self.raised.append((self.shape.buffer(-2*FOOT, join_style='mitre')-path, PLANTER, BED))
        if not self.shape.is_valid:
            raise ValueError('Bad outline '+self.name)

    def level(self, x, z):
        return self.plane[2]+self.plane[0]*(np.asarray(x)-self.origin[0])+self.plane[1]*(np.asarray(z)-self.origin[1])

    def at(self, p, lift):
        p = np.asarray(p, float)
        return np.c_[p[:, 0], self.level(p[:, 0], p[:, 1])+lift, p[:, 1]]


def load():
    return [Deck(d) for d in json.loads((HERE/'decks.json').read_text())['decks']]


def drawn():
    """Each deck as it is drawn, for the strip bake's road light: decks-drawn.json. After a change
    to decks.json or axes.json, run `python3 decks.py` here."""
    return {'about': 'Generated by decks.py from decks.json and axes.json.',
            'decks': [dict(outline=np.round(d.ring, 2).tolist(), origin=d.origin, plane=d.plane) for d in load()]}


def load_cut():
    """The open cut between GA 400's retaining walls north of station 2400: nothing may lie over it but a deck or beam."""
    walls = [w['points'] for w in json.loads((HERE/'walls.json').read_text())['walls']]
    out = []
    for run in {(round(w[0][0], -2) > 2300) for w in walls}:
        some = [w for w in walls if (round(w[0][0], -2) > 2300) == run and w[0][0] > 2045]
        if len(some) == 2:
            out.append(sh.Polygon([p[1:3] for p in some[0]]+[p[1:3] for p in some[1]][::-1]).buffer(0))
    return sh.union_all(out)


def flat(shape, deck, lift, up):
    for t in sh.get_parts(sh.constrained_delaunay_triangles(shape)):
        q = deck.at(np.array(t.exterior.coords)[:3], lift)
        n = np.cross(q[1]-q[0], q[2]-q[0])[1]
        yield q if (n > 0) == up else q[::-1]


def faces(deck):
    """Triangles and quads of one deck, NAVD88, each with its colour. Outward faces only."""
    for q in flat(deck.shape, deck, LIFT, True):
        yield q, deck.tread
    for q in flat(deck.shape, deck, LIFT-deck.depth, False):
        yield q, UNDER
    inward = -1 if sh.LinearRing(deck.ring).is_ccw else 1
    count = len(deck.ring)
    side = np.roll(deck.ring, -1, 0)-deck.ring
    out_of = np.c_[-side[:, 1], side[:, 0]]*inward/np.hypot(*side.T)[:, None]

    def step(k, corner):
        """Inward at one end of guard k, per metre of depth. Where another guard meets it, both use the corner's mitre."""
        other = (k-1 if corner == k else k+1) % count
        if other in deck.open:
            return -out_of[k]
        return -(out_of[k]+out_of[other])/(1+out_of[k]@out_of[other])

    for k, a in enumerate(deck.ring):
        b = deck.ring[(k+1) % count]
        way = (b-a)/np.hypot(*(b-a))
        out = np.array([-way[1], way[0]])*inward
        under, tread = deck.at([a, b], LIFT-deck.depth), deck.at([a, b], LIFT)
        yield facing(np.array([under[0], tread[0], tread[1], under[1]]), out), UNDER
        if k in deck.open:
            continue
        # The guard stands with its outer foot on the edge.
        u, v = step(k, k), step(k, k+1)
        foot, top, back, inner = (deck.at([a+u*d, b+v*d], LIFT+h) for d, h in ((0, 0), (FOOT-TOP, TALL), (FOOT+TOP, TALL), (2*FOOT, 0)))
        yield facing(np.array([foot[0], top[0], top[1], foot[1]]), out), CONCRETE
        yield facing(np.array([inner[0], back[0], back[1], inner[1]]), -out), CONCRETE
        for e, other in ((0, k-1), (1, k+1)):
            if other % count in deck.open:                     # nothing meets this end: close it
                yield facing(np.array([foot[e], top[e], back[e], inner[e]]), way*(2*e-1)), CONCRETE
        cap = np.array([top[0], back[0], back[1], top[1]])
        yield (cap if np.cross(cap[1]-cap[0], cap[2]-cap[0])[1] > 0 else cap[::-1]), CONCRETE
    for shape, colour in stripes(deck):
        for q in flat(shape, deck, LIFT+PAINT, True):
            yield q, colour
    for area, height, colour in deck.raised:
        for piece in sh.get_parts(area.buffer(0) & deck.shape):
            if piece.geom_type != 'Polygon' or piece.area < 1:
                continue
            for q in flat(piece, deck, LIFT+height, True):
                yield q, colour
            # The kerb, only where it faces the road or path.
            edge = np.array(piece.exterior.coords)
            for a, b in zip(edge, edge[1:]):
                if deck.shape.exterior.distance(sh.Point((a+b)/2)) < (2*FOOT+.1 if height == PLANTER else .5):
                    continue
                n = np.array([-(b-a)[1], (b-a)[0]])
                n = n if not piece.contains(sh.Point((a+b)/2+n/np.hypot(*n)*.05)) else -n
                low, high = deck.at([a, b], LIFT), deck.at([a, b], LIFT+height)
                yield facing(np.array([low[0], high[0], high[1], low[1]]), n), CONCRETE


def stripes(deck):
    """Lane lines of the streets on a deck: yellow left, white right, dashes between lanes.

    They follow the mapped ways and their lane counts, and stop where another street's lanes cross.
    """
    if not deck.lines:
        return
    ways = deck.ways
    lanes = [way.buffer(n*LANE/2-STRIPE, cap_style='flat', join_style='mitre') for way, n in ways]
    room = deck.shape.buffer(-2*FOOT-STRIPE)
    for ring in deck.walks:
        room -= sh.Polygon(ring).buffer(STRIPE)
    for i, (way, n) in enumerate(ways):
        free = room-sh.union_all([other for j, other in enumerate(lanes) if j != i])
        for k in range(n+1):
            # Positive offsets lie left of the direction in x, z with z south, which is the driver's right.
            line = way.offset_curve((k-n/2)*LANE, join_style='mitre')
            if 0 < k < n:
                runs = [sh.ops.substring(line, a, a+DASH) for a in np.arange(PITCH/2, line.length-DASH, PITCH)]
                runs = [r for r in runs if free.contains(r)]
            else:
                runs = [r for r in sh.get_parts(line & free) if r.geom_type == 'LineString' and r.length > 2*DASH]
            for run in runs:
                yield run.buffer(STRIPE/2, cap_style='flat', join_style='mitre'), YELLOW if k == 0 else WHITE


def facing(q, out):
    n = np.cross(q[1]-q[0], q[2]-q[0])
    return q if n[0]*out[0]+n[2]*out[1] > 0 else q[::-1]


def median():
    with (HERE/'median.csv').open() as f:
        return [{k: float(v) for k, v in r.items() if v and not k.endswith('tier')} for r in csv.DictReader(f)]


def columns(deck, rows=None):
    """(x, z, direction along the road, foot level) of every column under a deck."""
    rows, last = rows or median(), {}
    inside = deck.shape.buffer(-EDGE)
    for r in rows:
        for road, rail, sign in (('sb_off', 'w_off', 1), ('nb_off', 'e_off', -1)):
            if road not in r or rail not in r:
                continue
            a, b = r[road]+sign*GUARD, r[rail]-sign*TRAIN
            if abs(b-a) < ACROSS+2*SPARE or (b-a)*sign < 0:
                continue
            m = (a+b)/2
            x, z = r['x']-r['tz']*m, r['z']+r['tx']*m
            if inside.contains(sh.Point(x, z)) and r['s']-last.get(road, -99) >= APART:
                last[road] = r['s']
                yield x, z, (r['tx'], r['tz']), min(r[road[:2]+'_y'], r[rail[0]+'_bed'])-1


def posts(deck):
    for x, z, (tx, tz), foot in columns(deck):
        ring = [np.array([x, z])+np.array([tx, tz])*i*ALONG/2+np.array([-tz, tx])*j*ACROSS/2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for a, b in zip(ring, ring[1:]+ring[:1]):
            top = deck.at([a, b], LIFT-deck.depth)
            q = np.array([[a[0], foot, a[1]], top[0], top[1], [b[0], foot, b[1]]])
            yield facing(q, (a+b)/2-(x, z)), CONCRETE


if __name__ == '__main__':
    (HERE/'decks-drawn.json').write_text(json.dumps(drawn(), separators=(',', ':'))+'\n')
