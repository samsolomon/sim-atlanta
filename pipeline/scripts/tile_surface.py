"""World-space input for the experimental tile baker. All distances in City metres."""
from collections import defaultdict
import hashlib
import json
from math import floor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

from tile_world import BOARD, SOURCE, STEP, terrain

SCENE = SOURCE.parents[1] / "web/public/data/scene"
LAND = dict(grass="#b7c298", park="#adbe90", meadow="#a5b46e", wood="#94aa82",
            garden="#94ad78", pitch="#78a467", parking="#76787c", water="#739a9c")
WIDTH = dict(motorway=14, trunk=14, primary=13, secondary=11, tertiary=9,
             residential=7, service=4, pedestrian=4, footway=2, steps=2, path=2)
LEFT, TOP, RIGHT, BOTTOM = BOARD


def snapshot():
    """Only the named archives are inputs, regardless of what else is staged."""
    files = ["downtown/vignette.json", "downtown/trees.json", "king-memorial/context.json",
             "sweet-auburn/context.json"]
    files.extend(f"square-board/{p.parent.name}/context.json"
                 for p in sorted((SOURCE / "square-board").glob("*/ground.json")))
    return {name: hashlib.sha256((SCENE / name).read_bytes()).hexdigest() for name in files}


def owner(x, z):
    # Half-open unless on the south/east rim.
    i = floor((min(RIGHT - .001, max(LEFT, x)) + 30600) / 800)
    j = floor((min(BOTTOM - .001, max(TOP, z)) + 32100) / 800)
    return f"0/{i}/{j}"


def sources():
    pinned = json.loads(Path(__file__).with_name("tile_inputs.json").read_text())
    if snapshot() != pinned:
        raise ValueError("Tile snapshot differs from pinned City data")
    land, roads, rail = [], [], []
    objects = defaultdict(list)
    seen = set()
    buildings = defaultdict(list)
    for name in sorted(pinned):
        data = json.loads((SCENE / name).read_bytes())
        land.extend(data.get("ground", []))
        transport = data.get("terrainTransport", {})
        ordinary = data.get("roads", [])
        if name == "downtown/vignette.json":
            # Only the measured intervals know which part of a mixed way is
            # elevated. Never lay the full flagged way over those intervals.
            ordinary = [r for r in ordinary if not r["bridge"] and not r["tunnel"]]
        roads.extend(ordinary)
        roads.extend(transport.get("roads", []))
        rail.extend(transport.get("rail", data.get("rail", [])))
        for tree in data.get("trees", []):
            x, z, _, radius = tree[:4]
            if not (LEFT <= x <= RIGHT and TOP <= z <= BOTTOM):
                continue
            if (x, z) not in seen:
                seen.add((x, z))
                objects[owner(x, z)].append(["tree", tree, [x-radius, z-radius, x+radius, z+radius]])
        for building in data.get("buildings", []):
            x, z = zip(*building["rings"][0])
            bounds = min(x), min(z), max(x), max(z)
            if max(x) < LEFT or min(x) > RIGHT or max(z) < TOP or min(z) > BOTTOM:
                continue
            identity = building.get("id"), bounds
            if identity not in seen:
                seen.add(identity)
                buildings[building["id"]].append((building, bounds))
    # Retain every distinct footprint fragment, including disjoint relation parts.
    # Package them under the same identity and owner even across old row cuts.
    for parts in buildings.values():
        left, top, right, bottom = [f(values) for f, values in zip(
            (min, min, max, max), zip(*(box for _, box in parts)))]
        key = owner((left+right)/2, (top+bottom)/2)
        objects[key].append(["building", [b for b, _ in parts], [left, top, right, bottom]])
    return land, roads, rail, objects


def pixels(pts):
    return [(round(x-LEFT), round(z-TOP)) for x, z in pts]


