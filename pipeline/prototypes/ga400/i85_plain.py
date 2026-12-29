"""I-85 from the strip's south edge (z -6500) to where it meets the ground, as one plain deck for both tiers.

    python i85_plain.py WORLD      (WORLD: a strip bake's world folder, for the ground's height)

City's own I-85 ends in the air at that edge and Low has no raised I-85 north of it. This writes i85-plain.json.gz: a
deck top, one leaning barrier each side and a few piers per square, and what to do to the ground's paint. strip_road.py
puts it in the distant road's packet, which draws it at every distance. High hides a square's part while that square's
sharp I-85 is drawn. North of the landing I-85 stays paint. Tier: inferred, as the sharp deck it is thinned from.
"""
import gzip
import json
import sys
from pathlib import Path

import numpy as np
import shapely as sh

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1]/'scripts')]
OUT = HERE/'i85-plain.json.gz'
SEAM, BORDER = -6500, 2200                      # City's edge, and the line between squares 0/40/31 and 0/41/31
SQUARES = {'0/40/31': (1400, -7300), '0/41/31': (2200, -7300)}
# The sharp deck's own section, measured on its pack: half the tread, its height over the kit's deck line, the barrier.
HALF, TREAD, TOP, UNDER, THICK = 10.55, .125, 1., -.8, .15
# Where the sharp road's 3 m dashes start, in metres along from the first point of each road.
ROADS = dict(nb=(('369529892', '1416316129', '38982155', '369529903'), 0, -1),
             sb=(('1416301716', '1049518476', '38982156'), 2.2, 1))      # ways, dash start, side of the median
SIDE, COLUMN = (149, 141, 124), (99, 91, 79)
PLAN, RISE = .25, .12       # metres an edge may miss the sharp road's, across and up
LANDED = .45                # over the ground: the road lies on it here
FADE, SINK = 40, 12         # the barriers and lines go over the last FADE metres; then the deck dips into the ground
BENT = 100                  # metres between piers
TINT = (84, 86, 93)         # the ground paint's own asphalt
WIDEN, NARROW = 120, 7      # north of the landing the paint narrows from the deck's width to its own half width


class Line:
    """The kit's centre line of one road, south end first."""
    def __init__(self, road):
        import mainline
        laid = {str(q['way']): q for q in mainline.laid('i85')[1]}
        p = np.vstack([np.c_[np.array(laid[w]['pts'])[:, :2], laid[w]['deckNavd88M']] for w in ROADS[road][0]])
        p = p[np.r_[True, np.hypot(*np.diff(p[:, :2], axis=0).T) > .05]]
        self.p = p if p[0, 1] > p[-1, 1] else p[::-1]
        self.s = np.r_[0, np.cumsum(np.hypot(*np.diff(self.p[:, :2], axis=0).T))]

    def at(self, s, off=0, up=TREAD):
        """x, z, height of a point `off` metres to the right of the line."""
        s = np.asarray(s, float)
        q = np.stack([np.interp(s, self.s, self.p[:, k]) for k in range(3)], -1)
        d = np.stack([np.interp(s+2, self.s, self.p[:, k])-np.interp(s-2, self.s, self.p[:, k]) for k in range(2)], -1)
        d /= np.linalg.norm(d, axis=-1, keepdims=True)
        q[..., 0] -= off*d[..., 1]
        q[..., 1] += off*d[..., 0]
        q[..., 2] += up
        return q

    def crosses(self, off, axis, value):
        s = np.arange(0, self.s[-1], .05)
        v = self.at(s, off)[:, axis]-value
        return s[np.flatnonzero(np.sign(v[1:]) != np.sign(v[:-1]))[0]+1]


def stations(line, ground):
    """Rows of (left s, right s): the seam, the squares' border, the landing, its fade and the few between."""
    cut = lambda axis, value: tuple(line.crosses(o, axis, value) for o in (-HALF, HALF))
    seam, border = cut(1, SEAM), cut(0, BORDER)
    s = np.arange(max(seam)+20, line.s[-1], 1)
    p = line.at(s, up=0)
    land = s[np.flatnonzero([y-ground(x, z) < LANDED for x, z, y in p])[0]]
    fixed = [seam, border, (land-FADE,)*2, (land,)*2, (land+SINK,)*2]
    rows = [seam]
    for a, b in zip(fixed, fixed[1:]):
        lo, hi = max(a), min(b)
        longest = 105-(max(a)-min(a))-(max(b)-min(b))         # the dash count below holds 127 m
        stack, more = [(lo, hi)], []
        while stack:
            m, n = stack.pop()
            t = np.arange(m, n, 2)[1:]
            if not len(t):
                continue
            worst = np.zeros(len(t))
            for off in (-HALF, HALF):
                e0, e1, q = line.at(m, off), line.at(n, off), line.at(t, off)
                d = e1[:2]-e0[:2]
                u = np.clip((q[:, :2]-e0[:2])@d/(d@d), 0, 1)
                worst = np.maximum(worst, np.hypot(*(q[:, :2]-e0[:2]-u[:, None]*d).T)/PLAN)
                worst = np.maximum(worst, np.abs(q[:, 2]-e0[2]-u*(e1[2]-e0[2]))/RISE)
            k = int(worst.argmax())
            if worst[k] > 1 or n-m > longest:
                k = k if worst[k] > 1 else len(t)//2
                more.append(t[k])
                stack += [(m, t[k]), (t[k], n)]
        rows += [(q, q) for q in sorted(more) if lo+8 < q < hi-8]+[b]
    return rows, land


