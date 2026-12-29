"""Turn the road kit's GA 400 mainline into per-square triangles for the strip's mesh packets.

    python mainline_pack.py KIT-low.json KIT-piers.json IN.json [i85]

The first two are the study's outputs and IN.json is mainline.py's, for its ground. Writes mainline.json.gz or i85.json.gz.

The kit draws the roads (web/scripts/tiles/roads/mainline.study.ts). On the ground this
adds the kit's barrier along each inside shoulder and drops the buried undersides. The bridges and the raised
road between them keep their undersides and both guards, and stand on the kit's own columns. Straight rows are
joined and the result is cut at the 800 m squares. Ramps come with the road they leave (RAMPS in mainline.py). Where one
climbs to a bridge its sides go down to the ground. strip-bake.mjs adds it to each square's mesh, so it costs no draw.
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
from mainline import OTHER, ROADS, mainline, ramps

HERE = Path(__file__).parent
OUT = {'ga400': HERE/'mainline.json.gz', 'i85': HERE/'i85.json.gz'}
DATUM = 323.8
LOOSE, PAINTED = 30, 6    # metres over which a ramp widens into the painted one that carries on from it, and that one's width
TAPER, RIM, SLIM = 45, 1.3, .75   # a wide ramp narrows into the next over this far; its edge line and kerb keep their width; no dashes in slimmer lanes
DENTED = {'963910199', '9236295', '975651170', '274792330'}     # ramps that join GA 400 where it gains their lane
BANKED = 25           # a ramp takes on the cross slope of the street it meets over this far
SOUTH = -7449         # where the southbound road leaves the ground
BANK = (890, 1190)    # the track owner's walled rail bank stands here instead
PAINT = {(218, 210, 190), (202, 134, 17)}
CONCRETE = (149, 141, 124)
EARTH = (99, 91, 79)      # the kit's deck sides and undersides
ROAD = (23, 24, 28)
LIFT = .03            # packets hold 2.5 cm steps, so the paint needs a second one above the road
APART = .04           # and a little more beside the other road
EDGE = -6500          # the strip's south edge, which is also a square's edge
LEVEL, PLAN = .01, .03  # how far a joined row may leave the kit's own surface
GRASS = (-1, -1, -1)      # not a colour: a wall's top is drawn with the ground's own paint, so it follows the season
FREE = .04, .12         # the same on a ramp's bridge, which stands clear of other roads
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


def rows(quad, colour, way=None):
    """Chains of faces joined end to end, each as two rails of points, with the face winding kept.
    With `way`, each face's direction of travel, only edges across it join: a deck's side and underside share a
    colour and an edge, and would otherwise chain around the deck.
    """
    grid = lambda q: tuple(np.rint(q*1000).astype(int).tolist())
    length = np.linalg.norm(quad-np.roll(quad, -1, 1), axis=2)
    # Dashes are 3 m long and rows up to 8 m, so the across edge is the shared one, not always the short one.
    ends = defaultdict(list)
    for i, q in enumerate(quad):
        for k in range(4):
            if length[i, k] > 1e-3 and (way is None or abs((q[(k+1) % 4]-q[k])[[0, 2]]@way[i]) < .7*length[i, k]):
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
        if way is not None and (i, 0) not in link and (i, 2) not in link and (i, 1) not in link and (i, 3) not in link:
            axis = int(abs((quad[i][1]-quad[i][0])[[0, 2]]@way[i]) > abs((quad[i][2]-quad[i][1])[[0, 2]]@way[i]))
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


def together(chains, level=LEVEL, plan=PLAN):
    """Thin chains that share edges at the same rows, or light shows through where one skips a point the other keeps."""
    grid = lambda q: tuple(np.rint(q*1000).astype(int).tolist())
    names = [[(grid(a), grid(b)) for a, b in zip(left, right)] for left, right, _ in chains]
    held, keeps = set(), [None]*len(chains)
    while True:
        before = len(held)
        for i in sorted(range(len(chains)), key=lambda i: -len(names[i])):
            stops = {k for k, pair in enumerate(names[i]) if pair[0] in held or pair[1] in held}
            keeps[i] = thin(*chains[i][:2], level=level, plan=plan, stops=stops)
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


def ground(source):
    """Lowest ground around a point, in scene height, from the kit's own input."""
    patch = source['patches']['mainline']
    m = patch['manifest']
    grid = np.array(patch['heights']).reshape(m['rows'], m['cols'])*m['scaleM']+m['offsetM']-DATUM

    def low(x, z):
        i = np.clip(int((x-m['bounds']['minX'])/m['stepM']), 0, m['cols']-2)
        j = np.clip(int((z-m['bounds']['minZ'])/m['stepM']), 0, m['rows']-2)
        return grid[j:j+2, i:i+2].min()
    return low


