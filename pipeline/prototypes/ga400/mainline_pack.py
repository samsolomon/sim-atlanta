"""Turn the road kit's GA 400 mainline into per-square triangles for the strip's mesh packets.

    python mainline_pack.py KIT-low.json KIT-piers.json [i85]    # the study's two outputs, writes mainline.json.gz or i85.json.gz

The kit draws the roads (web/scripts/tiles/roads/mainline.study.ts). On the ground this
adds the kit's barrier along each inside shoulder and drops the buried undersides. The bridges and the raised
road between them keep their undersides and both guards, and stand on the kit's own columns. Straight rows are
joined and the result is cut at the 800 m squares. strip-bake.mjs adds it to each square's mesh, so it costs no draw.
"""
import csv
import gzip
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.spatial import cKDTree

import arms
import decks
from mainline import mainline

HERE = Path(__file__).parent
OUT = {'ga400': HERE/'mainline.json.gz', 'i85': HERE/'i85.json.gz'}
DATUM = 323.8
SOUTH = -7449         # where the southbound road leaves the ground
BANK = (890, 1190)    # the track owner's walled rail bank stands here instead
PAINT = {(218, 210, 190), (202, 134, 17)}
CONCRETE = (149, 141, 124)
ROAD = (23, 24, 28)
LIFT = .03            # packets hold 2.5 cm steps, so the paint needs a second one above the road
EDGE = -6500          # the strip's south edge, which is also a square's edge
LEVEL, PLAN = .01, .03  # how far a joined row may leave the kit's own surface
GRASS = (-1, -1, -1)      # not a colour: a wall's top is drawn with the ground's own paint, so it follows the season
# Colours are linear, as the strip's meshes store them.
PANELS = (27, 27, 26)     # #5c5c5a, the tall dark wall east of the road, south of the tunnel (docs/plans/ga400-bridges.md)
SINK = .8                 # the kit's columns stop at the ground under their middle, which leaves a gap on a slope
BESIDE = .25              # how far a wall top rises over the bank where a street deck lands
FOOTING = .6              # how far a retaining wall goes on below the road
TUNNEL = (1850, 2045)     # the Financial Center model brings its own walls
# freeway-median.ts section: half widths at the foot and the top, and its height.
FOOT, TOP, TALL = .36, .17, .84


def quads(p, c):
    """The kit writes faces as (a, b, c), (a, c, d). Where I-85's lane count changes it also writes single triangles."""
    pair, single, i = [], [], 0
    while i < len(p):
        if i+1 < len(p) and (p[i, 0] == p[i+1, 0]).all() and (p[i, 2] == p[i+1, 1]).all() and (c[i] == c[i+1]).all():
            pair.append(i)
            i += 2
        else:
            single.append(i)
            i += 1
    pair = np.array(pair)
    return np.concatenate([p[pair], p[pair+1, 2:]], 1), c[pair], [(p[i], tuple(c[i].tolist())) for i in single]


def rows(quad, colour):
    """Chains of faces joined end to end, each as two rails of points, with the face winding kept."""
    grid = lambda q: tuple(np.rint(q*1000).astype(int).tolist())
    length = np.linalg.norm(quad-np.roll(quad, -1, 1), axis=2)
    # Dashes are 3 m long and rows up to 8 m, so the across edge is the shared one, not always the short one.
    ends = defaultdict(list)
    for i, q in enumerate(quad):
        for k in range(4):
            if length[i, k] > 1e-3:
                ends[tuple(colour[i]), frozenset((grid(q[k]), grid(q[(k+1) % 4])))].append((i, k))
    link = {}
    for pair in ends.values():
        if len(pair) == 2 and pair[0][0] != pair[1][0]:
            link[pair[0]], link[pair[1]] = pair[1], pair[0]
    done = np.zeros(len(quad), bool)
    for i in range(len(quad)):
        if done[i]:
            continue
        axis = 0 if (i, 0) in link or (i, 2) in link else 1
        k, j = axis, i                                    # walk back to the start of the chain
        seen = {i}
        while (j, k) in link:
            n, m = link[j, k]
            if n in seen or done[n]:
                break
            seen.add(n)
            j, k = n, (m+2) % 4
        left, right = [quad[j][(k+1) % 4]], [quad[j][k]]
        while True:
            done[j] = True
            left.append(quad[j][(k+2) % 4])
            right.append(quad[j][(k+3) % 4])
            step = link.get((j, (k+2) % 4))
            if not step or done[step[0]]:
                break
            j, k = step
        yield np.array(left), np.array(right), colour[i]


