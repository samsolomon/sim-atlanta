"""Audit plain I-85's packed square cuts and the links' tread against baked ground.

Run with the same plain packet and world as ramp_links.py.
"""
import argparse
import base64
import gzip
import json
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point

from ramp_links import HERE, Surface, unpack


def surfaces(packet):
    out = {}
    for key, part in packet.get('squares', packet).items():
        _, col, row = map(int, key.split('/'))
        offset = np.array([(col-42)*800, 0, (row-30)*800])
        out[col, row] = Surface(unpack(part)+offset)
    return out


def section(surface, axis, edge, offset):
    """Intersect just within the square to tolerate 2.5 cm quantization."""
    p, q = [-15000., -15000.], [5000., 5000.]
    p[axis] = q[axis] = edge+offset
    result = surface.shape.intersection(LineString([p, q]))
    return sorted((f.bounds[1-axis], f.bounds[3-axis]) for f in result.geoms
                  if f.geom_type == 'LineString') if result.geom_type == 'MultiLineString' else (
                      [(result.bounds[1-axis], result.bounds[3-axis])] if result.length else []
                  )


def boundary_audit(plain):
    tiles = surfaces(plain)
    rows = []
    for (col, row), a in sorted(tiles.items()):
        for axis, neighbor in [(0, (col+1, row)), (1, (col, row+1))]:
            if neighbor not in tiles:
                continue
            edge = neighbor[axis]*800 + (-30600, -32100)[axis]
            b = tiles[neighbor]
            left, right = section(a, axis, edge, -.075), section(b, axis, edge, .075)
            width_miss, step = None, None
            if len(left) == len(right):
                width_miss, step = 0., 0.
                for (ll, lh), (rl, rh) in zip(left, right):
                    width_miss = max(width_miss, abs(ll-rl), abs(lh-rh))
                    for t in np.linspace(max(ll, rl), min(lh, rh), 21):
                        p, q = [t, t], [t, t]
                        p[axis], q[axis] = edge-.075, edge+.075
                        step = max(step, abs(a.level(p)-b.level(q)))
            rows.append(dict(axis='xz'[axis], edge=edge, squares=[(col, row), neighbor],
                             counts=[len(left), len(right)], shoulder_miss_m=width_miss, step_m=step))
    for name, key, axis, edge in [('east', (42, 30), 0, 3500), ('south', (40, 31), 1, -6500)]:
        tile = tiles[key]
        spans = section(tile, axis, edge, -.075)
        rows.append(dict(boundary=name, spans=spans,
                         tread_past_clip_m=max(0., tile.shape.bounds[axis+2]-edge),
                         depths_m=[float(hi-lo) for lo, hi in spans]))
    # Check the south pack against the published Midtown sharp seam section.
    match = json.loads((HERE/'i85-join.json').read_text())
    south = tiles[40, 31]
    # Compare at exactly the fixture line. Moving 75 mm north also moves
    # the west shoulder about 150 mm east along this oblique road.
    for way, fixture in match['ways'].items():
        edge = fixture['edge']
        x = edge['x']
        left, right = edge['tread']
        # The two carriageways overlap at the median. The union can split
        # this rim at every shared vertex, so measure all covered fragments.
        rim = LineString([(left, match['z']), (right, match['z'])])
        found = south.shape.covers(Point(x, match['z']))
        rows.append(dict(boundary='south-sharp-section', way=way,
                         centre_step_m=(south.level((x, match['z']))-edge['drawn']) if found else None,
                         uncovered_shoulder_m=rim.difference(south.shape).length))
    return rows


def north_boundary(ga400):
    ground = surfaces(ga400)[40, 26]
    edge = -11300
    spans = section(ground, 1, edge, .075)
    return dict(boundary='north-ga400', spans=spans,
                tread_past_clip_m=max(0., edge-ground.shape.bounds[1]),
                widths_m=[float(hi-lo) for lo, hi in spans])


