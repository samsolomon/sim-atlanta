"""Export fixed High through paths from the road owner's lane table and East S1 deck."""
import argparse
import json
from math import dist
from pathlib import Path

from shapely import LineString, Point, box

ROOT = Path(__file__).resolve().parents[2]
TILES = ROOT / 'web/src/city/tiles'
# The five lanes each way that downtown's highway cars carry on in, lane 0 on the driver's left. The two on the
# right are GA 400's. Outbound lane 3 may take either road and takes GA 400 here.
ROUTES = [*(('I-85', f'369529892/{k}', f'1416316128/{k}') for k in range(3)),
          *(('GA 400', f'369529892/{k}', f'90113474/{k-3}') for k in (3, 4)),
          *(('I-85', f'119686441/{k}', f'38982156/{end}') for k, end in ((0, 0), (1, 1), (3, 2))),
          *(('GA 400', f'678209707/{k}', f'38982156/{k+3}') for k in (0, 1))]
EASE = 30          # metres on each side of a join over which a car moves across
TOLERANCE = .02    # metres a dropped point may lie off the line through its neighbours, sideways or in height


def viaduct(lane):
    """Same tread on the sharp and distant East S1 meshes, in scene metres."""
    axes = json.loads((ROOT / 'pipeline/prototypes/highway-four/east-ways.json').read_text())
    pack = json.loads((ROOT / 'web/src/terrain/i85-viaduct.json').read_text())
    way = next(w for w in pack['ways'] if w['way'] == lane['way'])
    verts = way['verts']
    triangles = []
    for i, colour in enumerate(way['colour']):
        if int(colour) == pack['colours'].index('asphaltHwy'):
            triangles.append([[v / 100 for v in verts[3*k:3*k+3]] for k in way['faces'][3*i:3*i+3]])

    def tread(x, z):
        for (ax, ay, az), (bx, by, bz), (cx, cy, cz) in triangles:
            d = (bx-ax)*(cz-az)-(bz-az)*(cx-ax)
            if abs(d) < 1e-7:
                continue
            u = ((x-ax)*(cz-az)-(z-az)*(cx-ax))/d
            v = ((z-az)*(bx-ax)-(x-ax)*(bz-az))/d
            if min(u, v, 1-u-v) >= -1e-6:
                return ay + u*(by-ay) + v*(cy-ay)
        raise ValueError(f'No East S1 tread at {x}, {z}')

    line = LineString(axes[str(lane['way'])]['pts']).offset_curve((lane['lane']-2)*3.55)
    part = line.intersection(box(1801, -6499, 2300, -6200)).segmentize(8)
    return [[round(x, 2), round(z, 2), round(tread(x, z), 3)] for x, z in part.coords]


def eased(before, after):
    """Meet halfway where the number of lanes changes, each side moving over its nearest metres like a lane change."""
    gap = [b-a for a, b in zip(before[-1], after[0])]

    def moved(pts, way):
        line = LineString([(x, z, y) for x, z, y in pts])
        cut = min(EASE, line.length)
        steps = [cut*i/10 for i in range(11)]
        kept = [(at, p) for p in line.coords if (at := line.project(Point(p))) > cut]
        out = [[v + way*g/2*(1-3*(s/cut)**2+2*(s/cut)**3) for v, g in zip(line.interpolate(s).coords[0], gap)] for s in steps]
        return out+[list(p) for _, p in kept]
    return moved(before[::-1], 1)[::-1], moved(after, -1)[1:]


def thin(pts):
    """Drop the points a straight line between two others already passes."""
    (ax, az, ay), (bx, bz, by) = pts[0], pts[-1]
    dx, dz, span = bx-ax, bz-az, dist((ax, az), (bx, bz))
    worst, at = 0, None
    for i, (x, z, y) in enumerate(pts[1:-1], 1):
        t = ((x-ax)*dx+(z-az)*dz)/span**2
        off = max(abs((x-ax)*dz-(z-az)*dx)/span, abs(ay+t*(by-ay)-y))
        if off > worst:
            worst, at = off, i
    return [pts[0], pts[-1]] if worst <= TOLERANCE else thin(pts[:at+1])[:-1]+thin(pts[at:])


def path(chain):
    pts = []
    for lane in chain:
        part = [[x, z, round(y-323.8, 3)] for x, z, y in lane['points']]
        if pts:
            if dist(pts[-1][:2], part[0][:2]) > 2.8 or abs(pts[-1][2]-part[0][2]) > .3:
                raise ValueError(f"Broken join at {lane['id']}")
            pts, part = eased(pts, part)
        pts.extend(part)
    outbound = chain[0]['way'] == 369529892
    if outbound:
        pts.reverse()
    tail = viaduct(chain[0] if outbound else chain[-1])
    if outbound:
        tail.reverse()
    if dist(pts[-1], tail[0]) > 6:
        raise ValueError('East S1 seam moved')
    pts.extend(tail)
    # Overrun the outside edge so even the rear bumper crosses the clip plane.
    heading = chain[-1]['stopsHeading'] if outbound else chain[0]['startsHeading']
    scale = 16 if outbound else -16
    pts.insert(0, [round(x + d*scale, 3) for x, d in zip(pts[0], heading, strict=True)])
    if outbound:
        pts.reverse()
    # The far ends are straight, so thinning keeps the overrun.
    return thin([[round(v, 3) for v in p] for p in pts])


def export(source):
    lanes = {l['id']: l for l in source['lanes'] if l['kind'] == 'main'}
    result = []
    for name, start, end in ROUTES:
        ids, = [route for route in source['through'] if route[0] == start and route[-1] == end]
        chain = [lanes[k] for k in ids]
        if any(b['id'] not in a['next'] for a, b in zip(chain, chain[1:])):
            raise ValueError(f'Broken through chain from {start}')
        result.append(dict(name=name, lanes=[l['id'] for l in chain], points=path(chain)))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--lanes', type=Path, default=ROOT / 'pipeline/prototypes/ga400/lane-table.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    result = export(json.loads(args.lanes.read_text()))
    target = TILES / 'freeway-paths.json'
    if args.check:
        if json.loads(target.read_text()) != result:
            raise SystemExit('Recheck through lanes and regenerate freeway-paths.json')
    else:
        target.write_text('[\n' + ',\n'.join(json.dumps(r, separators=(',', ':')) for r in result) + '\n]\n')