def footed(face, colour, low):
    """A ramp's side, carried down into the ground where the ramp stands above it."""
    up = np.cross(face[1]-face[0], face[2]-face[0])+np.cross(face[2]-face[0], face[3]-face[0])
    if colour != EARTH or abs(up[1]) > .3*np.linalg.norm(up):
        return face, colour
    under = np.zeros(4, bool)
    under[np.argsort(face[:, 1])[:2]] = True
    ends = face[under]
    foot = min(low(*(ends[0]+(ends[1]-ends[0])*t)[[0, 2]]) for t in (0, .25, .5, .75, 1))-.3
    if foot > ends[:, 1].min():
        return face, colour
    out = face.copy()
    out[under, 1] = foot
    return out, CONCRETE if ends[:, 1].min()-foot > .8 else EARTH


def loose_ends():
    """(ramp, end) of each ramp that carries on as ground paint."""
    return {('543459736', 0), ('9234700', 0), ('96024372', -1), ('678209709', 0), ('1016564628', -1), ('975651169', 0), ('637254521', -1)}


def narrow(quad, colour, way, links):
    """Brings a ramp's edges to the width of what it meets over its last metres: a ramp of fewer lanes, or ground paint."""
    node = lambda p: tuple(np.round(p[:2], 1))
    joints = []
    for key, (pts, _, lanes) in links.items():
        for end in (0, -1):
            loose = (key, end) in loose_ends()
            met = [n for k, (q, _, n) in links.items() if k != key for e in (0, -1) if node(q[e]) == node(pts[end])]
            if not loose and (len(met) != 1 or met[0] >= lanes):
                continue
            joints.append((key, end))
            p = np.array([q[:3] for q in (pts if end == 0 else pts[::-1])])
            line = sh.LineString(p[:, :2])
            mine = np.flatnonzero([w[0] == 'ramp '+key for w in way])
            q = quad[mine].reshape(-1, 3)
            s = sh.line_locate_point(line, sh.points(q[:, [0, 2]]))
            foot = np.array([line.interpolate(v).coords[0] for v in s])
            off = q[:, [0, 2]]-foot
            wide = np.hypot(*off.T)
            tread = np.repeat((colour[mine] == ROAD).all(1), 4)
            half = wide[tread & (s < 1)].max()
            change = half-PAINTED/2 if loose else (lanes-met[0])*decks.LANE/2
            t = np.clip(1-s/min(TAPER if lanes > 1 else LOOSE, .6*line.length if not loose else line.length), 0, 1)
            t = t*t*(3-2*t)
            # The rim moves as it is, and what lies between the rims closes up.
            room = half-RIM
            to = np.where(wide > room, wide-change*t, wide*(room-change*t)/room)
            q[:, [0, 2]] = foot+off*(to/np.maximum(wide, 1e-9))[:, None]
            if loose and key != '637254521':      # and its kerbs run out; that one is drawn above its mapped level here
                along = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
                top = np.interp(s, along, p[:, 2])-DATUM+LIFT+.12
                q[:, 1] = np.where(q[:, 1] > top, top+(q[:, 1]-top)*(1-t), q[:, 1])
            quad[mine] = q.reshape(-1, 4, 3)
            slim = ((half-change*t)/half < SLIM).reshape(-1, 4).any(1)
            dash = np.array([tuple(c) in PAINT for c in colour[mine].tolist()]) & (wide.reshape(-1, 4).max(1) < room)
            quad[mine[dash & slim]] = quad[mine[dash & slim]][:, :1]
    return joints