def thin(*rails, level=LEVEL, plan=PLAN, stops=()):
    """Row numbers to keep so that every rail stays within the limits of the kit's own points."""
    keep, start, count = [0], 0, len(rails[0])
    while start < count-1:
        end = start+1
        while end+1 < count and end not in stops and all(near(r[start:end+2], level, plan) for r in rails):
            end += 1
        keep.append(end)
        start = end
    return keep


def together(chains):
    """Thin chains that share edges at the same rows, or light shows through where one skips a point the other keeps."""
    grid = lambda q: tuple(np.rint(q*1000).astype(int).tolist())
    names = [[(grid(a), grid(b)) for a, b in zip(left, right)] for left, right, _ in chains]
    held, keeps = set(), [None]*len(chains)
    while True:
        before = len(held)
        for i in sorted(range(len(chains)), key=lambda i: -len(names[i])):
            stops = {k for k, pair in enumerate(names[i]) if pair[0] in held or pair[1] in held}
            keeps[i] = thin(*chains[i][:2], stops=stops)
            held |= {q for k in keeps[i] for q in names[i][k]}
        if len(held) == before:
            return keeps


def bridge_gaps(faces, treads, lines):
    """Short pieces of guard where the kit leaves 3 to 8 m bare between a deck's guard and the next one."""
    for run, line in lines.items():
        axis = np.array(line)
        tree = cKDTree(axis)
        along = np.r_[0, np.cumsum(np.hypot(*np.diff(axis, axis=0).T))]
        rows = np.concatenate([(a+b)/2 for w, a, b in treads if w == run])
        level = cKDTree(rows[:, [0, 2]])
        found = {1: [], -1: []}
        for q, col in faces:
            if col != CONCRETE:
                continue
            d, k = tree.query(q[:, [0, 2]])
            if d.max() > 9 or q[:, 1].max() < rows[level.query(q[:, [0, 2]].mean(0))[1], 1]+.5:
                continue
            k = np.clip(k, 1, len(axis)-2)
            way = axis[k+1]-axis[k-1]
            way /= np.hypot(*way.T)[:, None]
            off = q[:, [0, 2]]-axis[k]
            s = along[k]+(off*way).sum(1)
            side = 1 if (way[:, 0]*off[:, 1]-way[:, 1]*off[:, 0]).mean() > 0 else -1
            found[side].append((s.min(), s.max(), q[s.argmin()], q[s.argmax()], q, s))
        for items in found.values():
            items.sort(key=lambda v: v[0])
            reach = -np.inf
            for n, item in enumerate(items):
                if .2 < item[0]-reach < 10:
                    ends = []
                    for at, some in ((reach, items[:n]), (item[0], items[n:])):
                        v = np.concatenate([q[np.abs(s-at) < .3] for *_, q, s in some if (np.abs(s-at) < .3).any()])
                        top = v[v[:, 1] > v[:, 1].max()-.1]
                        ends.append(top.mean(0))
                    a, b = ends
                    wide = np.array([-(b-a)[2], 0, (b-a)[0]])
                    wide *= TOP/np.linalg.norm(wide)
                    down = np.array([0, TALL, 0])
                    for q in ([a+wide-down, a+wide, b+wide, b+wide-down], [a+wide, a-wide, b-wide, b+wide], [a-wide-down, a-wide, b-wide, b-wide-down]):
                        q = np.array(q)
                        n_ = np.cross(q[1]-q[0], q[2]-q[0])
                        yield q if n_@(q.mean(0)-(a+b)/2+down*.6) > 0 else q[::-1]
                reach = max(reach, item[1])


def near(p, level, plan):
    run = p[-1]-p[0]
    flat = np.hypot(run[0], run[2])
    if flat < 1e-6:
        return False
    d = p[1:-1]-p[0]
    t = (d[:, 0]*run[0]+d[:, 2]*run[2])/flat**2
    away = d-t[:, None]*run
    return bool((np.diff(np.r_[0, t, 1]) >= -1e-9).all() and (np.abs(away[:, 1]) <= level).all()
                and (np.hypot(away[:, 0], away[:, 2]) <= plan).all())


def cut(poly, axis, at, side):
    out = []
    for a, b in zip(poly, np.roll(poly, -1, 0)):
        u, v = (a[axis]-at)*side, (b[axis]-at)*side
        if u >= 0:
            out.append(a)
        if u*v < 0:
            # From the lower end each time, so both squares get the same point.
            lo, hi = (a, b) if tuple(a) < tuple(b) else (b, a)
            q = lo+(hi-lo)*(at-lo[axis])/(hi[axis]-lo[axis])
            q[axis] = at
            out.append(q)
    return np.array(out)


