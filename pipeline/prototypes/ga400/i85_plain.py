"""I-85 from City's edge (z -6500) to the area's east edge (x 3500), as one plain lined road for both tiers.

    python i85_plain.py WORLD      (WORLD: a strip bake's world folder, for the ground's height)

City's own I-85 ends in the air at that edge and Low has no built I-85 north of it. This writes i85-plain.json.gz: the
road's top all the way, with a leaning barrier each side and a few piers only where it is off the ground, and the ground
paint to take from under it. strip_road.py puts it in the distant road's packet, which draws it at every distance. High
hides a square's part while that square's sharp I-85 is drawn. Tier: inferred, as the sharp road it is thinned from.
"""
import gzip
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1]/'scripts')]
OUT = HERE/'i85-plain.json.gz'
SQUARES = {'0/40/31': (1400, -7300), '0/41/31': (2200, -7300), '0/41/30': (2200, -8100), '0/42/30': (3000, -8100)}
SEAM, EAST = -6500, 3500                        # City's edge and the area's
BORDERS = ((0, 2200), (1, -7300), (0, 3000))    # lines between those squares
# The sharp road's own section, measured on its pack: a lane, the tread beyond the outer lines, its height over the
# kit's deck line, the barrier.
LANE, SHOULDER, TREAD, TOP, UNDER, THICK = 3.55, 1.675, .125, 1., -.8, .15
DASH = dict(nb=1.43, sb=1.38)   # where the sharp road's dashes start at the seam, metres along this line
SIDE, COLUMN, ASPHALT = (149, 141, 124), (99, 91, 79), (23, 24, 28)
PLAN = .8                   # metres an edge may miss the sharp road's, across
RISE, DIP = .35, .12        # over it, and under it: on the ground the grass is a hand below the tread
HIGH_RISE = .4              # either way on a bridge
RAISED = 1.5                # over the ground: barriers and a visible side from here
RUN = 40                    # a barrier rises from nothing over this length
MEDIAN, APART = 110, 5      # past the seam, the inner barriers stay this far, then only where the roads stand apart
EASE, SHORT = 30, 1         # a change in the number of lanes takes this long, or this where a ramp takes them over
PAST = 40
BEND = 6                    # the road's direction at a point is taken over this far each way
BESIDE = 5                  # an edge to the middle of the next road's lane, where the two touch
BENT = 150                  # metres between piers
# Where GA 400's two lanes join, the line between them and I-85 is painted solid. It ends here, by eye from an aerial of
# 2025-10-23 (Esri World Imagery), 12 m before the lane count changes, and goes on as dashes.
PAINT_END = 2714.7, -7179.1
COVER = .25                 # half the width of asphalt that hides a line


def mark(lanes, median, along):
    """What a corner of the top carries in place of its colour, for strip-road.ts. Red is asphalt. Green is the lanes in
    quarters: 1 to 17 for three to seven, 33 to 40 for one to under three, plus 128 on the median side. 24 would be
    ordinary asphalt. Blue is half metres along since a dash began."""
    quarters = round(4*float(lanes))
    if not 4 <= quarters <= 28:
        raise ValueError(f'{lanes} lanes have no mark')
    if not 0 <= along < 256:
        raise ValueError('Too long a panel for its dash count')
    return 23, (quarters-11 if quarters >= 12 else quarters+29)+(128 if median else 0), int(along)