def crossing_clearance(upper, lower):
    """Minimum tread-to-tread height at vertices of each overlapping pair."""
    upper, lower = Surface(unpack(upper)), Surface(unpack(lower))
    upper_ids, lower_ids = lower.tree.query(upper.shapes, predicate='intersects')
    best = None
    for i, j in zip(upper_ids, lower_ids):
        overlap = upper.shapes[i].intersection(lower.shapes[j])
        if overlap.area <= 1e-6:
            continue
        top, bottom = Surface(upper.triangles[i:i+1]), Surface(lower.triangles[j:j+1])
        for p in overlap.exterior.coords:
            height = float(top.level(p)-bottom.level(p))
            if best is None or height < best[0]:
                best = height, p
    return dict(tread_clearance_m=best[0], at=best[1]) if best else None


def ground_audit(packet, ground):
    mesh = Surface(unpack(packet))
    worst = (float('-inf'), None)
    samples = 0
    for poly in mesh.shapes:
        minimum_x, minimum_z, maximum_x, maximum_z = poly.bounds
        x, z = np.meshgrid(np.arange(minimum_x, maximum_x, .5), np.arange(minimum_z, maximum_z, .5))
        for px, pz in zip(x.ravel(), z.ravel()):
            if not poly.covers(Point(px, pz)):
                continue
            y = ground(px, pz)
            if not np.isfinite(y):
                raise ValueError(f'Missing ground at {(px, pz)}')
            delta = float(y-mesh.level((px, pz)))
            if delta > worst[0]:
                worst = delta, [float(px), float(pz)]
            samples += 1
    return dict(samples=samples, worst_ground_over_tread_m=worst[0], at=worst[1])


def packed_ground(root, pin_name=None):
    """Read the actual coarse mesh and its shared index from an installed pin."""
    from ramp_links import SQUARE, STEP
    from strip_road import arrays, checked

    def read(ref):
        direct = next((root/'strip').rglob(ref['hash']+'*'), None)
        if direct is not None:
            data = direct.read_bytes()
        else:
            encoded = next((root/'strip').rglob(ref['base64']['hash']+'*'))
            data = base64.b64decode(json.loads(encoded.read_text()), validate=True)
        return checked(data, ref)

    source = root/(pin_name or 'road-pin.json')
    if pin_name is None and not source.is_file():
        source = root/'pin.json'
    pin = json.loads(source.read_text())
    strip = json.loads(read(pin['strip']))
    row = next(r for r in strip['rows'] if r['key'] == SQUARE)
    x, z, right, _ = row['coverage']
    ref = row['coarse']
    points = arrays(ref, read(ref))['p'].reshape(-1, 3)/STEP + [x, 0., z]
    ref = strip['shared'][row.get('far', f'far{right-x}')]
    faces = arrays(ref, read(ref))['idx'].reshape(-1, 3)
    return Surface(points[faces]), pin['strip']['hash']


def main():
    from ramp_links import SQUARE
    from section import Ground

    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('plain', 'world', 'links'):
        parser.add_argument(name)
    parser.add_argument('--strip-root', type=Path, help='Optional installed strip pin for coarse terrain')
    parser.add_argument('--pin', help='Pin filename inside --strip-root, default road-pin.json if present')
    parser.add_argument('--ga13', help='Optional source High GA 13 gzip packet')
    args = parser.parse_args()
    with gzip.open(args.plain, 'rt') as file:
        plain = json.load(file)
    with gzip.open(args.links, 'rt') as file:
        links = json.load(file)
    with gzip.open(HERE/'mainline.json.gz', 'rt') as file:
        ga400 = json.load(file)
    report = dict(boundaries=[*boundary_audit(plain), north_boundary(ga400)],
                  **ground_audit(links['squares'][SQUARE], Ground(args.world)))
    if args.strip_root:
        coarse, digest = packed_ground(args.strip_root, args.pin)
        report['coarse'] = dict(strip_hash=digest,
                                **ground_audit(links['squares'][SQUARE], lambda x, z: coarse.level((x, z))))
    if args.ga13:
        with gzip.open(args.ga13, 'rt') as file:
            ga13 = json.load(file)
        report['ga13'] = crossing_clearance(links['squares'][SQUARE], ga13[SQUARE])
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