def paint(land, roads):
    """Illustrative 1 m palette proof. Road casings precede all treads and stripes."""
    image = Image.new("RGB", (RIGHT-LEFT+1, BOTTOM-TOP+1), "#b5bd97")
    draw = ImageDraw.Draw(image)
    for kind, color in LAND.items():
        for area in land:
            if area["kind"] == kind:
                rings = area["rings"]
                if len(rings) == 1:
                    draw.polygon(pixels(rings[0]), color)
                else:
                    with Image.new("1", image.size) as mask:
                        brush = ImageDraw.Draw(mask)
                        for n, ring in enumerate(rings):
                            brush.polygon(pixels(ring), int(n == 0))
                        image.paste(color, mask=mask)
    ways = [(pixels(r["pts"]), WIDTH.get(r["cls"], 4)) for r in roads
            if not r.get("tunnel") and not r.get("bridge") and r.get("kind", "ground") == "ground"]
    for pad, color in [(4, "#d6cdbd"), (0, "#76787c"), (None, "#d8bd79")]:
        for pts, width in ways:
            if pad is None and width < 7:
                continue
            draw.line(pts, color, width=1 if pad is None else width+pad, joint="curve")
    return image


def surface(image, dem=None):
    """Smooth asphalt roads and parking together. Cut a shallow bed before computing normals."""
    raw = (terrain() if dem is None else dem).astype(float) * .1
    colors = np.asarray(image)[::STEP, ::STEP]
    paved = (colors == (118, 120, 124)).all(axis=2) | (colors == (216, 189, 121)).all(axis=2)
    graded = np.where(paved, gaussian_filter(raw, .7) - .1, raw)
    grid = np.rint(graded * 10).astype("<i2")
    dz, dx = np.gradient(grid.astype(float) * .1, STEP)
    normals = np.stack([-dx, np.ones_like(dx), -dz], axis=-1)
    normals /= np.linalg.norm(normals, axis=-1, keepdims=True)
    return grid, np.rint(normals * 32767).astype("<i2")


def height(grid, x, z):
    """Drape on the two triangles of a grid cell, split along its NW–SE diagonal."""
    u = (min(RIGHT, max(LEFT, x))-LEFT) / STEP
    v = (min(BOTTOM, max(TOP, z))-TOP) / STEP
    i, j = min(int(u), grid.shape[1]-2), min(int(v), grid.shape[0]-2)
    a, b = u-i, v-j
    h = grid[j, i]*(1-max(a, b)) + grid[j+1, i+1]*min(a, b)
    h += grid[j, i+1]*max(a-b, 0) + grid[j+1, i]*max(b-a, 0)
    return round(float(h)*.1, 4)


def routes(grid, roads, rail):
    """Intersect directed axes with cell lines and diagonals before assigning intervals.

    Each crossing is sampled once. A bridge uses its supplied profile where
    available and an inferred chord otherwise. Route distances stay in world metres.
    """
    from math import hypot
    packets = defaultdict(list)
    for mode, ways in (("road", roads), ("rail", rail)):
        for way in ways:
            points = way["pts"]
            if len(points) < 2:
                continue
            key = way.get("id") or hashlib.sha256(json.dumps(way, sort_keys=True).encode()).hexdigest()
            kind = way.get("kind") or ("bridge" if way.get("bridge") else
                                       "tunnel" if way.get("tunnel") else "ground")
            profile = way.get("deckNavd88M")
            length = sum(hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(points, points[1:]))
            if not length:
                continue
            first, last = height(grid, *points[0]), height(grid, *points[-1])
            distance = 0
            previous = None
            active = None
            for index, ((x, z), (u, v)) in enumerate(zip(points, points[1:])):
                span = hypot(u-x, v-z)
                if not span:
                    continue
                cuts = {0., 1.}
                for a, b in ((x, u), (z, v), (x-z, u-v)):
                    for n in range(floor(min(a, b)/STEP)+1, floor(max(a, b)/STEP)+1):
                        cuts.add(round((n*STEP-a)/(b-a), 12))
                for t in sorted(cuts):
                    px, pz = round(x+(u-x)*t, 6), round(z+(v-z)*t, 6)
                    s = distance + span*t
                    if profile:
                        y = profile[index]*(1-t) + profile[index+1]*t
                    elif kind == "bridge":
                        y = first + (last-first)*s/length
                    else:
                        y = height(grid, px, pz)
                    point = [px, pz, round(y, 4), round(s, 5)]
                    if previous and point != previous:
                        mx, mz = (previous[0]+px)/2, (previous[1]+pz)/2
                        if LEFT <= mx <= RIGHT and TOP <= mz <= BOTTOM:
                            leaf = owner(mx, mz)
                            if active != leaf:
                                run = [mode, key, kind, way["cls"], [previous]]
                                packets[leaf].append(run)
                                active = leaf
                            run[-1].append(point)
                        else:
                            active = None
                    previous = point
                distance += span
    return packets