def bank_ends(quad, colour, way, links):
    """Tilts a ramp's last metres to the banked street that carries on from it: the kit draws ramps flat across."""
    met = []
    for street in arms.load():
        for key, (pts, _, _) in links.items():
            for end in (0, -1):
                p = np.array([q[:3] for q in (pts if end == 0 else pts[::-1])])
                if street.road.distance(sh.Point(p[0, :2])) > .3 or key in ('963910199', '29346974') or street.deck.shape.distance(sh.Point(p[0, :2])) < .5:
                    continue
                line = sh.LineString(p[:, :2])
                mine = np.flatnonzero([w[0] == 'ramp '+key for w in way])
                q = quad[mine].reshape(-1, 3)
                s = sh.line_locate_point(line, sh.points(q[:, [0, 2]]))
                foot = np.array([line.interpolate(v).coords[0] for v in s])
                d = p[1, :2]-p[0, :2]
                n = np.array([-d[1], d[0]])/np.hypot(*d)
                here = np.array([line.interpolate(min(v+.5, line.length)).coords[0] for v in s])-np.array([line.interpolate(max(v-.5, 0)).coords[0] for v in s])
                across = ((q[:, [0, 2]]-foot)*np.c_[-here[:, 1], here[:, 0]]).sum(1)/np.maximum(np.hypot(*here.T), 1e-9)
                road = np.repeat((colour[mine] == ROAD).all(1), 4) & (s < .2)
                reach = np.abs(across[road]).max()
                at = np.linspace(-reach, reach, 9)
                spots = p[0, :2]+n*at[:, None]
                want = street.level(spots)+decks.LIFT-arms.DROP-DATUM
                have = np.interp(at, *zip(*sorted(zip(across[road], q[road, 1]))))
                # One slope from edge to edge, so that the paint stays on the road.
                slope, middle = np.polyfit(at[1:-1], (want-have)[1:-1], 1)
                t = np.clip(1-s/BANKED, 0, 1)
                q[:, 1] += (middle+slope*across)*t*t*(3-2*t)
                quad[mine] = q.reshape(-1, 4, 3)
                met.append((key, end, np.round(want-have, 2)[[0, 4, 8]].tolist()))
    return met


