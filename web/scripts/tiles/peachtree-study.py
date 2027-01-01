"""Build a camera-only Peachtree sample from the reserved Overture roads."""
import base64
import json
import math
import struct
import sys
from pathlib import Path

import shapely as sh
from shapely.ops import substring


def features(source):
    scale = math.radians(1)*6371008.8
    for feature in source['features']:
        line = sh.LineString([(round((x+84.3916)*scale*math.cos(math.radians(33.7539)), 2),
                               round((33.7539-z)*scale, 2))
                              for x, z in feature['geometry']['coordinates']])
        yield feature['properties'], line


def network(rows):
    spine = sh.union_all([line for p, line in rows if (p['name'] or '').startswith('Peachtree Road')
                          and sh.box(1865, -10760, 2742, -9978).covers(line)])
    if spine.length < 2000:
        raise ValueError('Missing divided Peachtree axes')
    for p, line in rows:
        name, kind = p['name'] or '', p['class']
        # Whole source links. Include the opposite carriageways and both
        # returns beyond each terminal junction, through the next junction.
        if kind not in WIDTH:
            continue
        if not (line.distance(spine) < 3 or p['id'].startswith('56bba42c') or
                name.startswith('Peachtree Road') and sh.box(1611, -10884, 2842, -9786).covers(line) or
                name.startswith('Lenox Road') and sh.box(2430, -10992, 2981, -10319).covers(line) or
                name.startswith('Piedmont Road') and sh.box(1754, -10259, 1949, -9802).covers(line) or
                name.startswith(('Terminus ', 'Tower Place', 'Highland Drive', 'Phipps Drive'))
                and sh.box(1712, -10992, 2728, -10014).covers(line)):
            continue
        print(p['id'][:8], kind, name, round(line.length), p['road_flags'] or '')
        start = 0
        for rule in p['road_flags'] or []:
            if 'is_tunnel' in rule['values']:
                a, b = rule.get('between') or [0, 1]
                if a > start:
                    yield p, substring(line, start, a, normalized=True)
                start = b
        if start < 1:
            yield p, substring(line, start, 1, normalized=True)


WIDTH = dict(primary=13, secondary=11, tertiary=9, residential=7, unclassified=7, service=5, trunk=14)


def separators(runs):
    """Illustrative centre paint. Trace only one side of each paired axis."""
    for props, line in runs:
        name = props['name'] or ''
        if not name or props['class'] == 'service' or line.length < 25:
            continue
        if any('is_link' in f['values'] for f in props['road_flags'] or []):
            continue
        peachtree = name.startswith('Peachtree Road')
        piedmont = name.startswith('Piedmont Road')
        if peachtree or piedmont:
            # Piedmont north of the slip has one undivided two-way axis.
            if piedmont and line.bounds[3] <= -9996:
                yield substring(line, 3, line.length-3)
                continue
            axis = 0 if peachtree else 1
            if line.coords[-1][axis] < line.coords[0][axis]:
                continue
            other = sh.union_all([g for p, g in runs if (p['name'] or '')[:9] == name[:9]
                                  and g.coords[-1][axis] < g.coords[0][axis]])
            points = []
            for metre in range(math.ceil(line.length)+1):
                a = line.interpolate(metre)
                b = sh.shortest_line(a, other)
                if b.length <= WIDTH[props['class']]+2.3:
                    points.append(b.interpolate(.5, normalized=True).coords[0])
                else:
                    if len(points)>2:
                        yield sh.LineString(points).simplify(.06)
                    points = []
            if len(points)>2:
                yield sh.LineString(points).simplify(.06)
        elif props['class'] != 'secondary':
            yield substring(line, 6, line.length-6)


