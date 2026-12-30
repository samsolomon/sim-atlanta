"""Build the two plain I-85 ramp links against a baked world's 5 m ground.

Usage: python ramp_links.py I85-PLAIN.json.gz WORLD OUT.json.gz

Coordinates and elevations are inferred. The pack uses plain I-85's vertex
encoding. The paint masks target individual OSM ways on fallback paint only.
"""
import argparse
import csv
import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring

HERE = Path(__file__).resolve().parent
SQUARE = '0/42/30'
ORIGIN = np.array([2700., 223.8, -8400.])
STEP = 40
HALF_WIDTH = 3.45
TREAD = .125
DEPTH = .8
ROAD = (23, 24, 28)
SIDE = (149, 141, 124)
# The quantized rim can otherwise miss the host by up to half a 2.5 cm cell.
OVERLAP = .035
WELD_RUN = .05


def unpack(packet):
    v = np.array(packet['v']).reshape(-1, 9)
    faces = v[np.array(packet['idx']).reshape(-1, 3)]
    top = (faces[:, :, 4] > 60).all(axis=1) & (faces[:, :, 6] == 23).all(axis=1)
    return faces[top, :, :3] / STEP + ORIGIN


class Surface:
    def __init__(self, triangles):
        self.triangles = triangles
        self.shapes = [Polygon(face[:, [0, 2]]) for face in triangles]
        self.shape = sh.union_all(self.shapes)
        self.tree = sh.STRtree(self.shapes)

    def level(self, point):
        xy = Point(point)
        faces = self.tree.query(xy.buffer(1e-6))
        if not len(faces):
            faces = [self.tree.nearest(xy)]
        i = min(faces, key=lambda k: self.shapes[k].distance(xy))
        triangle = self.triangles[i]
        weights = np.linalg.solve(
            np.vstack([triangle[:, 0], triangle[:, 2], np.ones(3)]),
            [*point, 1],
        )
        return weights @ triangle[:, 1]


def load_profiles():
    axes = json.loads((HERE/'axes.json').read_text())
    lanes = {row['id']: row['points'] for row in
             json.loads((HERE/'lane-table.json').read_text())['lanes']}
    with (HERE/'i85-ramps.csv').open() as file:
        samples = list(csv.DictReader(file))
    with (HERE/'ramp-links.csv').open() as file:
        rows = list(csv.DictReader(file))
    profiles = {}
    for way in {row['way'] for row in rows}:
        axis = LineString(axes[way]['pts'])
        if way in ('38985087', '637254521'):
            points = np.array(lanes[f'{way}/0'])
            if way == '637254521':
                points = points[::-1]
            path = LineString(points[:, :2])
            stations = np.r_[0., np.cumsum(np.linalg.norm(np.diff(points[:, :2], axis=0), axis=1))]
            profiles[way] = (axis, path, stations, points[:, 2])
        elif way == '543459736':
            known = [row for row in samples if row['way'] == way]
            survey_zero = axis.project(Point(float(known[0]['x']), float(known[0]['z'])))
            profiles[way] = (axis, axis, [survey_zero+float(row['s']) for row in known],
                             [float(row['tread'])+TREAD for row in known])
        else:
            profiles[way] = axis, axis, [], []
    return rows, profiles


def sections(rows, profiles, ground, host, compact):
    out = []
    for i, row in enumerate(rows):
        _, axis, stations, levels = profiles[row['way']]
        at = row['compact_station' if compact else 'station']
        s = axis.length if at in ('end', 'merge') else float(at)
        p = np.array(axis.interpolate(s).coords[0])
        a = np.array(axis.interpolate(max(0, s-5)).coords[0])
        b = np.array(axis.interpolate(s+5).coords[0])
        tangent = (b-a)/np.linalg.norm(b-a)
        if row['way'] == '38985088':
            tangent *= -1  # the mapped approach points away from the host
        offset = HALF_WIDTH * tangent[::-1] * [-1, 1]
        if at == 'merge':
            # The exported ramp lane stops at the shoulder. Carry the visual
            # strip a little into the host so clipping makes a welded taper.
            # The sparse NB panel otherwise cuts the corner of the lane
            # just before it meets the host's shoulder.
            sparse_nb = compact and row['link'] == 'nb'
            forward, inset = (3., 1.04) if sparse_nb else (12., 1.5)
            candidate = p + forward*tangent
            nearest = np.array(sh.shortest_line(Point(candidate), host.shape.boundary).coords[-1])
            inside = np.array(host.shape.representative_point().coords[0])-nearest
            inward = offset if offset@inside > 0 else -offset
            p = nearest + inset*inward
        edge = np.array([p-offset, p+offset])
        height = [ground(*q)+.025 for q in edge] if i == 0 else [
            np.interp(s, stations, levels),
        ]*2
        if not np.isfinite(height).all():
            raise ValueError(f'Missing ground at {row}')
        out.append(np.column_stack([edge[:, 0], height, edge[:, 1]]))
    return out


def place_tri(packet, face, colour, up=False):
    lattice = np.rint(STEP * (face-ORIGIN)).astype(int)
    n = np.cross(lattice[1]-lattice[0], lattice[2]-lattice[0])
    size = np.linalg.norm(n)
    if size == 0:
        return
    if up and n[1] < 0:
        lattice = lattice[::-1]
        n = -n
    index = len(packet['v'])//9
    normal = np.rint(n * (127/size)).astype(int).tolist()
    for point in lattice:
        packet['v'].extend([*point.tolist(), *normal, *colour])
    packet['idx'].extend(range(index, index+3))