def squares(tri):
    """Every triangle's part in each 800 m square it touches."""
    lo = np.floor((tri.min(0)[[0, 2]]+(30600, 32100))/800).astype(int)
    hi = np.ceil((tri.max(0)[[0, 2]]+(30600, 32100))/800).astype(int)
    for i in range(lo[0], hi[0]):
        for j in range(lo[1], hi[1]):
            x, z, poly = 800*i-30600, 800*j-32100, tri
            for axis, at, side in ((0, x, 1), (0, x+800, -1), (2, z, 1), (2, z+800, -1)):
                poly = cut(poly, axis, at, side) if len(poly) else poly
            for k in range(2, len(poly)):
                yield f'0/{i}/{j}', (x, z), poly[[0, k-1, k]]


def build(kit, columns, road='ga400'):
    main = road == 'ga400'
    p = np.array(kit['p']).reshape(-1, 3, 3)
    c = np.rint(np.array(kit['c']).reshape(-1, 3, 3)[:, 0]).astype(int)
    quad, colour, single = quads(p, c)
    if main and single:
        raise ValueError('The road kit no longer writes plain quads')
    ways, order = mainline(road)
    # The nearest mapped way decides which road a face belongs to.
    spots, owner = [], []
    for run, keys in order.items():
        for key in keys:
            line = np.array(ways[key]['pts'])
            for a, b in zip(line, line[1:]):
                n = max(2, int(np.hypot(*(b-a))/2))
                spots += (a+(b-a)*np.linspace(0, 1, n)[:, None]).tolist()
                owner += [(run, key)]*n
    way = [owner[i] for i in cKDTree(spots).query(quad.mean(1)[:, [0, 2]])[1]]
    ground = np.array([not ways[k]['tags'].get('bridge') for _, k in way]) & ((quad.mean(1)[:, 2] < SOUTH) | (not main))
    size = np.linalg.norm(np.cross(quad[:, 2]-quad[:, 0], quad[:, 1]-quad[:, 3]), axis=1)
    up = np.array([np.cross(q[1]-q[0], q[2]-q[0])[1]+np.cross(q[2]-q[0], q[3]-q[0])[1] for q in quad])/np.maximum(size, 1e-12)
    use = ground & (size > 1e-6) & (up > -.5)
    # Guards the kit put on an inside edge: the median barrier below stands there instead.
    centre = {run: cKDTree(np.concatenate([dense(ways[k]['pts']) for k in keys])) for run, keys in order.items()}
    middle = quad.mean(1)[:, [0, 2]]
    guard = (colour == CONCRETE).all(1)
    for run, other in (('sb', 'nb'), ('nb', 'sb')) if main else ():     # I-85 keeps the kit's own
        mine = guard & np.array([w[0] == run for w in way])
        here = centre[run].data[centre[run].query(middle)[1]]
        there = centre[other].data[centre[other].query(here)[1]]
        use &= ~(mine & (((middle-here)*(there-here)).sum(1) > 0))
    faces, treads = [], []
    for run in order:
        mine = use & np.array([w[0] == run for w in way])
        for left, right, col in rows(quad[mine], colour[mine]):
            keep = thin(left, right)
            col = tuple(col.tolist())
            if col in PAINT:
                left, right = left+(0, LIFT, 0), right+(0, LIFT, 0)
            for a, b in zip(keep, keep[1:]):
                faces.append((np.array([right[a], left[a], left[b], right[b]]), col))
            if col == ROAD:
                treads.append((run, left, right))
    if main:
        faces += [(q, CONCRETE) for q in walls(treads, ways, order)]
    raised = ~ground & (size > 1e-6)
    for run in order:
        mine = raised & np.array([w[0] == run for w in way])
        chains = list(rows(quad[mine], colour[mine]))
        # Paint lies on the road and shares no edge that shows light.
        solid = [c for c in chains if tuple(c[2].tolist()) not in PAINT]
        for (left, right, col), keep in zip(solid, together(solid)):
            col = tuple(col.tolist())
            faces += [(np.array([right[a], left[a], left[b], right[b]]), col) for a, b in zip(keep, keep[1:])]
            if col == ROAD:
                treads.append((run, left, right))
        for left, right, col in chains:
            col = tuple(col.tolist())
            if col in PAINT:
                left, right = left+(0, LIFT, 0), right+(0, LIFT, 0)
                keep = thin(left, right)
                faces += [(np.array([right[a], left[a], left[b], right[b]]), col) for a, b in zip(keep, keep[1:])]
    lines = {run: np.concatenate([dense(ways[k]['pts']) for k in keys]) for run, keys in order.items()}
    faces += [(q, CONCRETE) for q in bridge_gaps(faces, treads, {r: v[np.r_[True, np.hypot(*np.diff(v, axis=0).T) > 1e-6]] for r, v in lines.items()})]
    faces += [(q, CONCRETE) for box in columns for q in sides(box)]
    if main:
        streets = decks.load()
        faces += retaining(json.loads((HERE/'walls.json').read_text())['walls'], streets)
        faces += [(q-(0, DATUM, 0), col) for d in streets for part in (decks.faces, decks.posts) for q, col in part(d)]
        faces += [(q-(0, DATUM, 0), col) for q, col in arms.faces()]
    faces += [(q+(0, LIFT*(col in PAINT), 0), col) for q, col in single]
    return split(faces)