def layers(rows):
    streets, walks, lines, crossings, clearance = [], [], [], [], []
    drives = []
    # Lenox passes under Phipps. The two missing strips of pavement in
    # the surface model must not expose the old ground-level lane paint.
    tunnels, shadows, lips = [], [], []
    for p, line in rows:
        if p['id'][:8] in ('1b5c0e64', 'd1d7e82d'):
            for rule in p['road_flags']:
                if 'is_tunnel' in rule['values']:
                    a, b = [v*line.length for v in rule['between']]
                    tunnels.append(substring(line, a, b).buffer(10))
                    # Give the mapped portals an illustrative recessed mouth
                    # and concrete lip rather than ending the road in lawn.
                    for at, direction in ((a, 1), (b, -1)):
                        q = line.interpolate(at)
                        u = line.interpolate(at+direction)
                        dx, dz = u.x-q.x, u.y-q.y
                        def slab(start, end, width):
                            return sh.Polygon([(q.x+s*dx-t*dz, q.y+s*dz+t*dx)
                                               for s,t in [(start,-width), (start,width),
                                                           (end,width), (end,-width)]])
                        shadows.append(slab(-3, .55, 5.5))
                        lips.extend([slab(.5, 1.3, 7.9),
                                     slab(-3, .5, 6.1).difference(slab(-4, 1, 5.5))])
    phipps = next(line for p, line in rows if p['id'].startswith('7145ad52'))
    kerbs = phipps.buffer(WIDTH['secondary']/2+2.4)
    runs = list(network(rows))
    for p, line in runs:
        kind = p['class']
        r = WIDTH[kind]/2
        surface = line.buffer(r, cap_style='flat', quad_segs=3)
        if p['id'].startswith(('8d3acfab', '56bba42c')):
            surface = surface.difference(kerbs)
        if kind == 'service':
            drives.append(surface)
        else:
            streets.append(surface)
            walks.append(line.buffer(r+2.4, cap_style='flat', quad_segs=3))
        single = (p['name'] or '').startswith('Piedmont Road') and line.bounds[3] <= -9996
        if r >= 5 and line.length > 30:
            for i in range(11, int(line.length)-12, 10):
                dash = substring(line, i, i+3.5)
                for offset in ([-r/3, r/3] if r > 6 or single else [0]):
                    lines.append(dash.offset_curve(offset).buffer(.115, cap_style='flat'))
    # The existing deck and arm packet already owns this portion of Peachtree.
    deck = sh.box(2150, -10510, 2325, -10302)
    # Round the inside of the returns without adding a bulb at a cut end.
    road = sh.union_all(streets).buffer(1.2, quad_segs=2).buffer(-1.2, quad_segs=2).difference(deck)
    # arms.py supplies the elevated through streets only. Keep the
    # surface drives below and beside the structure all the way to their ends.
    road = road.union(sh.union_all(drives))
    walk = sh.union_all(walks).difference(deck).difference(road)
    for p, line in rows:
        if p['subclass'] != 'crosswalk' or not line.intersects(road):
            continue
        clearance.append(line.buffer(2.5))
        for i in range(1, int(line.length)):
            crossings.append(substring(line, i-.21, i+.21).buffer(1.2, cap_style='flat'))
    dashes = sh.union_all(lines).difference(sh.union_all(clearance))
    marks = dashes.union(sh.union_all(crossings)).intersection(road)
    yellow = sh.union_all([axis.buffer(.16, cap_style='flat') for axis in separators(runs)])
    junctions = sh.union_all([sh.Point(x,z).buffer(radius) for x,z,radius in (
        (1869,-9988,17), (2090,-10147,12), (2149,-10273,12),
        (2334,-10535,10), (2735,-10749,18))])
    yellow = yellow.intersection(road).difference(sh.union_all(clearance)).difference(junctions)
    marks = marks.difference(yellow.buffer(.25))
    # Suppress duplicate painted sidewalk casings and nearby mapped
    # footways. Keep the mouths of adjoining unmodelled vehicle roads.
    modelled = {p['id'] for p, _ in runs}
    near = walk.buffer(6)
    paths, mouths = [], []
    for p, line in rows:
        if p['id'] in modelled or not near.intersects(line):
            continue
        if p['class'] == 'footway' and p['subclass'] != 'crosswalk':
            paths.append(line.buffer(2.7))
        elif p['class'] in WIDTH:
            mouths.append(line.buffer(WIDTH[p['class']]/2))
    duplicate = walk.buffer(2.2).union(sh.union_all(paths).intersection(near))
    # The Lenox study owns its own crop southeast of Wright. Leave room
    # for independent restoration at both the 512 and 1152 sheet sizes.
    duplicate = duplicate.difference(sh.box(2660, -10352, 3000, -9700))
    cleanup = duplicate.difference(sh.union_all(mouths)).union(sh.union_all(tunnels)).simplify(.24)
    return [sh.set_precision(g, .02) for g in (road, walk, marks, yellow, sh.union_all(shadows), sh.union_all(lips))], cleanup


def packet(shapes, cleanup, left, top):
    # Clip to each drawn 5 m triangle before triangulation. Local 2 cm
    # coordinates share the exact diagonal across independently packed leaves.
    vertices, indices = {}, []

    def vertex(point, layer):
        x, z = point
        return vertices.setdefault((round((x-left)*50), round((z-top)*50), layer), len(vertices))

    for x in range(left, left+800, 50):
        for z in range(top, top+800, 50):
            box = sh.box(x, z, x+50, z+50)
            if not any(g.intersects(box) for g in shapes):
                continue
            cells = []
            for a in range(x, x+50, 5):
                for b in range(z, z+50, 5):
                    cells.extend([[(a,b), (a,b+5), (a+5,b+5)], [(a,b), (a+5,b+5), (a+5,b)]])
            grid = sh.polygons(cells)
            for layer, shape in zip((0, 1, 2, 4, 5, 6), shapes):
                # Discard point and line contacts at the edge of the box.
                part = shape.intersection(box).buffer(0)
                if part.is_empty:
                    continue
                faces = sh.constrained_delaunay_triangles(sh.intersection(grid, part, grid_size=.02))
                for face in sh.orient_polygons(sh.get_parts(faces), exterior_cw=True):
                    indices.extend(vertex(p, layer) for p in list(face.exterior.coords)[:3])
            # Only original walk rims get faces. No kerb across a leaf split.
            for edge in sh.get_parts(sh.intersection(grid, shapes[1].boundary.intersection(box))):
                if edge.geom_type != 'LineString':
                    continue
                for a, b in zip(edge.coords, list(edge.coords)[1:]):
                    u, v, w, t = vertex(a, 1), vertex(b, 1), vertex(b, 3), vertex(a, 3)
                    if u != v:
                        indices.extend([u, v, w, u, w, t])
    raw = b''.join(struct.pack('<HHB', *p) for p in vertices)
    raw += struct.pack(f'<{len(indices)}H', *indices)
    clip = sh.box(left, top, left+800, top+800)
    rings = []
    for polygon in sh.get_parts(cleanup.intersection(clip).buffer(0)):
        for ring in (polygon.exterior, *polygon.interiors):
            rings.append([[round(x-left, 2), round(z-top, 2)] for x, z in ring.coords])
    return dict(left=left, top=top, mask=rings, count=len(vertices), triangles=len(indices)//3,
                data=base64.b64encode(raw).decode('ascii'))


if __name__ == '__main__':
    shapes, cleanup = layers(list(features(json.loads(Path(sys.argv[1]).read_text()))))
    for shape in shapes:
        sh.prepare(shape)
    packs = {f'0/{i}/{j}': packet(shapes, cleanup, 1400+800*(i-40), -11300+800*(j-26))
             for i in (40, 41) for j in (26, 27)}
    Path(sys.argv[2]).write_text(json.dumps(packs))