def weld(link, rows, host, packet):
    """Clip the ribbon to the actual target carriageway and weld its cut edge."""
    xz = [row[:, [0, 2]] for row in rows]
    outline = Polygon([section[0] for section in xz] + [section[1] for section in xz[::-1]])
    if not outline.is_valid:
        raise ValueError(f'{link}: self-intersecting ramp')
    stop = host.shape.buffer(-OVERLAP, join_style='mitre')

    def height(point, y):
        xy = Point(point)
        if host.shape.distance(xy) > WELD_RUN:
            return y
        closest = sh.shortest_line(xy, host.shape).coords[-1]
        return host.level(closest)

    start = len(packet['idx'])//3
    for a, b in zip(rows, rows[1:]):
        # The plane split also preserves crossfall at the ground contact.
        for face in [[a[0], b[0], b[1]], [a[0], b[1], a[1]]]:
            surface = Surface(np.array([face]))
            visible = surface.shape.difference(stop)
            for poly in sh.get_parts(sh.constrained_delaunay_triangles(visible)):
                points = list(poly.exterior.coords)[:-1]
                tri = np.array([(x, height((x, z), surface.level((x, z))), z) for x, z in points])
                place_tri(packet, tri, ROAD, up=True)
    tread = len(packet['idx'])//3 - start

    # Close the long sides only. No end caps at either existing pavement.
    for k in (0, 1):
        rail = [row[k] for row in rows]
        for i, (a, b) in enumerate(zip(rail, rail[1:])):
            plan = LineString([a[[0, 2]], b[[0, 2]]])
            for segment in sh.get_parts(plan.difference(stop)):
                if segment.is_empty:
                    continue
                top, base = [], []
                for x, z in segment.coords:
                    xy = Point(x, z)
                    t = plan.project(xy, normalized=True)
                    y = (1-t)*a[1]+t*b[1]
                    gap = host.shape.distance(xy)
                    y = height((x, z), y)
                    depth = DEPTH*min(1, gap/3)*(t if i == 0 else 1)
                    top.append((x, y, z))
                    base.append((x, y-depth, z))
                face = np.array([top[0], base[0], base[1], top[1]])
                if k == 0:
                    face = face[::-1]
                place_tri(packet, face[[0, 1, 2]], SIDE)
                place_tri(packet, face[[0, 2, 3]], SIDE)
    return {'tread': tread, 'fascia': len(packet['idx'])//3 - start - tread}


def paint_masks(profiles):
    """Overture 2026-11-18.0 features matched to their OSM source intervals."""
    masks = []
    with (HERE/'ramp-link-paint.csv').open() as file:
        for row in csv.DictReader(file):
            axis = profiles[row['way']][0]
            last = axis.length if row['end'] == 'end' else float(row['end'])
            run = substring(axis, float(row['start']), last)
            ring = run.buffer(HALF_WIDTH+1, cap_style='flat', join_style='mitre')
            masks.append({'way': row['way'], 'feature': row['feature'],
                          'ring': np.round(ring.exterior.coords, 3).tolist()})
    return masks


def build(plain, ground, compact=False):
    host = Surface(unpack(plain['squares'][SQUARE]))
    rows, profiles = load_profiles()
    packet = {'v': [], 'idx': []}
    counts = {}
    for link, ways in {'nb': ('543459736', '38985087'), 'sb': ('38985088', '637254521')}.items():
        rule = [row for row in rows if row['link'] == link]
        if compact:
            rule = [row for row in rule if row['compact_station']]
        axis = profiles[ways[-1]][0]
        target = Point(axis.coords[-1 if link == 'nb' else 0])
        carriageway = [p for p in sh.get_parts(host.shape) if p.covers(target)]
        if len(carriageway) != 1:
            raise ValueError(f'{link}: terminal section misses its plain I-85 carriageway')
        polygon = carriageway[0]
        triangles = [tri for tri, face in zip(host.triangles, host.shapes)
                     if polygon.covers(face.representative_point())]
        pavement = Surface(np.array(triangles))
        ribbon = sections(rule, profiles, ground, pavement, compact)
        counts[link] = weld(link, ribbon, pavement, packet)
    unique = {}
    indices = []
    vertices = []
    for i in range(0, len(packet['v']), 9):
        v = tuple(packet['v'][i:i+9])
        if v not in unique:
            unique[v] = len(vertices)//9
            vertices.extend(v)
        indices.append(unique[v])
    return {'squares': {SQUARE: {'v': vertices, 'idx': indices}},
            'cleanByWay': paint_masks(profiles), 'triangles': counts}


def main():
    from section import Ground

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plain', type=Path)
    parser.add_argument('world', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--compact', action='store_true')
    args = parser.parse_args()
    with gzip.open(args.plain, 'rt') as file:
        pack = build(json.load(file), Ground(args.world), args.compact)
    args.output.write_bytes(gzip.compress(json.dumps(pack, separators=(',', ':')).encode(), mtime=0))
    print(json.dumps(pack['triangles']))


if __name__ == '__main__':
    main()