def dents(faces, links, lines):
    """Where a ramp joins, the kit bends its last metres in to the road's centreline before the wider road begins.

    Paves the dent out to the straight line across it. Returns the new faces and the numbers of old lines and kerbs in it.
    """
    more, gone, joins = [], set(), []
    top = [(q, i) for i, (q, col) in enumerate(faces) if tuple(col) == ROAD and abs(np.cross(q[1]-q[0], q[2]-q[0])[1]) > .8*np.linalg.norm(np.cross(q[1]-q[0], q[2]-q[0]))]
    shapes = [sh.Polygon(q[:, [0, 2]]).buffer(.2, join_style='mitre') for q, _ in top]
    tree = sh.STRtree(shapes)
    spots = np.array([q.mean(0) for q, _ in faces])
    for key in sorted(DENTED & set(links)):
        pts = links[key][0]
        for end in (0, -1):
            p = np.array([q[:3] for q in (pts if end == 0 else pts[::-1])])
            for run, axis in lines.items():
                axis = axis[np.r_[True, np.hypot(*np.diff(axis, axis=0).T) > 1e-6]]
                line = sh.LineString(axis)
                if line.distance(sh.Point(p[0, :2])) > .5:
                    continue
                at, level = line.project(sh.Point(p[0, :2])), p[0, 2]-DATUM
                own = sh.LineString(p[:, :2])
                far = np.array(own.interpolate(min(35, own.length)).coords[0])
                ahead = 1 if line.project(sh.Point(far)) > at else -1
                base = lambda t: np.array(line.interpolate(at+ahead*t).coords[0])
                def across(t):
                    d = base(t+.5)-base(t-.5)
                    n = np.array([-d[1], d[0]])/np.hypot(*d)
                    return n if n@(far-base(35)) > 0 else -n
                def outer(t):
                    a, n = base(t), across(t)
                    ray = sh.LineString([a+n*1, a+n*24])
                    hit = [k for k in tree.query(ray, predicate='intersects') if abs(top[k][0][:, 1].mean()-level) < 1.6]
                    parts = [g for g in sh.get_parts(sh.union_all([shapes[k] for k in hit]) & ray) if g.distance(sh.Point(a+n*1.5)) < 1.5] if hit else []
                    return max((np.hypot(*(np.array(c)-a)) for g in parts for c in g.coords), default=np.nan)-.2
                t = np.arange(-24., 60, 1)
                edge = np.array([outer(v) for v in t])
                # Past the join, the road ends where the ramp stands clear of it. A tear at the join itself does not count.
                stop = next((k for k in range(34, len(t)) if not edge[k] > edge[k-1]-2), len(t))
                t, edge = t[:stop], edge[:stop]
                ok = ~np.isnan(edge)
                t, edge = t[ok], edge[ok]
                hull = []
                for q in zip(t, edge):
                    while len(hull) > 1 and (hull[-1][1]-hull[-2][1])*(q[0]-hull[-2][0]) <= (q[1]-hull[-2][1])*(hull[-1][0]-hull[-2][0]):
                        hull.pop()
                    hull.append(q)
                to = np.interp(t, *zip(*hull))
                deep = to-edge
                k = int(deep.argmax())
                if deep[k] < .5:
                    continue
                a, b = k, k
                while a > 0 and deep[a] > .02:
                    a -= 1
                while b < len(t)-1 and deep[b] > .02:
                    b += 1
                joins.append((key, run, round(float(deep[k]), 1), round(float(t[b]-t[a]))))
                rows = []
                for m in range(a, b+1):
                    c, n = base(t[m]), across(t[m])
                    q = c+n*(edge[m]-.5)
                    near = [i for i in tree.query(sh.Point(q), predicate='intersects') if abs(top[i][0][:, 1].mean()-level) < 1.6]
                    y = np.nan
                    if near:
                        f = top[near[0]][0]
                        y = float(np.linalg.lstsq(np.c_[f[:, [0, 2]]-q, np.ones(len(f))], f[:, 1], rcond=None)[0][2])
                    rows.append((c, n, edge[m]-.4, to[m], y))
                ys = np.array([r[4] for r in rows])
                ys = np.interp(np.arange(len(ys)), np.flatnonzero(~np.isnan(ys)), ys[~np.isnan(ys)])
                put = lambda r, d, y: np.array([*(r[0]+r[1]*d), y])[[0, 2, 1]]
                up = lambda q: q if np.cross(q[1]-q[0], q[2]-q[0])[1] > 0 else q[::-1]
                line3 = np.array([put(r, r[3], y) for r, y in zip(rows, ys)])
                keep = thin(line3, line3, level=.02, plan=.06)
                for i, j in zip(keep, keep[1:]):
                    r, w, y, v = rows[i], rows[j], ys[i], ys[j]
                    start = min(q[2] for q in rows[max(i-2, 0):j+3])     # below the ragged edge, all along
                    more.append((up(np.array([put(r, start, y), put(r, r[3], y), put(w, w[3], v), put(w, start, v)])), ROAD))
                    more.append((up(np.array([put(r, r[3]-RIM+.1, y+2*LIFT), put(r, r[3]-RIM+.4, y+2*LIFT), put(w, w[3]-RIM+.4, v+2*LIFT), put(w, w[3]-RIM+.1, v+2*LIFT)])), (218, 210, 190)))
                # The bent line and kerb now stand inside the road.
                area = sh.Polygon([*(r[0]+r[1]*(r[2]-RIM-.3) for r in rows), *(r[0]+r[1]*(r[3]+.05) for r in rows[::-1])]).buffer(0)
                inside = sh.contains_xy(area, spots[:, 0], spots[:, 2]) & (np.abs(spots[:, 1]-ys.mean()) < 1.8)
                gone |= {int(i) for i in np.flatnonzero(inside) if tuple(faces[i][1]) in (CONCRETE, (218, 210, 190)) and np.ptp(faces[i][0][:, [0, 2]], axis=0).max() < 30}
    return more, gone