class Line:
    """One road by its median lane, south end first, and its number of lanes. Lanes come and go on the outer side."""
    def __init__(self, road):
        table = json.loads((HERE/'lane-table.json').read_text())
        lanes = {r['id']: r for r in table['lanes']}
        chain = next(c for c in table['through'] if lanes[c[0]]['road'] == 'I-85' and
                     (lanes[c[0]]['points'][0][1] > lanes[c[-1]]['points'][-1][1]) == (road == 'nb'))
        ways = [i.split('/')[0] for i in chain]
        away = lambda r: r['kind'] == 'ramp' or r['road'] != 'I-85'
        ramps = {n for r in lanes.values() if away(r) for n in r['next']} | {k for k, r in lanes.items() if any(away(lanes[n]) for n in r['next'])}
        p = [np.array(lanes[w+'/0']['points'], float)-(0, 0, TREAD) for w in ways]
        for a, b in zip(p, p[1:]):
            # Where the median lane shifts, half of it on each side of the joint, and gradually.
            shift = (b[0]-a[-1])/2
            for q, end, way in ((a, a[-1].copy(), 1), (b, b[0].copy(), -1)):
                q += way*shift*np.clip(1-np.hypot(*(q-end)[:, :2].T)/EASE, 0, 1)[:, None]
        n, steps, at = [lanes[i]['lanes'] for i in chain], [], 0
        long = [float(np.hypot(*np.diff(q[:, :2], axis=0).T).sum()) for q in p]
        for k in range(len(p)-1):
            at += long[k]
            if n[k] != n[k+1]:
                wide = ways[k] if n[k] > n[k+1] else ways[k+1]
                steps.append((at, n[k], n[k+1], any(f'{wide}/{j}' in ramps for j in range(max(n[k], n[k+1])))))
        p = np.vstack(p)
        if road == 'sb':
            p, n, steps = p[::-1], n[::-1], [(sum(long)-s, b, a, ramp) for s, a, b, ramp in steps[::-1]]
        p = p[np.r_[True, np.hypot(*np.diff(p[:, :2], axis=0).T) > .05]]
        # The lanes stop at the borders. Straight on past both, so each edge crosses them.
        far = lambda a, b: a+(a-b)*PAST/np.hypot(*(a-b)[:2])
        p = np.vstack([far(p[0], p[1]), p, far(p[-1], p[-2])])
        steps = [(s+PAST, *rest) for s, *rest in steps]
        self.p, self.s = p, np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
        self.steps = []
        for s, before, after, ramp in steps:
            # A ramp's own lanes start or end at the joint, so there the width changes at once.
            room = SHORT if ramp else EASE
            a = max(s-room/2, self.steps[-1][1] if self.steps else 0)
            self.steps.append((a, a+room, before, after))
        self.first = n[0]
        self.median = -1 if road == 'nb' else 1
        # Where another road's lane runs along an edge at its level, the two are one surface.
        others = [np.array(r['points'], float) for r in lanes.values() if away(r)]
        others = np.vstack([np.stack([np.interp(np.arange(0, d[-1], 2), d, q[:, k]) for k in range(3)], -1)
                            for q in others for d in [np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]] if d[-1] > 0])
        t = np.arange(0, self.s[-1], 2)
        self.beside, self.ends = {}, set()
        for side in (-1, 1):
            gap = self.at(t, side)[:, None]-others[None]
            on = t[((np.hypot(gap[..., 0], gap[..., 1]) < BESIDE) & (abs(gap[..., 2]) < 1)).any(1)]
            cut = np.flatnonzero(np.diff(on) > 30)
            self.beside[side] = [(float(on[i]), float(on[j])) for i, j in zip(np.r_[0, cut+1], np.r_[cut, len(on)-1])] if len(on) else []
            self.ends |= {q for r in self.beside[side] for q in r}

    def lanes(self, s):
        n = np.full(np.shape(s), float(self.first))
        for a, b, before, after in self.steps:
            n = n+(after-before)*np.clip((np.asarray(s)-a)/(b-a), 0, 1)
        return n

    def at(self, s, side=0, more=0, up=TREAD):
        """x, z, height of a point in the road's middle (side 0) or `more` metres outside an edge (side -1 left, 1 right)."""
        s = np.asarray(s, float)
        off = -self.median*(self.lanes(s)-1)*LANE/2+side*(self.lanes(s)*LANE/2+SHOULDER+more)
        q = np.stack([np.interp(s, self.s, self.p[:, k]) for k in range(3)], -1)
        d = np.stack([np.interp(s+BEND, self.s, self.p[:, k])-np.interp(s-BEND, self.s, self.p[:, k]) for k in range(2)], -1)
        d /= np.linalg.norm(d, axis=-1, keepdims=True)
        q[..., 0] -= off*d[..., 1]
        q[..., 1] += off*d[..., 0]
        q[..., 2] += up
        return q

    def crosses(self, axis, value):
        """Where the left and the right edge pass a line of the map."""
        s = np.arange(0, self.s[-1], .05)
        out = []
        for side in (-1, 1):
            v = self.at(s, side)[:, axis]-value
            hit = np.flatnonzero(np.sign(v[1:]) != np.sign(v[:-1]))
            out.append(float(s[hit[0]+1]) if len(hit) else float(self.s[-1]))
        return tuple(out)


