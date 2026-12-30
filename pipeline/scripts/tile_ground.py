"""Seat the strip ground under GA 400 and the open Red and Gold tracks.

tile_ground.json is written by pipeline/prototypes/ga400/ground.py from the levels the road and
track owners signed (docs/plans/ga400-centreline.md). Every node outside its runs is untouched.
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import linprog
from scipy.spatial import Delaunay, cKDTree

TABLE = Path(__file__).with_name('tile_ground.json')
UNDER = 2           # decimetres under a bed or tread, so grid rounding never shows through
CLEAR = 1           # decimetres of daylight kept between any ground and the tread, after rounding
STEP = .36          # half the diagonal between the samples in a cell, so no sliver of a lane is missed
SOUTH = -8100        # north edge of the squares whose ground City pins by hash
FAR_HALF = 1.6      # metres either side of each track kept clear of the far ground: the ballast
DIAGONAL = 7.08     # metres across a grid cell
NORTH, EAST = -11300, 3500  # the strip's outer edges, where a run leaves it
RAISE = 65          # decimetres. The two rail embankments need 6.1 m. More means a run crosses a gap


def planted():
    """Street trees from arms.py: x, z, height, radius."""
    return json.loads(TABLE.read_text()).get('trees', [])


def dense(points):
    """A run every 0.1 m: positions, and levels in decimetres."""
    p = np.array(points, float)
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))])
    at = np.linspace(0, d[-1], int(d[-1]*10)+2)
    x, z, y = (np.interp(at, d, p[:, i]) for i in range(3))
    return np.c_[x, z], y*10


def correct(world, left, top, table=None):
    """Return a corrected copy of a decimetre grid with 5 m nodes from (left, top).

    `set` runs seat the ground and the lowest claim wins. `cap` runs only cut ground that would
    show through a deck. `fill` runs put ground back that a civil reservation dug out: they only
    raise, and every road and track wins over them. Within `clear` metres of any run, the bank beside it comes down only as
    far as it takes to keep every cell off the tread or bed, so a cutting keeps its slope.
    Ends are square, so a run never reaches into the span or bank beyond it.
    """
    table = table or json.loads(TABLE.read_text())
    seat, cap = (np.full(world.shape, np.inf) for _ in range(2))
    fill = np.full(world.shape, -np.inf)
    lanes = []
    for run in table['runs']:
        axis, level = dense(run['points'])
        # A lane touches every node of every cell it crosses.
        reach = max(run['reach'], run['clear']+STEP+DIAGONAL)
        lo = np.maximum(np.floor((axis.min(0)-reach-(left, top))/5).astype(int), 0)
        hi = np.minimum(np.ceil((axis.max(0)+reach-(left, top))/5).astype(int)+1, world.shape[::-1])
        if (hi <= lo).any():
            continue
        i, j = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
        tree = cKDTree(axis)
        inside, target = claim(tree, level-UNDER, np.c_[left+5*i.ravel(), top+5*j.ravel()], run['reach'])
        where = j.ravel()[inside], i.ravel()[inside]
        if run['mode'] == 'fill':
            np.maximum.at(fill, where, target)
            continue
        np.minimum.at(cap if run['mode'] == 'cap' else seat, where, target)
        lanes.append((tree, level, run['clear']+STEP, lo, hi))
    # Caps first: ground that a cap brings back down was never raised.
    fixed = np.minimum(np.where(np.isfinite(seat), seat, np.maximum(world, fill)), cap)
    if (fixed-world).max() > RAISE:
        j, i = np.unravel_index(np.argmax(fixed-world), world.shape)
        raise ValueError(f'Ground raised {(fixed-world).max()/10:.1f} m at {left+5*i}, {top+5*j}')
    for lane in lanes:
        clear(fixed, left, top, *lane)
    return fixed


def seats(x, z, table=None):
    """For the audit: the highest level each node may have, in decimetres, which nodes should sit
    at that level (not the ones under a deck), and which nodes no run moves."""
    table = table or json.loads(TABLE.read_text())
    nodes = np.c_[np.ravel(x), np.ravel(z)].astype(float)
    top, still = np.full(len(nodes), np.inf), np.ones(len(nodes), bool)
    seat, deck = np.zeros((2, len(nodes)), bool)
    for run in table['runs']:
        axis, level = dense(run['points'])
        # Clearing reaches every corner of a cell the lane crosses.
        reach = max(run['reach'], run['clear']+STEP+DIAGONAL)
        near = np.where(((nodes >= axis.min(0)-reach) & (nodes <= axis.max(0)+reach)).all(1))[0]
        if not len(near):
            continue
        tree = cKDTree(axis)
        inside, target = claim(tree, level-UNDER, nodes[near], run['reach'])
        # Ground that is put back carries nothing, so it has no level to hold.
        if run['mode'] != 'fill':
            top[near[inside]] = np.minimum(top[near[inside]], target)
            (deck if run['mode'] == 'cap' else seat)[near[inside]] = True
        still[near[tree.query(nodes[near], distance_upper_bound=reach*1.001)[0] <= reach]] = False
    return tuple(a.reshape(np.shape(x)) for a in (top, seat & ~deck, still))


def covers(tree, points, reach, past=1e-6):
    """Which points a square-ended run covers, allowing `past` metres beyond its ends, and its nearest station."""
    axis = tree.data
    # Nothing past the reach matters, and stopping there makes the search far quicker.
    distance, near = tree.query(points, distance_upper_bound=reach*1.001)
    near = np.minimum(near, len(axis)-1)
    inside = distance <= reach
    for end, inner in ((0, 1), (len(axis)-1, len(axis)-2)):
        out = axis[end]-axis[inner]
        beyond = ((points-axis[end])*out).sum(1) > past*np.hypot(*out)
        inside &= ~((near == end) & beyond)
    return inside, near


def claim(tree, level, points, reach):
    """Which points a run covers, and the level it gives each of them."""
    inside, near = covers(tree, points, reach)
    return inside, level[near[inside]]


def clear(grid, left, top, tree, tread, reach, lo, hi):
    """Lower the high nodes of each cell a lane crosses until the cell stays under the tread."""
    u, v = (a.ravel() for a in np.meshgrid(np.linspace(0, 1, 11), np.linspace(0, 1, 11)))
    # City draws two triangles a cell, split from northwest to southeast. Blending all four corners
    # would hide a high one on that diagonal.
    weight = np.stack([1-np.maximum(u, v), np.maximum(u-v, 0), np.maximum(v-u, 0), np.minimum(u, v)])
    limit = {}
    last = np.minimum(hi, (grid.shape[1]-1, grid.shape[0]-1))
    i, j = (a.ravel() for a in np.meshgrid(np.arange(lo[0], last[0]), np.arange(lo[1], last[1])))
    crossed = tree.query(np.c_[left+5*i+2.5, top+5*j+2.5], distance_upper_bound=reach+DIAGONAL)[0] <= reach+DIAGONAL/2
    j, i = j[crossed], i[crossed]
    cells = np.c_[(left+5*(i[:, None]+u)).ravel(), (top+5*(j[:, None]+v)).ravel()]
    on, at = covers(tree, cells, reach, STEP)
    for j, i, inside, near in zip(j.tolist(), i.tolist(), on.reshape(-1, len(u)), at.reshape(-1, len(u))):
        if not inside.any():
            continue
        level = tread[near[inside]]
        corners = [(j, i), (j, i+1), (j+1, i), (j+1, i+1)]
        now = np.array([grid[c] for c in corners])
        floor = level.min()-UNDER
        excess = np.maximum(now-floor, 0)
        push = (weight[:, inside]*excess[:, None]).sum(0)
        room = np.maximum(level-CLEAR-(weight[:, inside]*(now-excess)[:, None]).sum(0), 0)
        over = push > room
        if over.any():
            keep = (room[over]/push[over]).min()
            for c, e in zip(corners, excess):
                if e:
                    limit[c] = min(limit.get(c, np.inf), np.floor(floor+keep*e))
    for c, h in limit.items():
        grid[c] = min(grid[c], h)


def far_points(rail):
    """Both ballast edges and the centre of a track every 2 m, with the highest far ground allowed, in decimetres."""
    axis, level = dense(rail['points'])
    # The last sample too: the ballast at a portal mouth ends there.
    every = np.unique(np.r_[0:len(axis):20, len(axis)-1])
    axis, level = axis[every], level[every]
    along = np.gradient(axis, axis=0)
    side = np.c_[-along[:, 1], along[:, 0]]/np.hypot(*along.T)[:, None]
    points = np.concatenate([axis+side*o for o in (-FAR_HALF, 0, FAR_HALF)])
    # Nothing can lower the ground on the strip's own edge after rounding, so it keeps the near ground's margin.
    edge = (points[:, 0] >= EAST) | (points[:, 1] <= NORTH)
    return points, np.tile(level, 3)-np.where(edge, CLEAR, UNDER)





def slopes(before, after, top, left, table=None):
    """Slopes for the corrected ground. From SOUTH on they stay as they were: City refuses to open if the
    Lindbergh squares' ground changes by a byte (checkRailTerrain), and their edge row borders a corrected one.
    The table's `opened` boxes are the exception. City does not pin those squares."""
    new, old = (np.array(np.gradient(np.asarray(g, float)*.1, 5)) for g in (after, before))
    first = (SOUTH-top)//5
    if first < len(after):
        x, z = np.meshgrid(left+5*np.arange(new.shape[2]), top+5*np.arange(new.shape[1]))
        away = np.full(x.shape, np.inf)
        for box in (table or json.loads(TABLE.read_text()))['opened']:
            west, east, north, south = box['bounds']
            away = np.minimum(away, np.maximum(np.maximum(west-x, x-east), np.maximum(north-z, z-south)))
        if (np.asarray(before) != np.asarray(after))[(z >= SOUTH) & (away > 0)].any():
            raise ValueError('The ground changed south of the Lindbergh edge')
        held = (z >= SOUTH) & (away > 5)           # a slope looks one node to each side
        new[:, held] = old[:, held]
    return new


