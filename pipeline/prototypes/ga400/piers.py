"""Write piers.json: the baked ground under every column in the packed road, for test_ga400_mainline.py.

    python piers.py WORLD    # after mainline_pack.py, with the strip world the road was built on
"""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
FACE = 1.7      # a column's face is 1.2 or 1.6 m wide


def columns(wall):
    """{(x, z): triangles} of every column: four narrow upright faces. No other concrete is that narrow and tall,
    but for the thinner posts of the open beams (arms.py)."""
    n = np.cross(wall[:, 1]-wall[:, 0], wall[:, 2]-wall[:, 0])
    low, high = wall.min(1), wall.max(1)
    upright = (np.abs(n[:, 1]) < 1e-3*np.linalg.norm(n, axis=1)) & (np.hypot(*(high-low)[:, [0, 2]].T) < FACE)
    found = {}
    for k in np.flatnonzero(upright & ((high-low)[:, 1] > 3)):
        x, _, z = (low[k]+high[k])/2
        found.setdefault(next((q for q in found if np.hypot(q[0]-x, q[1]-z) < 2.5), (x, z)), []).append(k)
    # Then every face around each, with the offcuts of one that stands across a square edge.
    out = {}
    for ks in found.values():
        a, b = low[ks].min(0)-.05, high[ks].max(0)+.05
        x, _, z = (a+b)/2
        if max((b-a)[[0, 2]]) < 1:
            continue
        mine = upright & (low >= a).all(1) & (high <= b).all(1)
        faces, way = wall[mine], n[mine]/np.linalg.norm(n[mine], axis=1)[:, None]
        # A column's faces look different ways. A short piece of wall has one side.
        if len(faces) > 2 and (way@way.T).min() < .5:
            out[float(x), float(z)] = faces
    return out


def level(world, x, z):
    """Highest and lowest baked ground under a column's foot, NAVD88."""
    from section import Ground
    ground = Ground(world)
    under = [ground(x+i, z+j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
    return [round(float(f(under)), 2) for f in (min, max)]


def main(world):
    sys.path.append(str(HERE.parents[1]/'scripts'))
    from test_ga400_mainline import Mainline
    Mainline.setUpClass()
    rows = [[round(x, 1), round(z, 1), *level(world, x, z)] for x, z in sorted(columns(Mainline.wall))]
    (HERE/'piers.json').write_text(json.dumps({
        'about': 'Baked ground under each column, metres from Five Points and NAVD88: x, z, lowest, highest. From piers.py. Tier: inferred.',
        'ground': rows}).replace('], [', '],\n[')+'\n')


if __name__ == '__main__':
    main(sys.argv[1])