def clip_triangle(triangle, box):
    """Clip final world triangles. Canonical interpolation also handles reversed edges."""
    ring = triangle
    for axis, limit, sign in ((0, box[0], 1), (0, box[2], -1),
                              (1, box[1], 1), (1, box[3], -1)):
        clipped = []
        for a, b in zip(ring, ring[1:] + ring[:1]):
            if sign*(a[axis]-limit) >= 0:
                clipped.append(a)
            if min(a[axis], b[axis]) < limit < max(a[axis], b[axis]):
                p, q = sorted((a, b))
                t = (limit-p[axis])/(q[axis]-p[axis])
                at = [round(u+(v-u)*t, 6) for u, v in zip(p, q)]
                at[axis] = limit
                clipped.append(at)
        ring = clipped
    for i in range(2, len(ring)):
        yield [ring[0], ring[i-1], ring[i]]


def deck_packets(axes):
    """Build deck triangles across leaf cuts, then partition the finished treads."""
    from math import hypot
    from tile_world import coverage
    mask = {key: box for key, box in coverage() if key.startswith("0/")}
    result = defaultdict(list)
    # Joins from different source rows have distinct IDs. Match by 3D endpoint
    # and cross-section instead. Average parallel tangents modulo direction.
    directions = defaultdict(list)
    for runs in axes.values():
        for mode, _, kind, cls, points in runs:
            if kind != "bridge":
                continue
            for a, b in zip(points, points[1:]):
                dx, dz = b[0]-a[0], b[1]-a[1]
                length = hypot(dx, dz)
                if length:
                    for p in (a, b):
                        directions[mode, cls, *p[:3]].append((dx/length, dz/length))

    for runs in axes.values():
        for mode, identity, kind, cls, points in runs:
            if kind != "bridge":
                continue
            half = WIDTH.get(cls, 4)/2 if mode == "road" else 2
            for a, b in zip(points, points[1:]):
                dx, dz = b[0]-a[0], b[1]-a[1]
                length = hypot(dx, dz)
                if not length:
                    continue

                def section(p, sign):
                    tx = tz = 0.
                    for u, v in directions[mode, cls, *p[:3]]:
                        dot = (dx*u+dz*v)/length
                        if abs(dot) > .9:
                            tx += u if dot > 0 else -u
                            tz += v if dot > 0 else -v
                    scale = sign*half/hypot(tx, tz)
                    return [round(p[0]-tz*scale, 6), round(p[1]+tx*scale, 6), p[2]]

                p, q, r, s = section(a, 1), section(a, -1), section(b, 1), section(b, -1)
                left, top = min(p[0], q[0], r[0], s[0]), min(p[1], q[1], r[1], s[1])
                right, bottom = max(p[0], q[0], r[0], s[0]), max(p[1], q[1], r[1], s[1])
                for key in sorted({owner(x, z) for x in (left, right) for z in (top, bottom)}):
                    for triangle in ([p, r, q], [q, r, s]):
                        result[key].extend(clip_triangle(triangle, mask[key]))
    return result