def far_cover(order, faces, heights, cols, x, z, table=None):
    """How far a leaf's far ground stands above the highest it may be under any open track, in decimetres."""
    table = table or json.loads(TABLE.read_text())
    worst = -np.inf
    corner = np.c_[np.asarray(order) % cols, np.asarray(order)//cols]*5.+(x, z)
    a, b, c = (corner[faces[:, k]] for k in range(3))
    b, c = b-a, c-a
    area = b[:, 0]*c[:, 1]-b[:, 1]*c[:, 0]
    tall = np.asarray(heights, float)[faces]
    for rail in table['rails']:
        points, limit = far_points(rail)
        here = ((points >= (x, z)) & (points <= (x+5*(cols-1), z+800))).all(1)
        for p, h in zip(points[here], limit[here]):
            d = p-a
            v, w = (d[:, 0]*c[:, 1]-d[:, 1]*c[:, 0])/area, (b[:, 0]*d[:, 1]-b[:, 1]*d[:, 0])/area
            k = np.minimum(np.minimum(v, w), 1-v-w).argmax()
            worst = max(worst, tall[k] @ (1-v[k]-w[k], v[k], w[k])-h)
    return worst


def far_ids(cols):
    """The far mesh's nodes: the whole rim, and one inner node every 50 m."""
    return [i for i in range(161*cols) if i % cols in (0, cols-1) or i//cols in (0, 160)
            or (i % cols % 10 == 0 and i//cols % 10 == 0)]


def ga13_terminal(x, z, cols):
    """Retain two staggered rows of 5 m samples at the Sidney Marcus stop line.

    Add these when the distant road is seated, after the mainline refinement.
    Otherwise a 50 m triangle under the approach also pulls the intersection
    down by four metres. Keep the sharp heights and the existing rim.
    """
    if (x, z, cols) != (3000, -8100, 101):
        return set()
    rows = ((53, 59), (54, 60), (55, 60), (56, 61), (57, 62),
            (53, 60), (54, 61), (55, 61), (56, 62))
    return {j*cols+i for i, j in rows}


def filled(cols, x, z, table):
    """A leaf's inner nodes under a `fill` run. City covers a tunnel with that ground, so the far mesh keeps it too."""
    i, j = (a.ravel() for a in np.meshgrid(np.arange(1, cols-1), np.arange(1, 160)))
    kept = np.zeros(len(i), bool)
    for run in table['runs']:
        if run['mode'] == 'fill':
            kept |= covers(cKDTree(dense(run['points'])[0]), np.c_[x+5.*i, z+5.*j], run['reach'])[0]
    return set((j[kept]*cols+i[kept]).tolist())


def far_mesh(leaf, x, z, table=None):
    """A leaf's own far mesh where the shared one would cover an open track, or None.

    The shared mesh keeps one inner height every 50 m, so it can stand metres above a cutting. This
    adds the ground nodes around each covered stretch and on any hill put back over a tunnel, then lowers inner nodes by the little that is
    left. The rim is shared with the next leaf at every detail and never moves. Decimetres.
    """
    table = table or json.loads(TABLE.read_text())
    cols = leaf.shape[1]
    points, limit = (np.concatenate(a) for a in zip(*(far_points(r) for r in table['rails'])))
    points = (points-(x, z))/5
    here = ((points >= 0) & (points <= (cols-1, 160))).all(1)
    points, limit = points[here], limit[here]
    if not len(points):
        return None
    ids, flat = set(far_ids(cols)), leaf.ravel()
    start = len(ids)
    ids |= filled(cols, x, z, table)
    while True:
        order = np.array(sorted(ids))
        mesh = Delaunay(np.c_[order % cols, order//cols])
        face = mesh.find_simplex(points)
        turn = mesh.transform[face]
        part = np.einsum('nij,nj->ni', turn[:, :2], points-turn[:, 2])
        part = np.c_[part, 1-part.sum(1)]
        corner = mesh.simplices[face]
        over = (flat[order][corner]*part).sum(1)-limit
        high = over > 0
        cell = np.minimum(points[high], (cols-2, 159)).astype(int)
        more = {int((v+b)*cols+u+a) for u, v in cell for a in (0, 1) for b in (0, 1)}-ids
        if not more:
            break
        ids |= more
    if len(ids) == start and not high.any():
        return None
    heights = flat[order].astype(float)
    if high.any():
        rim = np.isin(order % cols, (0, cols-1)) | np.isin(order//cols, (0, 160))
        # Every sample stays in, so lowering one node cannot be undone by the rounding of another.
        weight = np.zeros((high.sum(), len(order)))
        np.add.at(weight, (np.arange(high.sum())[:, None], corner[high]), part[high])
        free = np.where(~rim & (weight > 0).any(0))[0]
        solved = linprog(np.ones(len(free)), A_ub=-weight[:, free], b_ub=-over[high], bounds=(0, None), method='highs')
        if not solved.success:
            raise ValueError(f'Far ground cannot clear the track in the leaf at {x}, {z}')
        heights[free] -= solved.x
    return order.astype('<u2'), mesh.simplices[:, ::-1].astype('<u2'), np.floor(heights+1e-6).astype('<i2')
