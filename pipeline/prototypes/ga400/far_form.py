"""The small form of the crossings over and beside GA 400, for Low: always loaded, seen until the sharp form is drawn.

Tops, one upright face on each open side, and columns. No beams, islands, paint, undersides or guard thickness.
mainline_pack.py calls write() with the strips it draws the sharp form from. Writes far.json.gz: for each crossing its
origin, `v` (x, y, z in 1/40 m, normal, colour) and `idx`. Tier: inferred, like the sharp form.
"""
import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.spatial import cKDTree

import arms
import decks

HERE = Path(__file__).parent
RISE, SIDEWAYS = .06, .25       # how far a thinned strip may leave the sharp one, up and across
OUT, STEP = .8, 1.5             # a side is open where no road lies this far beyond it, within this height
DEPTH = 1.2                     # the kit's deck
TALL = .84
NORTH = -9300                   # ramps north of this belong to the Lenox crossing
UP = (0, 127, 0)
CONCRETE, ROAD, PALE = (149, 141, 124), (23, 24, 28), decks.PALE


class Mesh:
    def __init__(self):
        self.seen, self.idx = {}, []

    def add(self, q, colour, normal=None):
        """One triangle or quad. Upright faces share their corners' normals along a strip where `normal` gives them."""
        if normal is None:
            n = np.cross(q[1]-q[0], q[2]-q[0])
            normal = [np.rint(n*127/np.linalg.norm(n)).astype(int).tolist()]*len(q)
        at = [self.seen.setdefault((*np.rint(np.array(p)*40).astype(int).tolist(), *n, *colour), len(self.seen)) for p, n in zip(q, normal)]
        for t in ((0, 1, 2), (0, 2, 3))[:len(q)-2]:
            t = [at[k] for k in t]
            if len(set(t)) == 3:
                self.idx += t


SHARE = np.array([[1/3, 1/3, 1/3], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]])