def abutments(links, treads, low):
    """The wall under a ramp where its climb meets a bridge."""
    node = lambda p: tuple(np.round(p[:2], 1))
    bridges = {node(p) for pts, bridge, _ in links.values() if bridge for p in (pts[0], pts[-1])}
    # Two climbs can start from one bridge end, and the kit draws the shared part once.
    climbs = {'ramp '+k for k, (_, bridge, _) in links.items() if not bridge}
    q = np.array([p for run, left, right in treads if run in climbs for p in (*left, *right)])
    done = set()
    for key, (pts, bridge, _) in links.items():
        for a, b in ((pts[0], pts[1]), (pts[-1], pts[-2])):
            if bridge or node(a) not in bridges or node(a) in done:
                continue
            done.add(node(a))
            into = np.array(b[:2])-a[:2]
            into /= np.hypot(*into)
            off = q[:, [0, 2]]-a[:2]
            near = (np.abs(off@into) < 1.5) & (np.hypot(*off.T) < 8)
            if near.sum() < 2:
                raise ValueError(f'No road at the end of ramp {key}')
            across = off[near]@np.array([-into[1], into[0]])
            one, two = q[near][across.argmin()], q[near][across.argmax()]
            foot = min(low(*(one+(two-one)*t)[[0, 2]]) for t in (0, .5, 1))-.3
            if foot > min(one[1], two[1])-1:
                continue
            face = np.array([one-(0, .2, 0), two-(0, .2, 0), [two[0], foot, two[2]], [one[0], foot, one[2]]])
            n = np.cross(face[1]-face[0], face[2]-face[0])
            yield (face if n[[0, 2]]@into < 0 else face[::-1]), CONCRETE