def raised(line, ground, lo, hi):
    """Stretches off the ground, long enough to see."""
    s = np.arange(lo, hi, 2)
    up = np.array([y-ground(x, z) for x, z, y in line.at(s)])
    on = np.nan_to_num(up, nan=99.) > RAISED
    runs = []
    for q, k in zip(s, on):
        if not k:
            continue
        if runs and q-runs[-1][1] < 30:
            runs[-1][1] = q
        else:
            runs.append([q, q])
    return [(a, b) for a, b in runs if b-a > 8]


def stations(line, high):
    """Rows of (left s, right s). Slanted rows lie on the edges of the map and of its squares."""
    slanted = [line.crosses(1, SEAM), *(line.crosses(*b) for b in BORDERS), line.crosses(0, EAST)]
    lo, hi = max(slanted[0]), min(slanted[-1])
    # A barrier runs out over the panel that is there, except where the road first comes down.
    rows = sorted(slanted, key=sum)
    clear = lambda q: lo+12 < q < hi-12 and all(q < min(r)-12 or q > max(r)+12 for r in rows)
    # Both ends of a change in width, however near each other: without the second the edge slants on to the next row.
    rows += [(q, q) for a, b, *_ in line.steps if clear(a) and clear(b) for q in (a, b)]
    for q in sorted({q for r in high for q in r} | {high[0][1]+RUN} | line.ends):
        # A row this near stands in for it. One closer to a slanted row could also cross it.
        if clear(q):
            rows.append((q, q))
    rows.sort(key=sum)
    out = [rows[0]]

    def misses(m, n):
        """How far a straight panel leaves the road, in tolerances, every 2 m along it."""
        t = np.arange(m, n, 2)[1:]
        worst = np.zeros(len(t))
        for side in (-1, 1) if len(t) else ():
            e0, e1, q = line.at(m, side), line.at(n, side), line.at(t, side)
            d = e1[:2]-e0[:2]
            u = np.clip((q[:, :2]-e0[:2])@d/(d@d), 0, 1)
            worst = np.maximum(worst, np.hypot(*(q[:, :2]-e0[:2]-u[:, None]*d).T)/PLAN)
            over = e0[2]+u*(e1[2]-e0[2])-q[:, 2]
            off = np.array([any(a < r < b for a, b in high) for r in t])
            worst = np.maximum(worst, np.where(off, abs(over)/HIGH_RISE, np.maximum(over/RISE, -over/DIP)))
        return t, worst

    for a, b in zip(rows, rows[1:]):
        lo, hi = max(a), min(b)
        longest = 105-(max(a)-min(a))-(max(b)-min(b))         # the dash count below holds 127 m
        stack, more = [(lo, hi)], []
        while stack:
            m, n = stack.pop()
            t, worst = misses(m, n)
            if not len(t):
                continue
            k = int(worst.argmax())
            if worst[k] > 1 or n-m > longest:
                k = k if worst[k] > 1 else len(t)//2
                more.append(t[k])
                stack += [(m, t[k]), (t[k], n)]
        out += [(q, q) for q in sorted(more) if lo+3 < q < hi-3]+[b]
    # An added row that the next one made needless.
    k = 1
    while k < len(out)-1:
        a, b = out[k-1], out[k+1]
        if out[k] not in rows and max(b)-min(a) < 105 and misses(max(a), min(b))[1].max(initial=0) <= 1:
            del out[k]
        else:
            k += 1
    return out