def triangles(shape, level, room, most=.08):
    """A flat shape on uneven ground, cut into cells that are halved only where a point would be more than `most` off."""
    shape = sh.set_precision(shape.simplify(.4).buffer(-.05, join_style='mitre').buffer(.05, join_style='mitre'), .01)
    x0, z0, x1, z1 = shape.bounds
    size = 64
    todo = [(a*size, b*size, size) for a in range(int(x0//size), int(x1//size)+1) for b in range(int(z0//size), int(z1//size)+1)]
    done, worst = [], 0
    while todo:
        x, z, size = todo.pop()
        part = [p for p in sh.get_parts(sh.set_precision(shape & sh.box(x, z, x+size, z+size), .01)) if p.geom_type == 'Polygon' and p.area > .2]
        if not part:
            continue
        tri = [np.array(t.exterior.coords)[:3] for p in part for t in sh.get_parts(sh.constrained_delaunay_triangles(p))]
        y = [level(t) for t in tri]
        inside = np.concatenate([SHARE@t for t in tri])
        keep = room.contains(sh.points(inside))
        miss = float((np.abs(np.concatenate([SHARE@v for v in y])-level(inside))*keep).max())
        if miss > most and size > 2:
            half = size/2
            todo += [(x+u*half, z+v*half, half) for u in (0, 1) for v in (0, 1)]
            continue
        done += zip(tri, y)
        worst = max(worst, miss)
    return done, worst


def upright(mesh, a, b, low, high, out):
    """The faces beside a strip of points, sharing corners."""
    line = np.array(a)
    d = np.gradient(line[:, [0, 2]], axis=0)
    n = np.c_[d[:, 1], -d[:, 0]]/np.maximum(np.hypot(*d.T), 1e-9)[:, None]
    n *= np.sign((n*out).sum(1)+1e-12)[:, None]
    normal = [(int(round(x*127)), 0, int(round(z*127))) for x, z in n]
    for i in range(len(line)-1):
        q = np.array([[line[i][0], low[i], line[i][2]], [line[i][0], high[i], line[i][2]], [line[i+1][0], high[i+1], line[i+1][2]], [line[i+1][0], low[i+1], line[i+1][2]]])
        at = [normal[i], normal[i], normal[i+1], normal[i+1]]
        c = np.cross(q[1]-q[0], q[2]-q[0])
        if c[0]*n[i][0]+c[2]*n[i][1] < 0:
            q, at = q[::-1], at[::-1]
        mesh.add(q, CONCRETE, at)


def ramps(mesh, here, treads, faces, columns, branch, trunk, climbs, low):
    import mainline_pack as mp
    mine = [(run, left, right) for run, left, right in treads if run.startswith('ramp') and here(left[:, 2].mean())]
    keeps = mp.together([(left, right, None) for _, left, right in mine], RISE, SIDEWAYS)
    quads = [(np.array([left[k], right[k], right[k+1], left[k+1]])) for _, left, right in treads for k in range(len(left)-1)]
    tree = sh.STRtree([sh.Polygon(q[:, [0, 2]]).buffer(.02) for q in quads])
    height = np.array([q[:, 1].mean() for q in quads])
    guards = np.concatenate([q for q, col in faces if tuple(col) == CONCRETE])
    guard = cKDTree(guards[:, [0, 2]])
    worst = 0
    for (run, left, right), keep in zip(mine, keeps):
        for a, b in zip(keep, keep[1:]):
            q = np.array([right[a], left[a], left[b], right[b]])
            if np.cross(q[1]-q[0], q[2]-q[0])[1] < 0:
                q = q[::-1]
            mesh.add(q, ROAD, [UP]*4)
            for rail in (left, right):
                flat = np.r_[0, np.cumsum(np.hypot(*np.diff(rail[a:b+1][:, [0, 2]], axis=0).T))]
                chord = rail[a]+(rail[b]-rail[a])*(flat/max(flat[-1], 1e-9))[:, None]
                worst = max(worst, np.abs(chord-rail[a:b+1])[:, 1].max())
        for rail, other in ((left, right), (right, left)):
            away = (rail-other)[:, [0, 2]]
            away /= np.maximum(np.hypot(*away.T), 1e-9)[:, None]
            open_ = []
            for a, b in zip(keep, keep[1:]):
                m = (a+b)//2 if b-a > 1 else a
                p = (rail[m]+rail[min(m+1, len(rail)-1)])/2
                spot = sh.Point(p[[0, 2]]+away[m]*OUT)
                open_.append(not any(abs(height[k]-p[1]) < STEP for k in tree.query(spot, predicate='intersects')))
            start = None
            for i, on in enumerate([*open_, False]):
                if on and start is None:
                    start = i
                if not on and start is not None:
                    ks = keep[start:i+1]
                    line = rail[ks]
                    near = guard.query_ball_point(line[:, [0, 2]], 1.)
                    stands = np.array([any(.5 < guards[g, 1]-p[1] < 1.2 for g in gs) for gs, p in zip(near, line)])
                    foot = np.array([low(p[0], p[2])-.3 for p in line]) if run in climbs else line[:, 1]-DEPTH
                    upright(mesh, line, None, np.minimum(foot, line[:, 1]-.05), line[:, 1]+TALL*stands, away[ks])
                    start = None
    count = 0
    for m in columns:
        at = m[3, [0, 2]]
        if here(at[1]) and branch.query(at)[0] < trunk.query(at)[0]:
            count += 1
            for q in mp.sides(m.ravel()):
                mesh.add(q, CONCRETE)
    return dict(height=round(float(worst), 3), columns=count)


def lenox(mesh):
    import mainline_pack as mp
    said = {}
    for street in arms.load():
        deck = street.deck
        drop = np.array([0, mp.DATUM, 0])
        for t in sh.get_parts(sh.constrained_delaunay_triangles(deck.shape)):
            q = deck.at(np.array(t.exterior.coords)[:3], decks.LIFT)-drop
            mesh.add(q if np.cross(q[1]-q[0], q[2]-q[0])[1] > 0 else q[::-1], PALE, [UP]*3)
        ring, n = deck.ring, len(deck.ring)
        turn = 1 if sh.LinearRing(ring).is_ccw else -1
        shut = [k not in deck.open for k in range(n)]
        first = shut.index(False)
        k = first
        while k < first+n:
            if not shut[k % n]:
                k += 1
                continue
            end = k
            while shut[end % n] and end < first+n:
                end += 1
            line = deck.at(ring[[i % n for i in range(k, end+1)]], decks.LIFT)-drop
            d = np.gradient(line[:, [0, 2]], axis=0)
            upright(mesh, line, None, line[:, 1]-deck.depth, line[:, 1]+TALL, np.c_[d[:, 1], -d[:, 0]]*turn)
            k = end
        level = lambda p, s=street: s.level(np.asarray(p))+decks.LIFT-arms.DROP-mp.DATUM
        flat, miss = triangles(street.road-deck.shape, level, street.road-deck.shape.buffer(.3))
        for t, v in flat:
            q = np.c_[t[:, 0], v, t[:, 1]]
            mesh.add(q if np.cross(q[1]-q[0], q[2]-q[0])[1] > 0 else q[::-1], ROAD, [UP]*3)
        said[deck.name] = dict(height=round(miss, 3), triangles=len(flat))
    return said


def write(treads, faces, paved, columns, branch, trunk, climbs, low):
    out = {}
    for name, here in (('lenox', lambda z: z < NORTH), ('interchange', lambda z: z >= NORTH)):
        mesh = Mesh()
        said = lenox(mesh) if name == 'lenox' else {}
        for q in paved:
            if here(q[:, 2].mean()):
                mesh.add(q, ROAD, [UP]*len(q))
        said |= ramps(mesh, here, treads, faces, columns, branch, trunk, climbs, low)
        out[name] = dict(v=[k for v in mesh.seen for k in v], idx=mesh.idx)
        print(name, len(mesh.idx)//3, 'triangles', len(mesh.seen), 'points', said)
    with (HERE/'far.json.gz').open('wb') as raw, gzip.GzipFile(fileobj=raw, mode='wb', mtime=0, filename='') as f:
        f.write(json.dumps(out, separators=(',', ':')).encode())