def build(kit, columns, source, road='ga400'):
    main = road == 'ga400'
    p = np.array(kit['p']).reshape(-1, 3, 3)
    c = np.rint(np.array(kit['c']).reshape(-1, 3, 3)[:, 0]).astype(int)
    quad, colour, single = quads(p, c)
    ways, order = mainline(road)
    links, low = ramps(road), ground(source)
    # The kit drew the other road too, so that the two meet. Its faces are in its own pack.
    (near, runs), beyond = mainline(OTHER[road]), ramps(OTHER[road])
    climbs = {'ramp '+k for k, (_, bridge, _) in links.items() if not bridge}
    # The nearest mapped way decides which road a face belongs to, in height too: a flyover is not the road beneath it.
    survey = []
    for r in (road, OTHER[road]):
        with (HERE/ROADS[r][1]).open() as f:
            survey += [{**row, 'run': (r, row['run'])} for row in csv.DictReader(f)]
    spots, owner = [], []
    for (whose, run), keys in {**{(road, k): v for k, v in order.items()}, **{(OTHER[road], k): v for k, v in runs.items()}}.items():
        level = np.array([[float(r[k]) for k in ('x', 'z', 'tread')] for r in survey if r['run'] == (whose, run)])
        beside = cKDTree(level[:, :2])
        for key in keys:
            line = np.array((ways if whose == road else near)[key]['pts'])
            for a, b in zip(line, line[1:]):
                n = max(2, int(np.hypot(*(b-a))/2))
                q = a+(b-a)*np.linspace(0, 1, n)[:, None]
                spots += np.c_[q, level[beside.query(q)[1], 2]].tolist()
                owner += [(run if whose == road else 'other', key)]*n
    for key, (pts, *_) in {**links, **beyond}.items():
        for a, b in zip(np.array(pts), np.array(pts)[1:]):
            n = max(2, int(np.hypot(*(b-a)[:2])/2))
            spots += (a+(b-a)*np.linspace(0, 1, n)[:, None]).tolist()
            owner += [('ramp '+key if key in links else 'other', key)]*n
    nearest = cKDTree(spots)
    whose = lambda middle: [owner[i] for i in nearest.query(middle[:, [0, 2, 1]]+(0, 0, DATUM))[1]]
    way = whose(quad.mean(1))
    # Lone triangles fill the gores where two roads part.
    single = [t for t, (run, _) in zip(single, whose(np.array([q.mean(0) for q, _ in single]))) if run != 'other'] if single else []
    # The kit runs the main road's guard on across a ramp's lane where the mapped ramp cuts the corner. Not here.
    middle = np.concatenate([a+(b-a)*np.linspace(0, 1, max(2, int(np.hypot(*(b-a)[:2])/.5)))[:, None]
                             for pts, *_ in [*links.values(), *beyond.values()] for a, b in zip(np.array(pts), np.array(pts)[1:])])
    guards = np.flatnonzero((colour == CONCRETE).all(1))
    q = quad[guards]
    edges = np.roll(q, -1, 1)-q
    longest = np.linalg.norm(edges, axis=2).argmax(1)
    row = np.arange(len(q))
    on = q[row, longest][:, None]+edges[row, longest][:, None]*np.linspace(0, 1, 9)[None, :, None]
    d, k = cKDTree(middle[:, :2]).query(on[:, :, [0, 2]].reshape(-1, 2))
    across = (d < 1.6) & (np.abs(on[:, :, 1].ravel()+DATUM-.12-middle[k, 2]) < 1.5)
    gone = guards[across.reshape(-1, 9).sum(1) > 1]
    quad[gone] = quad[gone][:, :1]
    # And the other way round: a ramp's guards and lines start only where it leaves the main road's lanes. A piece near
    # the middle of those lanes counts as the main road's own, so go by depth inside them, and by direction for lines.
    lanes = [(np.array(w[k]['pts'], float), int(w[k]['tags']['lanes'])*3.55/2) for w, o in ((ways, order), (near, runs)) for keys in o.values() for k in keys]
    inner = np.array([(*q, half, *(b-a)[:2]/np.hypot(*(b-a)[:2])) for line, half in lanes for a, b in zip(line, line[1:]) for q in a[:2]+(b-a)[:2]*np.linspace(0, 1, max(2, int(np.hypot(*(b-a)[:2]))))[:, None]])
    level = np.array([(float(r['x']), float(r['z']), float(r['tread'])) for r in survey])
    trim = np.flatnonzero([tuple(c) in PAINT or tuple(c) == CONCRETE for c in colour.tolist()])
    if len(trim):
        m = quad[trim].mean(1)
        d, k = cKDTree(inner[:, :2]).query(m[:, [0, 2]])
        same = np.abs(level[cKDTree(level[:, :2]).query(m[:, [0, 2]])[1], 2]-DATUM-m[:, 1]) < 2.5      # a guard top on a ramp that starts 1 m high
        ramp, guard = np.array([way[i][0].startswith('ramp ') for i in trim]), (colour[trim] == CONCRETE).all(1)
        edges = (np.roll(quad[trim], -1, 1)-quad[trim])[:, :, [0, 2]]
        long = edges[np.arange(len(trim)), np.hypot(*edges.transpose(2, 0, 1)).argmax(1)]
        skew = np.abs(long[:, 0]*inner[k, 4]-long[:, 1]*inner[k, 3])/np.maximum(np.hypot(*long.T), 1e-9)
        deep = np.where(ramp, .3, 1.2)
        gone = trim[(d < inner[k, 2]-deep) & same & (ramp | guard | (skew > .1))]
        quad[gone] = quad[gone][:, :1]
    narrow(quad, colour, way, links)
    if main:
        bank_ends(quad, colour, way, links)
    flat = np.array([run in climbs or (run in order and not ways[k]['tags'].get('bridge') and (z < SOUTH or not main))
                     for (run, k), z in zip(way, quad.mean(1)[:, 2])])
    size = np.linalg.norm(np.cross(quad[:, 2]-quad[:, 0], quad[:, 1]-quad[:, 3]), axis=1)
    up = np.array([np.cross(q[1]-q[0], q[2]-q[0])[1]+np.cross(q[2]-q[0], q[3]-q[0])[1] for q in quad])/np.maximum(size, 1e-12)
    use = flat & (size > 1e-6) & (up > -.5)
    # Which way each face's road runs, for the ramps.
    course = {}
    for key, (pts, *_) in links.items():
        line = np.array([p[:2] for p in pts])
        step = np.diff(line, axis=0)
        fine = np.concatenate([a+(b-a)*np.linspace(0, 1, 20)[:, None] for a, b in zip(line, line[1:])])
        course['ramp '+key] = cKDTree(fine), np.repeat(step/np.hypot(*step.T)[:, None], 20, 0)

    def heading(run, mine):
        if run not in course:
            return None
        tree, step = course[run]
        return step[tree.query(quad[mine].mean(1)[:, [0, 2]])[1]]
    # Guards the kit put on an inside edge: the median barrier below stands there instead.
    centre = {run: cKDTree(np.concatenate([dense(ways[k]['pts']) for k in keys])) for run, keys in order.items()}
    middle = quad.mean(1)[:, [0, 2]]
    guard = (colour == CONCRETE).all(1)
    for run, other in (('sb', 'nb'), ('nb', 'sb')) if main else ():     # I-85 keeps the kit's own
        mine = guard & np.array([w[0] == run for w in way])
        here = centre[run].data[centre[run].query(middle)[1]]
        there = centre[other].data[centre[other].query(here)[1]]
        use &= ~(mine & (((middle-here)*(there-here)).sum(1) > 0))
    faces, treads, extra = [], [], set()       # extra: the faces of ramps, street decks and streets, by number
    everyone = [*order, *('ramp '+k for k in links)]
    for run in everyone:
        start, mine = len(faces), use & np.array([w[0] == run for w in way])
        for left, right, col in rows(quad[mine], colour[mine], heading(run, mine)):
            keep = thin(left, right)
            col = tuple(col.tolist())
            if col in PAINT:
                left, right = left+(0, LIFT, 0), right+(0, LIFT, 0)
            for a, b in zip(keep, keep[1:]):
                face = np.array([right[a], left[a], left[b], right[b]])
                faces.append(footed(face, col, low) if run in climbs else (face, col))
            if col == ROAD:
                treads.append((run, left, right))
        if run not in order:
            extra |= set(range(start, len(faces)))
    if main:
        faces += [(q, CONCRETE) for q in walls([w for w in treads if w[0] in order], ways, order)]
    raised = ~flat & (size > 1e-6)
    for run in everyone:
        start, mine = len(faces), raised & np.array([w[0] == run for w in way])
        chains = list(rows(quad[mine], colour[mine], heading(run, mine)))
        # Paint lies on the road and shares no edge that shows light.
        slack = (LEVEL, PLAN) if run in order else FREE
        solid = [c for c in chains if tuple(c[2].tolist()) not in PAINT]
        for (left, right, col), keep in zip(solid, together(solid, *slack)):
            col = tuple(col.tolist())
            faces += [(np.array([right[a], left[a], left[b], right[b]]), col) for a, b in zip(keep, keep[1:])]
            if col == ROAD:
                treads.append((run, left, right))
        for left, right, col in chains:
            col = tuple(col.tolist())
            if col in PAINT:
                left, right = left+(0, LIFT, 0), right+(0, LIFT, 0)
                keep = thin(left, right, level=slack[0], plan=slack[1])
                faces += [(np.array([right[a], left[a], left[b], right[b]]), col) for a, b in zip(keep, keep[1:])]
        if run not in order:
            extra |= set(range(start, len(faces)))
    lines = {run: np.concatenate([dense(ways[k]['pts']) for k in keys]) for run, keys in order.items()}
    mouths = cKDTree(np.concatenate([dense([p[:2] for p in pts]) for pts, *_ in [*links.values(), *beyond.values()]]))
    faces += [(q, CONCRETE) for q in bridge_gaps(faces, [w for w in treads if w[0] in order], {r: v[np.r_[True, np.hypot(*np.diff(v, axis=0).T) > 1e-6]] for r, v in lines.items()})
              if mouths.query(q.mean(0)[[0, 2]])[0] > 3]        # a ramp's mouth stays open
    start = len(faces)
    faces += abutments(links, treads, low)
    extra |= set(range(start, len(faces)))
    trunk = cKDTree(np.concatenate(list(lines.values())))
    branch = cKDTree(np.concatenate([dense([p[:2] for p in pts]) for pts, *_ in links.values()])) if links else None
    for box in columns:
        at = np.array(box).reshape(4, 4)[3, [0, 2]]
        if branch and branch.query(at)[0] < trunk.query(at)[0]:
            extra |= set(range(len(faces), len(faces)+4))
        faces += [(q, CONCRETE) for q in sides(box)]
    if main:
        streets = decks.load()
        faces += retaining(json.loads((HERE/'walls.json').read_text())['walls'], streets, links.values())
        named = {s.deck.name for s in arms.load()}
        faces += [(q-(0, DATUM, 0), col) for d in streets if d.name not in named for part in (decks.faces, decks.posts) for q, col in part(d)]
        start = len(faces)
        faces += [(q-(0, DATUM, 0), col) for d in streets if d.name in named for part in (decks.faces, decks.posts) for q, col in part(d)]
        faces += [(q-(0, DATUM, 0), col) for q, col in arms.faces()]
        extra |= set(range(start, len(faces)))
    faces += [(q+(0, LIFT*(col in PAINT), 0), col) for q, col in single]
    # Beside the other road its pavement may lie a little higher: each pack drops its own surplus rows.
    theirs = cKDTree([p for p, (run, _) in zip(spots, owner) if run == 'other'])
    for i, (q, col) in enumerate(faces):
        if col in PAINT:
            m = q.mean(0)
            d, k = theirs.query((m[0], m[2], m[1]+DATUM))
            if d < 14 and abs(theirs.data[k][2]-m[1]-DATUM) < 1:
                faces[i] = q+(0, APART, 0), col
    paved, gone = dents(faces, links, lines) if links else ([], set())
    extra |= set(range(len(faces), len(faces)+len(paved)))
    faces += paved
    if main and links:
        import far_form
        far_form.write(treads, faces, [q for q, col in paved if col == ROAD], [np.array(b).reshape(4, 4) for b in columns], branch, trunk, climbs, low)
    # The road itself comes first in each square, so that Low can load the rest one whole crossing at a time.
    return split([f for i, f in enumerate(faces) if i not in extra and i not in gone], [faces[i] for i in sorted(extra-gone)])


