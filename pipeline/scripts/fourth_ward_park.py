"""Extract Historic Fourth Ward Park's mapped retaining walls and basin from the archived east rows.

Plan positions are OSM (reported). Wall heights are not mapped: each wall node carries the USGS 1 m
DEM two metres either side of it (low and high, scene y), which the 5 m board ground smooths away.
The amphitheatre is placed from aerial and street imagery (docs/landmarks/old-fourth-ward.md), so its
numbers are estimates. Needs the two 1 m tiles in data/raw/terrain (pnpm data).
Usage: .venv/bin/python pipeline/scripts/fourth_ward_park.py
"""
import gzip
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer

from vignette import LAT0, LON0, R, ROOT, project

PACK = Path(ROOT) / "pipeline/prototypes"
BASIN = 182470309
DRAIN = 496236655  # the intermittent waterway ending in the spiral at the head of the stone cascade
FOUNTAIN = 4879462952  # the amenity=fountain node in the south bowl
SPIRAL_AT = (2468.0, -1548.4)  # the spiral's centre: the drain's coiled end, matched on the aerial
FOOT = (2461.5, -1559.0)  # where the fall meets the bowl: the foot of the DEM drop, 12 m downhill
SCENE_ZERO = 323.8  # NAVD88 m at scene y 0 (ground.json vertical.sceneZeroNavd88M)
STEP = 2.5
SIDE = 2.0
WALLS = [182527158, 182527159, 182527946, 182527947, 182527948, 182527949, 182527950, 182530001, 496236679, 496236680]


def dem_reader():
    to_utm = Transformer.from_crs(4326, 26916, always_xy=True)
    tiles = [rasterio.open(Path(ROOT) / f"data/raw/terrain/USGS_1M_16_x74y37{k}_GA_Statewide_2018_B18_DRRA.tif") for k in (4, 5)]

    def at(x, z):
        lon = LON0 + math.degrees(x / (R * math.cos(math.radians(LAT0))))
        lat = LAT0 + math.degrees(-z / R)
        e, n = to_utm.transform(lon, lat)
        for t in tiles:
            b = t.bounds
            if b.left <= e <= b.right and b.bottom <= n <= b.top:
                v = float(next(t.sample([(e, n)]))[0])
                return None if v < -1000 else v - SCENE_ZERO
        return None
    return at


def resample(pts):
    out = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / STEP))
        out += [[a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n] for k in range(n)]
    return out + [pts[-1]]


def measured(pts, at):
    """Nodes [x, z, low, high] every 2.5 m: the DEM SIDE m to each side of the line, lower and higher."""
    line = resample(pts)
    rows = []
    for i, p in enumerate(line):
        a, c = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
        ln = math.hypot(c[0] - a[0], c[1] - a[1]) or 1
        nx, nz = -(c[1] - a[1]) / ln, (c[0] - a[0]) / ln
        u, d = at(p[0] + nx * SIDE, p[1] + nz * SIDE), at(p[0] - nx * SIDE, p[1] - nz * SIDE)
        rows.append([p[0], p[1], u, d])
    # Fill gaps, then a median of three along the wall: a lone lidar pixel (a railing, a tree) is not a wall.
    def med(col):
        v = [r[col] for r in rows]
        known = [x for x in v if x is not None] or [0]
        v = [known[0] if x is None else x for x in v]
        return [float(np.median(v[max(0, i - 1):i + 2])) for i in range(len(v))]
    up, dn = med(2), med(3)
    # The wall's low side is the one that is lower in total: +1 means the left normal side.
    side = 1 if sum(u - d for u, d in zip(up, dn)) < 0 else -1
    out = [[round(r[0], 1), round(r[1], 1), round(min(u, d), 1), round(max(u, d), 1)] for r, u, d in zip(rows, up, dn)]
    return side, out


def in_poly(x, z, ring):
    c = False
    for i in range(len(ring)):
        a, b = ring[i], ring[i - 1]
        if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]:
            c = not c
    return c


def bake():
    # S7 archives every way the park uses; S6 repeats the north end, so one archive is enough.
    elements = json.loads(gzip.decompress((PACK / "square-board/source-east/east-s7.json.gz").read_bytes()))["elements"]
    nodes = {e["id"]: [round(c, 1) for c in project(e["lon"], e["lat"])] for e in elements if e["type"] == "node"}
    ways = {e["id"]: e for e in elements if e["type"] == "way"}
    pts = lambda i: [nodes[n] for n in ways[i]["nodes"]]
    at = dem_reader()
    ring = pts(BASIN)[:-1]
    inside = [v for x in np.arange(min(p[0] for p in ring), max(p[0] for p in ring), 3) for z in np.arange(min(p[1] for p in ring), max(p[1] for p in ring), 3)
              if in_poly(x, z, ring) and (v := at(x, z)) is not None]
    walls = []
    for i in WALLS:
        side, line = measured(pts(i), at)
        walls.append(dict(osm=f"osm:way:{i}", low=side, pts=line))
    cascade = dict(osm=f"osm:way:{DRAIN}", drain=pts(DRAIN),
                   head=[*SPIRAL_AT, round(at(*SPIRAL_AT), 1)], foot=[*FOOT, round(at(*FOOT), 1)])
    out = dict(cascade=cascade, fountain=nodes[FOUNTAIN], basin=dict(osm=f"osm:way:{BASIN}", ring=ring, waterY=round(float(np.median(inside)), 1)), walls=walls)
    (PACK / "fourth-ward-park").mkdir(exist_ok=True)
    (PACK / "fourth-ward-park/features.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
    return out


if __name__ == "__main__":
    print(len(bake()["walls"]), "walls")
