"""Night lamp pools for the strip's ground sheets, stored in the PNG alpha (Refs #1309).

The ground is opaque and the game reads alpha as light: alpha = 1 - light / 2, where light is
Midtown's light-map value (vignette/world.ts bakeSteps) scaled by its warm lamp colour in the
shared ground shader (terrain/model.ts groundMaterial). Alpha 255 means no lamp. Estimated and
illustrative, as Midtown's pools are.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SPOTS = HERE.parent.parent / 'web/src/city/tiles/street-spots.json'
# About a third narrower than Midtown's 17 m at a lamp 7 m up (round 2 of the stills).
RADIUS = 11.5
PEAK = .85
SIZES = (192, 512, 800, 1152)


def lamp_points(world, keys):
    """Every post that carries a lamp: the runtime street lamps and the baked side-street ones."""
    points = [(x, z) for x, z, _ in json.loads(SPOTS.read_text())['lamps']]
    for key in keys:
        cell = json.loads((world / (key.replace('/', '-') + '.json')).read_text())
        points += [(u, v) for u, _, v, _ in cell['lamps']]
    return sorted(points)


def profile(d):
    """Midtown's gradient stops: the peak, 55% of it at 0.35 r, nothing at r."""
    t = d / RADIUS
    inner = PEAK * (1 - t / .35) + PEAK * .55 * (t / .35)
    outer = PEAK * .55 * (1 - (t - .35) / .65)
    return np.where(t < .35, inner, np.clip(outer, 0, None))


def light(box, size, points):
    """The light value per texel of a square sheet over box, as the game's 8-bit alpha needs it.

    Sampled twice per texel each way and averaged after the gamma curve, so a pool on a coarse
    sheet keeps its brightness. Texel i maps to the paint as textures() resizes it: the 1 m
    source is width + 1 samples wide, so seams meet.
    """
    x0, z0, x1, z1 = box
    n = size * 2
    u = x0 + (np.arange(n) + .5) * (x1 - x0 + 1) / n - .5
    v = z0 + (np.arange(n) + .5) * (z1 - z0 + 1) / n - .5
    # Edge texels are lit on the boundary itself, so neighbours hold the same bytes.
    u[:2], u[-2:], v[:2], v[-2:] = x0, x1, z0, z1
    total = np.zeros((n, n), 'f4')
    for x, z in points:
        if not (x0 - RADIUS < x < x1 + RADIUS and z0 - RADIUS < z < z1 + RADIUS):
            continue
        i0, i1 = np.searchsorted(u, (x - RADIUS, x + RADIUS))
        j0, j1 = np.searchsorted(v, (z - RADIUS, z + RADIUS))
        total[j0:j1, i0:i1] += profile(np.hypot(u[i0:i1][None, :] - x, v[j0:j1][:, None] - z)).astype('f4')
    linear = np.clip(total, 0, 1) ** 2.2
    linear = linear.reshape(size, 2, size, 2).mean((1, 3))
    return linear ** (1 / 2.2)


def alpha(box, size, points):
    return np.rint(255 * (1 - light(box, size, points) / 2)).astype('u1')


def apply(world):
    """Give every ground sheet of a baked world its pools. Deterministic."""
    world = Path(world)
    keys = json.loads((world / 'world.json').read_text())['keys']
    points = lamp_points(world, keys)
    for key in keys:
        name = key.replace('/', '-')
        box = json.loads((world / (name + '.json')).read_text())['coverage']
        # Squares I-85 crosses have a second 512 sheet, which High's third and fourth squares wear.
        outer = world / f'{name}-i85-512.png'
        sheets = [(size, world / f'{name}-{size}.png') for size in SIZES]
        corner = world / f'{name}-corner.png'
        for size, path in sheets + [(n, p) for n, p in ((512, outer), (256, corner)) if p.exists()]:
            image = Image.open(path).convert('RGB')
            image.putalpha(Image.fromarray(alpha(box, size, points)))
            image.save(path)
    return len(points)


if __name__ == '__main__':
    print(apply(sys.argv[1]), 'lamps')
