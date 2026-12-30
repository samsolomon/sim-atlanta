"""Rasterise the signed Buckhead freight treads into existing ground sheets."""
import json
import math
from collections import defaultdict
from pathlib import Path
from PIL import Image, ImageDraw

ROUTE = Path(__file__).resolve().parents[2] / 'web/src/city/tiles/buckhead-ns-route.json'
PATCH = 128
SCALE = 12
GAUGE = 1.435
TIE_LENGTH = 2.5
TIE_PITCH = 2.4
BALLAST_WIDTH = 3.6
RAIL_WIDTH = .085


def freight_paint(size, left, top):
    """Paint ground reaches. The raised bridge slabs use their own surfaces."""
    width, height = size
    patches = defaultdict(list)
    routes = json.loads(ROUTE.read_text())

    def stroke(points, width_m, color, layer):
        xs, zs = zip(*points)
        pad = width_m / 2 + 1
        for x in range(max(0, math.floor((min(xs) - pad) / PATCH)),
                       min(math.ceil(width / PATCH), math.floor((max(xs) + pad) / PATCH) + 1)):
            for z in range(max(0, math.floor((min(zs) - pad) / PATCH)),
                           min(math.ceil(height / PATCH), math.floor((max(zs) + pad) / PATCH) + 1)):
                patches[x, z].append((layer, points, max(1, round(width_m * SCALE)), color))

    for route in routes:
        s = 0
        next_tie = .36
        for a, b in zip(route['points'], route['points'][1:]):
            x, z, _ = a
            u, v, _ = b
            length = math.hypot(u - x, v - z)
            dx, dz = (u - x) / length, (v - z) / length
            bridge = any(end <= (z + v) / 2 <= start for _, start, end in route['bridges'])

            def point(along, across):
                return (x - left + dx * along - dz * across,
                        z - top + dz * along + dx * across)

            if not bridge:
                stroke((point(0, 0), point(length, 0)), BALLAST_WIDTH, '#807a70', 0)
                for side in [-1, 1]:
                    rail = side * GAUGE / 2
                    stroke((point(0, rail), point(length, rail)), RAIL_WIDTH, '#b0ae9f', 2)
            while next_tie < s + length:
                if not bridge:
                    along = next_tie - s
                    stroke((point(along, -TIE_LENGTH / 2), point(along, TIE_LENGTH / 2)), .22, '#665c50', 1)
                next_tie += .72 if next_tie < 8 else TIE_PITCH
            s += length

    result = Image.new('RGBA', size)
    for (i, j), strokes in patches.items():
        u, v = i * PATCH, j * PATCH
        tile = Image.new('RGBA', ((PATCH + 2) * SCALE,) * 2)
        draw = ImageDraw.Draw(tile)
        for _, points, line_width, color in sorted(strokes, key=lambda s: s[0]):
            # One pixel of padding plus half a pixel to centre integer world coordinates.
            draw.line([((x - u + 1.5) * SCALE, (z - v + 1.5) * SCALE) for x, z in points],
                      fill=color, width=line_width)
        tile = tile.resize((PATCH + 2,) * 2, Image.Resampling.LANCZOS).crop((1, 1, PATCH + 1, PATCH + 1))
        result.paste(tile, (u, v))
    return result
