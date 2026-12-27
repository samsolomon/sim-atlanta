"""Check the inferred AFC walls against both bogie poses on the fixed OSM axes."""
import json
from pathlib import Path

import numpy as np
from shapely.affinity import rotate, translate
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union


def path_for(channel):
    return LineString(channel['before'] + channel['axis'] + channel['after'])


def walls(channel):
    """Plan footprints of the rectangular wall and jamb meshes in afc.ts."""
    path = path_for(channel)
    axis = LineString(channel['axis'])
    start = path.project(axis.interpolate(0))

    def at(s):
        if s < 0:
            return 2 * np.array(path.coords[0]) - at(-s)
        if s > path.length:
            return 2 * np.array(path.coords[-1]) - at(2 * path.length - s)
        return np.array(path.interpolate(s).coords[0])

    def offset(s, u):
        v = at(start + s + 1) - at(start + s - 1)
        return at(start + s) + u * np.array([v[1], -v[0]]) / np.linalg.norm(v)

    def panel(s, t, thickness, sign):
        u = sign * (channel['width'] + thickness) / 2
        return LineString([offset(s, u), offset(t, u)]).buffer(thickness / 2, cap_style=2)

    for sign in (-1, 1):
        for j in range(8):
            yield panel(j * axis.length / 8, (j + 1) * axis.length / 8, channel['wall'], sign)
        for s, direction in ((0, 1), (axis.length, -1)):
            yield panel(s, s + direction * 1.2, channel['jamb'], sign)


def check():
    model = json.loads(Path(__file__).with_name('afc.json').read_text())
    # East's base starts above the clearance. The other towers extend to grade.
    solid = unary_union([p for c in model['channels'] for p in walls(c)]
                        + [Polygon(t['ring']) for t in model['towers'][1:]])
    for c in model['channels']:
        axis = LineString(c['axis'])
        if c['width'] > 10:
            # Three 3.55 m lanes and both 1.8 m kit shoulders.
            margin = axis.distance(solid) - (3 * 3.55 / 2 + 1.8)
            print(c['id'], 'road envelope', round(margin, 3))
        else:
            path = path_for(c)
            start = path.project(axis.interpolate(0))
            # CQ400 plus gangway and door allowance. Offsets in vignette/cq400.ts.
            car = box(-1.64, -11.95, 1.64, 11.95)
            samples = []
            for back, front in ((7.75, 7), (7, 7.75)):
                for s in np.arange(-12, axis.length + 12, .1):
                    a = np.array(path.interpolate(start + s - back).coords[0])
                    b = np.array(path.interpolate(start + s + front).coords[0])
                    dx, dz = b - a
                    x, z = a + (b - a) * back / (front + back)
                    pose = translate(rotate(car, -np.arctan2(dx, dz), use_radians=True), x, z)
                    samples.append((pose.distance(solid), s))
            margin, where = min(samples)
            print(c['id'], 'minimum', round(margin, 3), 'at', round(where, 1),
                  'north', round(min(v for v, s in samples if s < 13), 3),
                  'south', round(min(v for v, s in samples if s > axis.length - 13), 3))
        if margin < .5:
            raise ValueError('Wall inside the 0.5 m margin on ' + c['id'])


if __name__ == '__main__':
    check()