def build(world):
    from section import Ground
    ground = Ground(world)
    pack = {k: dict(v=[], idx=[]) for k in SQUARES}
    clean, wings, told = [], [], {}

    def quad(points, colours):
        p = np.array(points, float)[:, [0, 2, 1]]
        key = '0/40/31' if p[:, 0].mean() < BORDER else '0/41/31'
        left, top = SQUARES[key]
        n = np.cross(p[1]-p[0], p[2]-p[0])
        n = n/np.linalg.norm(n)
        out, at = pack[key], len(pack[key]['v'])//9
        for (x, y, z), c in zip(p, colours):
            out['v'] += [*(round(float(q)) for q in (40*(x-left)+12000, 40*(y-323.8+100), 40*(z-top)+12000)), *(round(float(127*q)) for q in n), *c]
        out['idx'] += [at, at+1, at+2, at, at+2, at+3]

    for road, (_, dash, median) in ROADS.items():
        line = Line(road)
        rows, land = stations(line, ground)
        before = sum(len(p['idx']) for p in pack.values())
        ends = [land, land+SINK]

        def edge(s, off, up):
            q = line.at(s, off, up)
            if s > land:                                  # under the ground's surface: no lip
                q[2] = ground(*q[:2])-.1
            return q
        for a, b in zip(rows, rows[1:]):
            first = 12*np.floor((min(a)-dash)/12)+dash
            corner = []
            for s, off in ((a[0], -HALF), (b[0], -HALF), (b[1], HALF), (a[1], HALF)):
                # Not a colour: red is asphalt, green the median side (1 or 3) or the outer (2 or 4), 3 and 4 with its
                # lines faded out, and blue half metres along since a dash began. strip-road.ts reads it.
                side = 1 if np.sign(off) == median else 2
                along = int(round(2*(s-first)))
                if not 0 <= along < 256:
                    raise ValueError('Too long a panel for its dash count')
                corner.append((edge(s, off, TREAD), (23, int(side+2*(s >= land)), along)))
            p = [c[0] for c in corner]
            up = np.cross((p[1]-p[0])[[0, 2, 1]], (p[2]-p[0])[[0, 2, 1]])[1] > 0
            quad(*zip(*(corner if up else corner[::-1])))
            if a[0] >= land:
                continue
            for k, side in ((0, -1), (1, 1)):
                tall = [TREAD+(TOP-TREAD)*min(1, (land-r[k])/FADE) for r in (a, b)]
                face = [edge(a[k], side*(HALF+THICK), UNDER), edge(b[k], side*(HALF+THICK), UNDER),
                        edge(b[k], side*(HALF-THICK), tall[1]), edge(a[k], side*(HALF-THICK), tall[0])]
                n = np.cross((face[1]-face[0])[[0, 2, 1]], (face[2]-face[0])[[0, 2, 1]])
                away = (line.at(a[k], side*HALF)-line.at(a[k], 0))[[0, 2, 1]]
                quad(face if n@away > 0 else face[::-1], [SIDE]*4)
        deck = sum(len(p['idx']) for p in pack.values())
        for s in np.arange(max(rows[0])+BENT/2, land, BENT):
            q = line.at(s, up=0)
            foot = ground(*q[:2])
            if q[2]-foot < 3:
                continue
            d = (line.at(s, 6)-line.at(s, 0))[:2]
            e = np.array([-d[1], d[0]])/np.hypot(*d)*.7
            ring = [q[:2]+d+e, q[:2]-d+e, q[:2]-d-e, q[:2]+d-e]
            for a, b in zip(ring, ring[1:]+ring[:1]):
                face = np.array([(*a, foot-.5), (*b, foot-.5), (*b, q[2]-.4), (*a, q[2]-.4)])
                n = np.cross((face[1]-face[0])[[0, 2, 1]], (face[2]-face[0])[[0, 2, 1]])
                quad(face if n[[0, 2]]@((a+b)/2-q[:2]) > 0 else face[::-1], [COLUMN]*4)
        after = sum(len(p['idx']) for p in pack.values())
        ring = lambda s, l, r: [*line.at(s, l)[:, :2].tolist(), *line.at(s, r)[::-1, :2].tolist()]
        clean.append(ring(np.arange(min(rows[0])-15, land, 4), -HALF-6, HALF+6))
        s = np.arange(land-2, min(land+WIDEN, line.s[-1]-3), 3)
        t = np.clip((s-land-SINK)/(WIDEN-SINK), 0, 1)
        half = HALF+(NARROW-HALF)*t*t*(3-2*t)
        for side in (-1, 1):                               # beside the painted road that is there, whose dashes stay
            wings.append([*line.at(s, side*(NARROW-1))[:, :2].tolist(), *line.at(s, side*half)[::-1, :2].tolist()])
        told[road] = dict(metres=round(float(land-np.mean(rows[0]))), rows=len(rows), deck=(deck-before)//3, piers=(after-deck)//3,
                          lands=np.round(line.at(land), 1).tolist())
    r = lambda rings: [np.round(q, 2).tolist() for q in rings]
    return dict(squares=pack, clean=r(clean), asphalt=r(wings), tint=TINT), told


if __name__ == '__main__':
    pack, told = build(sys.argv[1])
    OUT.write_bytes(gzip.compress(json.dumps(pack, separators=(',', ':')).encode(), mtime=0))
    print(told, {k: len(p['idx'])//3 for k, p in pack['squares'].items()}, OUT.stat().st_size, 'bytes')
