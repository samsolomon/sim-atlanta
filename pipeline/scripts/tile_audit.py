"""Replay the archive against the actual decoded release, including old row seams."""
import gzip
import json
from collections import defaultdict

import numpy as np

from tile_release import validate
from tile_surface import owner
from tile_world import coverage


def unpack(blob, box):
    data = gzip.decompress(blob)
    x, z, right, bottom = box
    w, h = right-x+1, bottom-z+1
    rows, cols = (h-1)//5+1, (w-1)//5+1
    n = rows * cols
    heights = np.frombuffer(data, "<i2", n).reshape(rows, cols)
    normals = np.frombuffer(data, "<i2", n*3, n*2).reshape(rows, cols, 3)
    colors = np.frombuffer(data, "u1", w*h*3, n*8).reshape(h, w, 3)
    return heights, normals, colors, json.loads(data[n*8+w*h*3:])


def audit(dest, release):
    validate(dest, release)
    nodes = json.loads((dest / release).read_bytes())["nodes"]
    edges, ends, owners = {}, defaultdict(list), set()
    hits, overhangs, pairs = set(), 0, 0
    boundaries = {}
    mixed = 0
    for key, box in coverage():
        if not key.startswith("0/"):
            continue
        x, z, right, bottom = box
        node = nodes[key]
        grid, normals, colors, meta = unpack((dest / node["sha256"]).read_bytes(), box)
        for side, edge in [((x, z, right, z), np.s_[0, :]), ((x, bottom, right, bottom), np.s_[-1, :]),
                           ((x, z, x, bottom), np.s_[:, 0]), ((right, z, right, bottom), np.s_[:, -1])]:
            trace = tuple(array[edge].tobytes() for array in (grid, normals, colors))
            axis = 0 if side[0] == side[2] else 1
            trace += (frozenset(tuple(p) for tri in meta["decks"] for p in tri
                                if p[axis] == side[axis]),)
            boundaries.setdefault(key, {})[side] = trace
            if side in edges:
                if edges.pop(side) != trace:
                    raise ValueError(f"Seam mismatch {side}")
                pairs += 1
            else:
                edges[side] = trace
        if x <= 750 < right and z <= 700 <= bottom:
            for row in range(max(z, 698), min(bottom, 702)+1):
                np.testing.assert_array_equal(colors[row-z, 750-x], [165, 180, 110])
        for kind, obj, (a, b, c, d) in meta["objects"]:
            if kind == "tree":
                px, pz, _, radius = obj[:4]
                if (a, b, c, d) != (px-radius, pz-radius, px+radius, pz+radius):
                    raise ValueError("Clipped crown")
            identity = tuple(obj[:2]) if kind == "tree" else obj[0]["id"]
            l, t, r, s = node["bounds"]
            if (identity in owners or key != owner((a+c)/2, (b+d)/2)
                    or not (l <= a <= c <= r and t <= b <= d <= s)):
                raise ValueError(f"Invalid owner {identity}")
            owners.add(identity)
            if kind == "tree" and (a < x or c > right or b < z or d > bottom):
                overhangs += 1
        for mode, identity, kind, cls, points in meta["axes"]:
            for px, pz, y, distance in (points[0], points[-1]):
                if px in (x, right) or pz in (z, bottom):
                    ends[mode, kind, cls, px, pz].append((key, y, identity))
            if kind == "ground" and mode == "road":
                for a, b in zip(points, points[1:]):
                    if min(a[1], b[1]) < 700 == max(a[1], b[1]):
                        hits.add((a if a[1] == 700 else b)[0])
    # Before reduction each branch is an exact union of its issued children.
    # Cancel interior edges bottom up and compare the remaining 800 m segments
    # to neighbouring L0 leaves on the opposite side of each parent.
    for key, (x, z, right, bottom) in coverage():
        if key.startswith("0/"):
            continue
        outer = boundaries[key] = {}
        for child in nodes[key]["children"]:
            for side, trace in boundaries[child].items():
                if side in outer:
                    if outer.pop(side) != trace:
                        raise ValueError(f"Internal mismatch in {key}")
                else:
                    outer[side] = trace
        for side, trace in outer.items():
            a, b, c, d = side
            if not (a == c and a in (x, right) or b == d and b in (z, bottom)):
                raise ValueError(f"Hole in {key}")
            if side in edges:
                continue
            neighbour = owner((a+c)/2 + (int(a == right)-int(a == x) if a == c else 0),
                              (b+d)/2 + (int(b == bottom)-int(b == z) if b == d else 0))
            if boundaries[neighbour][side] != trace:
                raise ValueError(f"Mixed mismatch {key} {neighbour}")
            mixed += 1
    for target in [-731.81, -610.25, -604.01, -593.76, -229.02, 122.07, 125.55, 717.55, 725.39]:
        if not any(abs(hit-target) < .03 for hit in hits):
            raise ValueError(f"Missing #1142 crossing {target}")
    joins, decks, separate = check_joins(ends)
    if pairs != 104 or not overhangs or not decks:
        raise ValueError((pairs, overhangs, decks))
    return dict(pairs=pairs, mixed=mixed, owners=len(owners), overhangs=overhangs, joins=joins, decks=decks, separate=separate)


def check_joins(ends):
    joins = decks = separate = 0
    for location, runs in ends.items():
        if len({key for key, _, _ in runs}) > 1:
            if len({y for _, y, _ in runs}) != 1:
                raise ValueError(f"Route height mismatch {location} {runs}")
            joins += 1
            decks += location[1] == "bridge"
            separate += len({identity for _, _, identity in runs}) > 1
    return joins, decks, separate