def split(faces, extra=()):
    """Coloured faces as each square's packet. Ground on the walls and in the beds goes into its own lists."""
    faces = list(faces)
    out, banks, beds, first = defaultdict(lambda: ({}, [])), defaultdict(list), defaultdict(list), {}
    for i, (q, col) in enumerate([*faces, *extra]):
        if i == len(faces):
            first = {key: len(idx) for key, (_, idx) in out.items()}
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
    # road: how many of the indices are the road's own.
    return {key: dict(v=[k for v in seen for k in v], idx=idx, **({'road': first.get(key, 0)} if extra else {}), **({'bank': banks[key]} if key in banks else {}),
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


def retaining(some, streets=(), links=()):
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
        # The same under a ramp, which runs along the top of some walls.
        for pts, _, lanes in links:
            line = np.concatenate([a+(b-a)*np.linspace(0, 1, 20)[:, None] for a, b in zip(np.array(pts), np.array(pts)[1:])])
            for edge in (front, back):
                d, k = cKDTree(line[:, :2]).query(edge[:, [0, 2]])
                under = (d < lanes*3.55/2+6) & (np.abs(edge[:, 1]-line[k, 2]) < 2)
                edge[under, 1] = np.minimum(edge[under, 1], line[k[under], 2]-.1)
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
    road = (sys.argv[4:] or ['ga400'])[0]
    result = build(*(json.loads(Path(f).read_text()) for f in sys.argv[1:4]), road)
    with OUT[road].open('wb') as raw, gzip.GzipFile(fileobj=raw, mode='wb', mtime=0, filename='') as f:
        f.write(json.dumps(result, separators=(',', ':')).encode())
    print({k: (len(v['idx'])//3, len(v['v'])//9) for k, v in result.items()}, sum(len(v['idx'])//3 for v in result.values()), OUT[road].stat().st_size)