def split(faces):
    """Coloured faces as each square's packet. Ground on the walls and in the beds goes into its own lists."""
    out, banks, beds = defaultdict(lambda: ({}, [])), defaultdict(list), defaultdict(list)
    for q, col in faces:
        for t in ([q] if len(q) == 3 else (q[[0, 1, 2]], q[[0, 2, 3]])):
            n = np.cross(t[1]-t[0], t[2]-t[0])
            if np.linalg.norm(n) < 1e-6:
                continue
            n = np.rint(n*127/np.linalg.norm(n)).astype(int).tolist()
            for key, (x, z), part in squares(t):
                if z >= EDGE:           # Midtown's side of the line draws its own
                    continue
                at = np.rint((part-(x-300, -100, z-300))*40).astype(int)
                if not np.cross(at[1]-at[0], at[2]-at[0]).any():
                    continue
                if col in (GRASS, decks.BED):
                    (banks if col == GRASS else beds)[key] += at.ravel().tolist()
                    continue
                seen, idx = out[key]
                idx += [seen.setdefault((*v, *n, *col), len(seen)) for v in at.tolist()]
    # bank: triangles of ground, nine numbers each, in the same units. bed: the same, all in the paint at lawn.
    return {key: dict(v=[k for v in seen for k in v], idx=idx, **({'bank': banks[key]} if key in banks else {}),
                      **({'bed': beds[key], 'lawn': decks.LAWN} if key in beds else {}))
            for key, (seen, idx) in sorted(out.items())}


def sides(box):
    """The four upright faces of one column. Its top is inside the deck and its foot in the ground."""
    m = np.array(box).reshape(4, 4)
    corner = lambda x, y, z: (np.array([x, y, z, 1])@m)[:3]
    ring = [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]
    for (a, b), (c, d) in zip(ring, ring[1:]+ring[:1]):
        q = np.array([corner(a, -.5, b), corner(a, .5, b), corner(c, .5, d), corner(c, -.5, d)])
        n = np.cross(q[1]-q[0], q[2]-q[0])
        out = n@(q.mean(0)-m[3, :3]) > 0
        q[[0, 3], 1] -= SINK
        yield q if out else q[::-1]


def walls(treads, ways, order):
    """The kit's barrier on each inside shoulder, between the road and the tracks."""
    with (HERE/'median.csv').open() as f:
        mid = np.array([[float(r[k]) for k in 'sxz'] for r in csv.DictReader(f)])
    station = cKDTree(mid[:, 1:])
    tunnel = [q for keys in order.values() for k in keys if ways[k]['tags'].get('tunnel') for q in dense(ways[k]['pts'])]
    lid = cKDTree(tunnel)
    others = {run: cKDTree(np.concatenate([(l+r)[:, [0, 2]]/2 for w, l, r in treads if w != run])) for run in order}
    for run, left, right in treads:
        middle = (left+right)/2
        # The inside edge is the one facing the other road.
        gap = [others[run].query(e[:, [0, 2]])[0].mean() for e in (left, right)]
        inner, outer = (left, right) if gap[0] < gap[1] else (right, left)
        away = outer-inner
        away[:, 1] = 0
        away /= np.linalg.norm(away, axis=1)[:, None]
        axis = inner+away*FOOT
        s = mid[station.query(middle[:, [0, 2]])[1], 0]
        far = station.query(middle[:, [0, 2]])[0] > 60
        on = ~(((s >= BANK[0]) & (s <= BANK[1]) & ~far) | (lid.query(middle[:, [0, 2]])[0] < 5))
        # Only full-width rows: at a lane change the kit starts a new face with its own ends.
        for a, b in runs(on):
            keep = [a+k for k in thin(axis[a:b], level=.02, plan=.04)]
            side = [axis-away*FOOT, axis-away*TOP+(0, TALL, 0), axis+away*TOP+(0, TALL, 0), axis+away*FOOT]
            for i, j in zip(keep, keep[1:]):
                for u, v in zip(side, side[1:]):
                    q = np.array([u[i], v[i], v[j], u[j]])
                    n = np.cross(q[1]-q[0], q[2]-q[0])
                    out = (u[i]+v[i])/2-(axis[i]+(0, TALL/3, 0))
                    yield q if n@out > 0 else q[::-1]


