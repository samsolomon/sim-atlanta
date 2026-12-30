"""Export fixed High through paths from the road owner's lane table and East S1 deck."""
import argparse
import json
from math import dist
from pathlib import Path

from shapely import LineString, box

ROOT = Path(__file__).resolve().parents[2]
TILES = ROOT / 'web/src/city/tiles'
# Through lanes only. Northbound GA 400 takes lane 4 of I-85 at the fork.
ROUTES = [('GA 400', '369529892/4', '90113474/1'), ('GA 400', '678209707/1', '38982156/4'),
          ('I-85', '369529892/1', '1416316128/1'), ('I-85', '119686441/1', '38982156/1')]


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


def path(chain):
    pts = []
    for lane in chain:
        part = [[x, z, round(y-323.8, 3)] for x, z, y in lane['points']]
        if pts:
            if dist(pts[-1][:2], part[0][:2]) > 2.2 or abs(pts[-1][2]-part[0][2]) > .3:
                raise ValueError(f"Broken join at {lane['id']}")
            # Smooth half-lane shifts across the adjacent segments.
            pts[-1] = [round((a+b)/2, 3) for a, b in zip(pts[-1], part.pop(0))]
        pts.extend(part)
    inbound = chain[0]['way'] == 369529892
    if inbound:
        pts.reverse()
    tail = viaduct(chain[0] if inbound else chain[-1])
    if inbound:
        tail.reverse()
    if dist(pts[-1], tail[0]) > 6:
        raise ValueError('East S1 seam moved')
    pts.extend(tail)
    # Overrun the outside edge so even the rear bumper crosses the clip plane.
    heading = chain[-1]['stopsHeading'] if inbound else chain[0]['startsHeading']
    scale = 16 if inbound else -16
    pts.insert(0, [round(x + d*scale, 3) for x, d in zip(pts[0], heading, strict=True)])
    if inbound:
        pts.reverse()
    return pts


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
