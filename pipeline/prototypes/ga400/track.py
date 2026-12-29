"""Regenerate the strip-only track fixture. Run from the repository root.

Plan coordinates from OpenStreetMap contributors (ODbL, 24 December 2026).
See docs/plans/ga400-centreline.md for grade evidence and inferred ties.
"""
import csv
import json
import math
from bisect import bisect_right
from pathlib import Path

HERE = Path(__file__).parent
axes = json.loads((HERE / 'axes.json').read_text())
profiles = json.loads((HERE.parent / 'canterbury/profile.json').read_text())
with (HERE / 'median.csv').open() as stream:
    median = [row for row in csv.DictReader(stream) if row['design_bed']]

# West then east, in running order from Lindbergh. A minus reverses a way.
common=[[-429222954,-429222957,-429222958,-319512628,-319512608],[429222953,429222956,429222955,319512627,198548375]]
gold=[[-9254401,-197137410,-197137407,-83179426,-83179427,-83179428],[9254055,38985804,38985802,38985797,38985801,38985917]]
red=[[-197132766,-197132765,-1425728105,-197122549,-197122553,-905910147,-905910148,-905910149,-905910150,-197122539,-905910137,-905910138],[9250447,9250480,1425728106,197122534,197122546,905910146,905910145,905910144,905910143,39005967,905910140,905910139]]

def chain(ids):
    points = []
    for k in ids:
        part = axes[str(abs(k))]['pts'][::1 if k > 0 else -1]
        if points and points.pop() != part[0]:
            raise ValueError(f'Disconnected way {k}')
        points.extend(part)
    if any(a[1] <= b[1] for a, b in zip(points, points[1:])):
        raise ValueError('Non-monotone alignment')
    return points


def interpolate(rows, s):
    i = max(1, min(len(rows)-1, bisect_right(rows, (s, math.inf))))
    (a, x), (b, y) = rows[i-1:i+1]
    return x + (y-x)*(s-a)/(b-a)


def controls():
    table = Path('docs/plans/ga400-centreline.md').read_text().split('## Through rail ties')[1]
    for line in table.splitlines():
        if line.startswith('| −'):
            z, _, _, h = line.split('|')[1:5]
            yield float(z.strip()[1:]), float(h)


def lenox_approach(points):
    """Round the southwest mouth's OSM chords on both tracks.

    Use half each adjacent chord at most, so consecutive quadratic
    arcs share a tangent. Stop before the straight platform approaches.
    """
    result = []
    for i, point in enumerate(points):
        if not -10055 < point[1] < -9980:
            result.append(point)
            continue
        a, b = points[i-1], points[i+1]
        reach = min(14, math.dist(a, point)/2, math.dist(b, point)/2)
        steps = math.ceil(2*reach/3)
        for j in range(steps+1):
            t = j/steps
            u = (1-t)**2 * reach/math.dist(a, point)
            v = t**2 * reach/math.dist(b, point)
            p = [x + u*(l-x) + v*(r-x) for l, x, r in zip(a, point, b)]
            if math.dist(result[-1], p) > .001:
                result.append(p)
    return result


def build(route, side):
    points = chain(common[side] + (red if route == 'red' else gold)[side])
    axis = [(-z, x) for x, z in points]
    toe = -chain(common[side])[-1][1]
    edge = 11300
    if route == 'gold':
        i = next(i for i, (x, _) in enumerate(points) if x >= 3500)
        edge = interpolate([(x, -z) for x, z in points[i-1:i+1]], 3500)

    # The west toe lies 22.37 m into its own survey. Both legs must use
    # exactly the same bed and node there. Keep each plan bend in the fit.
    levels = [(s, h) for s, h in controls() if s < 8658]
    levels.append((toe, 276.57 if side else 276.735))
    rows = next(t['rows'] for t in profiles if t['route'] == route and
                t['track'].endswith('east' if side else 'west'))
    levels.extend((-z, h+323.8) for s, _, h, z in rows if -z > toe+1 and s % 10 == 0 and (route != "red" or s <= 690))
    if route == 'red':
        # The normal is (-tz, tx). Intersect by northing on the original
        # plan axis, retaining the two surveyed outlines at the berth.
        for row in median:
            offset = float(row['e_off' if side else 'w_off'])
            levels.append((-float(row['z']) - offset*float(row['tx']), float(row['design_bed'])))
    else:
        west = [(-z, x) for x, z in chain(common[0] + gold[0])]
        # Transfer the west portal observations to the east track on
        # normals to the Lenox island (58.4 degrees clockwise from north).
        normal = [(.8518*x + .524*s, s) for s, x in axis if s > 9900]
        for s, h in controls():
            if s <= 9300:
                continue
            if side and s >= 10026:
                s = interpolate(normal, .8518*interpolate(west, s) + .524*s)
            levels.append((s, h))
    # Retain the signed heights at their original control northings.
    # Interpolate between them by distance along the rounded track.
    plan = [(-z, x) for x, z in lenox_approach(points)] if route == 'gold' else axis
    stations = {s for s, _ in levels} | {s for s, _ in plan} | {edge}
    # Use physical distance for grade through plan bends. Blend out of
    # Canterbury after the crossing, before the shared median begins.
    chainage = [(plan[0][0], 0)]
    for a, b in zip(plan, plan[1:]):
        chainage.append((b[0], chainage[-1][1] + math.dist(a, b)))
    grade = [(interpolate(chainage, s), h) for s, h in levels]
    return [[round(interpolate(plan, s), 5), -round(s, 5),
             round(interpolate(grade, interpolate(chainage, s)), 5)]
            for s in sorted(stations) if 7761 <= s <= edge]


if __name__ == '__main__':
    tracks = {route.upper(): [build(route, i) for i in range(2)] for route in ('red', 'gold')}
    target = Path('web/src/city/tiles/buckhead-track.json')
    target.write_text(json.dumps(tracks, separators=(',', ':')) + '\n')