def square(x, z):
    return next(k for k, (u, v) in SQUARES.items() if u <= x <= u+800 and v <= z <= v+800)


def build(world):
    from section import Ground
    ground = Ground(world)
    pack = {k: dict(v=[], idx=[]) for k in SQUARES}
    clean, told = [], {}
    count = lambda: sum(len(p['idx']) for p in pack.values())//3
    normal = lambda f: np.cross((f[1]-f[0])[[0, 2, 1]], (f[2]-f[0])[[0, 2, 1]])

    def quad(points, colours):
        p = np.array(points, float)[:, [0, 2, 1]]
        key = square(p[:, 0].mean(), p[:, 2].mean())
        left, top = SQUARES[key]
        n = np.cross(p[1]-p[0], p[2]-p[0])
        n = n/np.linalg.norm(n)
        out, at = pack[key], len(pack[key]['v'])//9
        for (x, y, z), c in zip(p, colours):
            out['v'] += [*(round(float(q)) for q in (40*(x-left)+12000, 40*(y-323.8+100), 40*(z-top)+12000)),
                         *(round(float(127*q)) for q in n), *c]
        out['idx'] += [at, at+1, at+2, at, at+2, at+3]

    join = json.loads((HERE/'i85-join.json').read_text())
    rims = {w['run']: w['edge']['tread'] for w in join['ways'].values()}
    both = {road: Line(road) for road in DASH}
    for road, dash in DASH.items():
        line = both[road]
        other = both['sb' if road == 'nb' else 'nb']
        far = other.at(np.arange(0, other.s[-1], 2), other.median)[:, :2]
        ends = line.crosses(1, SEAM), line.crosses(0, EAST)
        high = raised(line, ground, max(ends[0]), min(ends[1]))
        rows = stations(line, high)
        before = count()
        # GA 400 way 366337500 delivers the two outside lanes. The ramp's
        # last barrier section in the kit is 2700.175..2700.45 at the toe.
        merge = next(a for a, _, n, m in line.steps if (n, m) == (6, 4)) if road == 'sb' else None

        def edge(s, side, more=0, up=TREAD):
            # The sharp kit clips a curved road. Its section differs from our
            # straight panel, especially the west shoulder on the southbound.
            q = line.at(s, side, more, up)
            k = 0 if side < 0 else 1
            if s == rows[0][k]:
                q[:2] += np.array([rims[road][k], SEAM])-line.at(s, side)[:2]
            if side == -1 and s == merge:
                # Match the ramp stripe at the toe of the barrier.
                # Tuck the lane change 0.9 m under the ramp, one quantisation step above its tread.
                q += np.array([2700.65, -7171.125, 252.65])-line.at(s, side)
            return q

        def tall(s):
            """The barrier's height over the tread, 0 on the ground."""
            return max([(TOP-TREAD)*np.clip(1-max(a-s, s-b, 0)/RUN, 0, 1) for a, b in high], default=0)

        def closed(s, side):
            """The barrier on one side: none between this road and a ramp beside it."""
            open_ = any(a-3 < s < b+3 for a, b in line.beside[side])
            return 0 if open_ else (inner if side == line.median else tall)(s)

        def inner(s):
            """The same on the median side."""
            apart = np.hypot(*(far-line.at(s, line.median)[:2]).T).min()
            here = 1 if apart > APART else np.clip(1-(s-max(rows[0])-MEDIAN)/RUN, 0, 1)
            return tall(s)*here
        sides = 0
        for a, b in zip(rows, rows[1:]):
            first = 12*np.floor((min(a)-dash)/12)+dash
            corner = []
            for s, side in ((a[0], -1), (b[0], -1), (b[1], 1), (a[1], 1)):
                corner.append((edge(s, side), mark(line.lanes(s), side == line.median, round(2*(s-first)))))
            quad(*zip(*(corner if normal([c[0] for c in corner])[1] > 0 else corner[::-1])))
            for k, side in ((0, -1), (1, 1)):
                t0, t1 = closed(a[k], side), closed(b[k], side)
                if side == -1 and b[k] == merge:
                    # The next panel crosses the merging lanes and stays open.
                    t1 = TOP-TREAD
                if not t0 and not t1:
                    continue
                under = lambda t: TREAD+(UNDER-TREAD)*t/(TOP-TREAD)
                face = [edge(a[k], side, THICK, under(t0)), edge(b[k], side, THICK, under(t1)),
                        edge(b[k], side, -THICK, TREAD+t1), edge(a[k], side, -THICK, TREAD+t0)]
                away = (line.at(a[k], side)-line.at(a[k]))[[0, 2, 1]]
                quad(face if normal(face)@away > 0 else face[::-1], [SIDE]*4)
                sides += 2
        deck = count()
        if merge:
            # Asphalt over the shader's line from the paint's end to the lane change, all but the one dash between.
            s = np.arange(merge, merge+30, .1)
            end = s[np.hypot(*(line.at(s, -1, -SHOULDER)[:, :2]-PAINT_END).T).argmin()]
            start = 12*np.ceil((merge-DASH[road])/12)+DASH[road]
            for a, b in ((merge+1, start), (start+3, end)):
                face = [line.at(s, -1, -SHOULDER+k*COVER, TREAD+.05) for s, k in ((a, -1), (b, -1), (b, 1), (a, 1))]
                quad(face if normal(face)[1] > 0 else face[::-1], [ASPHALT]*4)
        piers = count()
        for lo, hi in high:
            n = max(1, round((hi-lo)/BENT))
            for s in lo+(np.arange(n)+.5)*(hi-lo)/n:
                q = line.at(s, up=0)
                foot = ground(*q[:2])
                if not np.isfinite(foot):
                    raise ValueError(f'No strip ground under plain I-85 pier at {q[:2]}')
                if q[2]-foot <= 4:
                    continue
                d = (line.at(s, 1, -4.5)-line.at(s))[:2]
                e = np.array([-d[1], d[0]])/np.hypot(*d)*.7
                ring = [q[:2]+d+e, q[:2]-d+e, q[:2]-d-e, q[:2]+d-e]
                for a, b in zip(ring, ring[1:]+ring[:1]):
                    face = np.array([(*a, foot-.5), (*b, foot-.5), (*b, q[2]-.4), (*a, q[2]-.4)])
                    quad(face if normal(face)[[0, 2]]@((a+b)/2-q[:2]) > 0 else face[::-1], [COLUMN]*4)
        s = np.append(np.arange(max(0, min(rows[0])-15), max(rows[-1]), 4), max(rows[-1]))
        clean.append(np.round([*line.at(s, -1, 2)[:, :2], *line.at(s, 1, 2)[::-1, :2]], 2).tolist())
        told[road] = dict(metres=round(float(np.mean(rows[-1])-np.mean(rows[0]))), rows=len(rows), top=2*(len(rows)-1), sides=sides, piers=count()-piers,
                          raised=[[np.round(line.at(q)[:2]).tolist() for q in r] for r in high], lanes=[(round(a), b, c) for a, _, b, c in line.steps], beside={k: [(round(a), round(b)) for a, b in v] for k, v in line.beside.items()})
        assert deck-before == sides+2*(len(rows)-1)
    return dict(squares=pack, clean=clean), told


if __name__ == '__main__':
    pack, told = build(sys.argv[1])
    OUT.write_bytes(gzip.compress(json.dumps(pack, separators=(',', ':')).encode(), mtime=0))
    print(*told.items(), {k: len(p['idx'])//3 for k, p in pack['squares'].items()}, sum(len(p['idx']) for p in pack['squares'].values())//3, 'triangles', sep='\n')
