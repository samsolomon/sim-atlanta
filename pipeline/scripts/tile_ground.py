"""Seat the strip ground under GA 400 and the open Red and Gold tracks.

tile_ground.json is written by pipeline/prototypes/ga400/ground.py from the levels the road and
track owners signed (docs/plans/ga400-centreline.md). Every node outside its runs is untouched.
"""
import json
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

TABLE = Path(__file__).with_name('tile_ground.json')
UNDER = 2           # decimetres under a bed or tread, so grid rounding never shows through
CLEAR = 1           # decimetres of daylight kept between any ground and the tread, after rounding
STEP = .36          # half the diagonal between the samples in a cell, so no sliver of a lane is missed
DIAGONAL = 7.08     # metres across a grid cell
RAISE = 65          # decimetres. The two rail embankments need 6.1 m. More means a run crosses a gap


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
    show through a deck. Within `clear` metres of any run, the bank beside it comes down only as
    far as it takes to keep every cell off the tread or bed, so a cutting keeps its slope.
    Ends are square, so a run never reaches into the span or bank beyond it.
    """
    table = table or json.loads(TABLE.read_text())
    seat, cap = (np.full(world.shape, np.inf) for _ in range(2))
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
        np.minimum.at(cap if run['mode'] == 'cap' else seat, where, target)
        lanes.append((tree, level, run['clear']+STEP, lo, hi))
    fixed = np.where(np.isfinite(seat), seat, world)
    if (fixed-world).max() > RAISE:
        j, i = np.unravel_index(np.argmax(fixed-world), world.shape)
        raise ValueError(f'Ground raised {(fixed-world).max()/10:.1f} m at {left+5*i}, {top+5*j}')
    fixed = np.minimum(fixed, cap)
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
        top[near[inside]] = np.minimum(top[near[inside]], target)
        (deck if run['mode'] == 'cap' else seat)[near[inside]] = True
        still[near[tree.query(nodes[near])[0] <= reach]] = False
    return tuple(a.reshape(np.shape(x)) for a in (top, seat & ~deck, still))


def claim(tree, level, points, reach, past=1e-6):
    """Which points a square-ended run covers, allowing `past` metres beyond its ends, and the level it gives each of them."""
    axis = tree.data
    distance, near = tree.query(points)
    inside = distance <= reach
    for end, inner in ((0, 1), (len(axis)-1, len(axis)-2)):
        out = axis[end]-axis[inner]
        beyond = ((points-axis[end])*out).sum(1) > past*np.hypot(*out)
        inside &= ~((near == end) & beyond)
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
    crossed = tree.query(np.c_[left+5*i+2.5, top+5*j+2.5])[0] <= reach+DIAGONAL/2
    for j, i in zip(j[crossed].tolist(), i[crossed].tolist()):
        corners = [(j, i), (j, i+1), (j+1, i), (j+1, i+1)]
        inside, level = claim(tree, tread, np.c_[left+5*(i+u), top+5*(j+v)], reach, STEP)
        if not inside.any():
            continue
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