def retaining(some, streets=()):
    """Each wall from walls.py: its face to the road, the top reaching back to the bank, and both ends."""
    beyond = [(s, s.cover().buffer(4)) for s in arms.load()] if streets else []
    for w in some:
        q = np.array(w['points'])
        if TUNNEL[0] <= q[0, 0] < TUNNEL[1]:
            continue
        face = PANELS if w['run'] == 'nb' and q[0, 0] < TUNNEL[0] else CONCRETE
        if any(shape.distance(sh.LineString(q[:, 1:3])) < 20 for shape in [d.shape for d in streets]+[cover for _, cover in beyond]):
            # One metre steps, so the top bends at a deck's edge and not at the next station.
            at = np.unique(np.r_[np.arange(q[0, 0], q[-1, 0], 1), q[-1, 0]])
            q = np.stack([np.interp(at, q[:, 0], c) for c in q.T], 1)
        front, back = q[:, [1, 4, 2]], q[:, [5, 7, 6]]
        foot = np.c_[q[:, 1], q[:, 3]-FOOTING, q[:, 2]]
        # Under a street deck the top stays below its tread, or the bank would come through the street.
        # Beside it the back rises a little: bank showing through the top keeps the dark shade of the step it is part of.
        for d in streets:
            back[:, 1] += BESIDE*np.clip(1-sh.distance(d.shape, sh.points(back[:, 0], back[:, 2]))/12, 0, 1)
            for edge in (front, back):
                under = sh.contains_xy(d.shape.buffer(2.5), edge[:, 0], edge[:, 2])
                edge[under, 1] = np.minimum(edge[under, 1], d.level(edge[under, 0], edge[under, 2])-.1)
        # The same under the streets on either side of it.
        for street, cover in beyond:
            for edge in (front, back):
                under = sh.contains_xy(cover, edge[:, 0], edge[:, 2])
                if under.any():
                    edge[under, 1] = np.minimum(edge[under, 1], street.level(edge[under][:, [0, 2]])-.15)
        front, back, foot = (a-(0, DATUM, 0) for a in (front, back, foot))
        keep = thin(foot, front, back, level=.08, plan=.08)
        way = front-back                                     # towards the road
        out = lambda f, to: f if np.cross(f[1]-f[0], f[2]-f[0])@to > 0 else f[::-1]
        for a, b in zip(keep, keep[1:]):
            yield out(np.array([foot[a], front[a], front[b], foot[b]]), way[a]*(1, 0, 1)), face
            yield out(np.array([front[a], back[a], back[b], front[b]]), np.array([0, 1, 0])), GRASS
        for i, j in ((0, 1), (-1, -2)):
            under = np.array([back[i, 0], foot[i, 1], back[i, 2]])
            yield out(np.array([foot[i], front[i], back[i], under]), (front[i]-front[j])*(1, 0, 1)), face


def runs(on):
    edge = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0]))
    return [(a, b) for a, b in zip(edge[::2], edge[1::2]) if b-a > 1]


def dense(line):
    line = np.array(line)
    return [q for a, b in zip(line, line[1:]) for q in a+(b-a)*np.linspace(0, 1, max(2, int(np.hypot(*(b-a))/2)))[:, None]]


if __name__ == '__main__':
    road = (sys.argv[3:] or ['ga400'])[0]
    result = build(*(json.loads(Path(f).read_text()) for f in sys.argv[1:3]), road)
    with OUT[road].open('wb') as raw, gzip.GzipFile(fileobj=raw, mode='wb', mtime=0, filename='') as f:
        f.write(json.dumps(result, separators=(',', ':')).encode())
    print({k: (len(v['idx'])//3, len(v['v'])//9) for k, v in result.items()}, sum(len(v['idx'])//3 for v in result.values()), OUT[road].stat().st_size)
