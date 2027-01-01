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


def phipps_junction(phipps, drives):
    """Orient the four crossings to the surface link, above both bores."""
    hits = [phipps.intersection(line) for line in drives]
    if len(hits) != 2 or any(p.is_empty or p.geom_type != 'Point' for p in hits):
        raise ValueError('Expected both Phipps and Monarch to cross the surface link')
    m = sum(phipps.project(p) for p in hits)/2
    centre = phipps.interpolate(m)
    a, b = phipps.interpolate(m-10), phipps.interpolate(m+10)
    angle = math.atan2(b.y-a.y, b.x-a.x)
    dx, dz = math.cos(angle), math.sin(angle)

    def point(u, v):
        return (centre.x+u*dx-v*dz, centre.y+u*dz+v*dx)

    # The two one-way drives share a paved junction. Keep their median
    # outside the crossings. Dimensions and bar cadence follow the aerial
    # approximately, independent of the traffic and signal graph.
    half = max(centre.distance(p) for p in hits)+3
    square = sh.Polygon([point(u, v) for u,v in
                         [(-half,-8), (half,-8), (half,8), (-half,8)]])
    bars = []
    for side in (-1, 1):
        for i in range(-5, 6):
            x = side*(half+1.5)
            bars.append(sh.LineString([point(x-1.1, i), point(x+1.1, i)]))
        for i in range(1-math.floor(half), math.floor(half)):
            bars.append(sh.LineString([point(i, side*5.7), point(i, side*7.9)]))
        stop = side*(half+3.5)
        bars.append(sh.LineString([point(stop, -side*.4), point(stop, -side*5.2)]))
        bars.append(sh.LineString([point(side*.6, side*9), point(side*(half-.3), side*9)]))
    return square, [g.buffer(.21, cap_style='flat') for g in bars], substring(phipps, m-half-3, m+half+3)


def layers(rows):
    streets, walks, lines, crossings, clearance = [], [], [], [], []
    drives = []
    # Lenox passes under Phipps. The two missing strips of pavement in
    # the surface model must not expose the old ground-level lane paint.
    tunnels, bores, cuts, rims, stripes = [], [], [], [], []
    for p, line in rows:
        if p['id'][:8] in ('1b5c0e64', 'd1d7e82d'):
            for rule in p['road_flags']:
                if 'is_tunnel' in rule['values']:
                    a, b = [v*line.length for v in rule['between']]
                    tunnels.append(substring(line, a, b).buffer(10))
                    # Measured tunnel interval. The 5 m drop and approach
                    # grade are illustrative. Continue the pavement under the roof.
                    lo, hi = max(0, a-75), min(line.length, b+75)
                    bores.append((line, lo, a, b, hi))
                    for start, end in ((lo, a), (b, hi)):
                        cut = substring(line, start, end).buffer(5.5, cap_style='flat')
                        cuts.append(cut)
                        # Widen sideways only. No raised transverse strip at grade.
                        outer = substring(line, start, end).buffer(5.88, cap_style='flat')
                        rims.append(outer.difference(cut))
                    for m in range(math.ceil(lo)+2, int(hi)-4, 10):
                        stripes.append(substring(line, m, m+3.5).buffer(.115, cap_style='flat'))
    if len(bores) != 2:
        raise ValueError('Expected both Lenox underpasses')
    opening = sh.set_precision(sh.union_all(cuts), .02)
    pavement = sh.union_all([substring(line, lo, hi).buffer(5.5, cap_style='flat')
                             for line, lo, a, b, hi in bores])
    phipps = next(line for p, line in rows if p['id'].startswith('7145ad52'))
    runs = list(network(rows))
    arms = [line for p, line in runs if p['id'].startswith(('8d3acfab', '56bba42c'))]
    square, bars, junction = phipps_junction(phipps, arms)
    streets.append(square)
    crossings.extend(bars)
    clearance.append(junction.buffer(6, cap_style='flat'))
    for p, line in runs:
        kind = p['class']
        r = WIDTH[kind]/2
        surface = line.buffer(r, cap_style='flat', quad_segs=3)
        if kind == 'service':
            drives.append(surface)
        else:
            streets.append(surface)
            walks.append(line.buffer(r+2.4, cap_style='flat', quad_segs=3))
        single = (p['name'] or '').startswith('Piedmont Road') and line.bounds[3] <= -9996
        if r >= 5 and line.length > 30 and not p['id'].startswith('7145ad52'):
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
    # The aerial shows four crossings. Avoid doubling mapped crossing 0b53b1a4.
    crossing_zone = square.buffer(4)
    for arm in arms:
        if arm.intersection(crossing_zone).difference(road.buffer(.04)).length > .01:
            raise ValueError('Drive interrupted at Phipps')
    for p, line in rows:
        if p['subclass'] != 'crosswalk' or not line.intersects(road) or line.intersects(crossing_zone):
            continue
        clearance.append(line.buffer(2.5))
        for i in range(1, int(line.length)):
            crossings.append(substring(line, i-.21, i+.21).buffer(1.2, cap_style='flat'))
    dashes = sh.union_all(lines).difference(sh.union_all(clearance))
    marks = dashes.union(sh.union_all(crossings)).intersection(road)
    axes = [*separators(runs), substring(phipps, 3, phipps.length-3)]
    yellow = sh.union_all([axis.buffer(.16, cap_style='flat') for axis in axes])
    junctions = sh.union_all([sh.Point(x,z).buffer(radius) for x,z,radius in (
        (1869,-9988,17), (2090,-10147,12), (2149,-10273,12),
        (2334,-10535,10), (2735,-10749,18))])
    yellow = yellow.intersection(road).difference(sh.union_all(clearance)).difference(junctions)
    marks = marks.difference(yellow.buffer(.25))
    # Suppress duplicate painted sidewalk casings and nearby mapped
    # footways. Keep the mouths of adjoining unmodelled vehicle roads.
    modelled = {p['id'] for p, _ in runs}
    near = walk.buffer(6).union(sh.union_all(tunnels).buffer(6))
    paths, mouths = [], []
    for p, line in rows:
        if p['id'] in modelled or not near.intersects(line):
            continue
        if p['class'] == 'footway' and p['subclass'] != 'crosswalk':
            paths.append(line.buffer(2.7))
        elif p["class"] in WIDTH or p["class"] == "unknown":
            mouths.append(line.buffer(WIDTH.get(p["class"], 5)/2))
    duplicate = walk.buffer(2.2).union(sh.union_all(paths).intersection(near))
    # The Lenox study owns its own crop southeast of Wright. Leave room
    # for independent restoration at both the 512 and 1152 sheet sizes.
    duplicate = duplicate.difference(sh.box(2660, -10352, 3000, -9700))
    cleanup = duplicate.union(sh.union_all(tunnels)).simplify(.24).difference(sh.union_all(mouths))
    yellow = sh.union_all([p for p in sh.get_parts(yellow) if p.area >= .65])
    flat = [g.difference(opening) for g in (road, walk, marks, yellow)]
    shapes = flat + [pavement, sh.union_all(rims), sh.union_all(stripes)]
    lids = sh.union_all([substring(line,a,b).buffer(6, cap_style='flat')
                         for line,lo,a,b,hi in bores])
    shapes += [square.intersection(road), lids.difference(road.union(walk)).difference(opening)]
    shapes[0] = shapes[0].difference(square)
    return [sh.set_precision(g, .02) for g in shapes], cleanup, bores, opening


def headwalls(vertices, indices, depths, left, top, bores, radius):
    # Local axes point out of the bore and across the lane. All heights
    # follow the same sharp grid as the cut, including the lighting recess.
    for line, _, a, b, _ in bores:
        for m, direction in ((a, -1), (b, 1)):
            p = line.interpolate(m)
            q = line.interpolate(m+direction)
            dx, dz = q.x-p.x, q.y-p.y

            def point(s, t, h, layer):
                u = round((p.x+dx*s-dz*t-left)*50)
                v = round((p.y+dz*s+dx*t-top)*50)
                cm = round(100*h)
                i = vertices.setdefault((u, v, layer, cm), len(vertices))
                depths[i] = -cm
                return i

            def box(s, end, l, r, bottom, roof, layer):
                ids = [point(x, z, y, layer) for y in (bottom, roof)
                       for x, z in ((s,l), (end,l), (end,r), (s,r))]
                for i in range(4):
                    j = (i+1)%4
                    indices.extend(ids[k] for k in (i, i+4, j+4, i, j+4, j))
                indices.extend(ids[k] for k in (4,7,6,4,6,5,0,1,2,0,2,3))

            w = radius+.45
            # A single deep lintel overlaps the lining. A separate thin
            # soffit exposed its ends through the jambs on sloping ground.
            box(-1.1, 1.2, -w, w, -1.03, .72, 11)
            box(-1.2, .92, -w-.1, w+.1, .72, .93, 14)
            box(-.3, -.12, -w, w, 1.69, 1.84, 13)
            for j in range(5):
                t = (j-2)*w/2
                box(-.32, -.1, t-.09, t+.09, .93, 1.7, 13)
            for sign in (-1, 1):
                t = sign*radius
                box(-1, 1.1, t-.42, t+.42, -5.12, .72, 11)
                box(-5, .7, t*.62-.45, t*.62+.45, -1.14, -1.04, 15)

            # Close the soffit and both sides between the frames. Small
            # panels follow the grade, so a low view cannot see the void.
            if direction == -1:
                steps = math.ceil((b-a)/4)
                previous = None
                for k in range(steps+1):
                    pos = a+(b-a)*k/steps
                    center = line.interpolate(pos)
                    ahead = line.interpolate(pos+.05)
                    dx, dz = (center.x-ahead.x)*20, (center.y-ahead.y)*20
                    p = center
                    section = [point(0, t, h, 12) for t,h in
                               ((-radius,-5.1),(-radius,-.85),(radius,-.85),(radius,-5.1))]
                    if previous:
                        for j in range(3):
                            u,v = previous[j:j+2]
                            w,t = section[j:j+2]
                            indices.extend([u,v,t,u,t,w,t,v,u,w,t,u])
                    previous = section
                p = line.interpolate(m)
                dx, dz = q.x-p.x, q.y-p.y
            if radius < 5:
                continue
            # Illustrative planters and faceted crowns, clear of the drive.
            for s, t in ((-4, -2.8), (-9, 2.8)):
                box(s-2, s+2, t-1.6, t+1.6, .07, .35, 16)
                box(s-.22, s+.22, t-.22, t+.22, .35, 3, 17)
                turn = (p.x*.37+p.y*.29+s) % (2*math.pi)
                scale = 1+.14*math.cos(turn)
                for j in range(6):
                    layer = 19 if j%3 == 0 else 18
                    def rim(k):
                        angle = turn+math.pi*k/3
                        return point(s+2.35*scale*math.cos(angle), t+2.35*scale*math.sin(angle), 2+1.8*scale, layer)
                    # Trunk forks remain after the deciduous crown drops.
                    angle = turn+math.pi*j/3
                    tip = point(s+1.6*scale*math.cos(angle), t+1.6*scale*math.sin(angle),
                                2+scale*(2.4+.45*(j%2)), 17)
                    base = [point(s+.2*math.cos(k), t+.2*math.sin(k), 2.6, 17)
                            for k in (0, 2.1, 4.2)]
                    for i in range(3):
                        indices.extend([base[i],tip,base[(i+1)%3]])
                    indices.extend([rim(j+1), rim(j), point(s+.25,t,2+4.2*scale,layer),
                                    rim(j), rim(j+1), point(s,t,2,layer)])


def bus_packet():
    line = sh.LineString([(2965.41,-10111.85), (3026.54,-10150.37),
                          (3085.12,-10187.26), (3153.37,-10230.25)])
    a, b = [line.project(sh.Point(p)) for p in list(line.coords)[1:3]]
    lo, hi = a-25, b+33
    runs = [substring(line, lo, a), substring(line, b, hi)]
    def strip(r):
        return sh.union_all([run.buffer(r, cap_style='flat') for run in runs])
    opening = sh.set_precision(strip(2.5), .02)
    lane = substring(line, lo, hi).buffer(2.5, cap_style='flat')
    empty = sh.Polygon()
    shapes = [empty]*4+[lane, strip(2.85).difference(opening), empty]
    return packet([sh.set_precision(g,.02) for g in shapes], empty,
                  [(line,lo,a,b,hi)], opening, 3000, -10500, 500, 2.5)


def packet(shapes, cleanup, bores, opening, left, top, width=800, radius=5.5):
    cuts, fill, depths = [], [], {}
    # Do not project the top of a buried retaining wall through the
    # surface street. Allow two quantisation steps at the portal joints.
    ramps = []
    exposed = shapes[4].boundary.intersection(opening.buffer(.04))
    for line, lo, a, b, hi in bores:
        for start, end in ((lo, a), (hi, b)):
            ramp = substring(line, start, end)
            # Remove the transverse wall where the ramp meets flat road.
            head = substring(ramp, 0, 1).buffer(5.6, cap_style='flat').buffer(.05)
            exposed = exposed.difference(head)
            ramps.append([[x, z, 5*ramp.project(sh.Point(x, z))/ramp.length] for x, z in ramp.coords])
    # Clip to each drawn 5 m triangle before triangulation. Local 2 cm
    # coordinates share the exact diagonal across independently packed leaves.
    vertices, indices = {}, []

    def vertex(point, layer):
        x, z = point
        return vertices.setdefault((round((x-left)*50), round((z-top)*50), layer), len(vertices))

    for x in range(left, left+width, 50):
        for z in range(top, top+800, 50):
            box = sh.box(x, z, x+50, z+50)
            if not any(g.intersects(box) for g in shapes):
                continue
            cells = []
            for a in range(x, x+50, 5):
                for b in range(z, z+50, 5):
                    cells.extend([[(a,b), (a,b+5), (a+5,b+5)], [(a,b), (a+5,b+5), (a+5,b)]])
            grid = sh.polygons(cells)
            for layer, shape in zip((0, 1, 2, 4, 5, 6, 8, 9, 10), shapes):
                # Discard point and line contacts at the edge of the box.
                part = shape.intersection(box).buffer(0)
                if part.is_empty:
                    continue
                faces = sh.constrained_delaunay_triangles(sh.intersection(grid, part, grid_size=.02))
                for face in sh.orient_polygons(sh.get_parts(faces), exterior_cw=True):
                    indices.extend(vertex(p, layer) for p in list(face.exterior.coords)[:3])
            if opening.intersects(box):
                # Preserve the original diagonal and interpolate all terrain
                # attributes in the client for the surviving part of each face.
                for k, cell in enumerate(grid):
                    if not opening.intersects(cell) or opening.touches(cell):
                        continue
                    u, v = cells[k][0]
                    number = 2*((v-top)//5*(width//5)+(u-left)//5)+k%2
                    cuts.append(number)
                    pieces = sh.constrained_delaunay_triangles(cell.difference(opening, grid_size=.02))
                    for face in sh.orient_polygons(sh.get_parts(pieces), exterior_cw=True):
                        fill.append([number, *[round((p-origin)*50) for xy in list(face.exterior.coords)[:3]
                                              for p, origin in zip(xy, (left, top))]])
            if exposed.intersects(box):
                for edge in sh.get_parts(sh.intersection(grid, exposed.intersection(box))):
                    if edge.geom_type != 'LineString':
                        continue
                    for a, b in zip(edge.coords, list(edge.coords)[1:]):
                        u, v, w, t = vertex(a, 6), vertex(b, 6), vertex(b, 7), vertex(a, 7)
                        if u != v:
                            indices.extend([u, v, w, u, w, t, w, v, u, t, w, u])
            # Only original walk rims get faces. No kerb across a leaf split.
            for edge in sh.get_parts(sh.intersection(grid, shapes[1].boundary.intersection(box))):
                if edge.geom_type != 'LineString':
                    continue
                for a, b in zip(edge.coords, list(edge.coords)[1:]):
                    u, v, w, t = vertex(a, 1), vertex(b, 1), vertex(b, 3), vertex(a, 3)
                    if u != v:
                        indices.extend([u, v, w, u, w, t])
    for (x, z, layer), index in vertices.items():
        if layer in (5, 7, 8):
            point = sh.Point(left+x/50, top+z/50)
            line, lo, a, b, hi = min(bores, key=lambda r: r[0].distance(point))
            m = line.project(point)
            depths[index] = round(500*max(0, min(1, (m-lo)/(a-lo), (hi-m)/(hi-b))))
    if cuts:
        headwalls(vertices, indices, depths, left, top, bores, radius)
    raw = b''.join(struct.pack('<HHB', *p[:3]) for p in vertices)
    raw += struct.pack(f'<{len(indices)}H', *indices)
    clip = sh.box(left, top, left+width, top+800)
    rings = []
    for polygon in sh.get_parts(cleanup.intersection(clip).buffer(0)):
        for ring in (polygon.exterior, *polygon.interiors):
            rings.append([[round(x-left, 2), round(z-top, 2)] for x, z in ring.coords])
    return dict(left=left, top=top, mask=rings, ramps=ramps if cuts else [], cuts=cuts, fill=fill, depths=depths, count=len(vertices), triangles=len(indices)//3,
                data=base64.b64encode(raw).decode('ascii'))


if __name__ == '__main__':
    shapes, cleanup, bores, opening = layers(list(features(json.loads(Path(sys.argv[1]).read_text()))))
    for shape in shapes:
        sh.prepare(shape)
    packs = {f'0/{i}/{j}': packet(shapes, cleanup, bores, opening, 1400+800*(i-40), -11300+800*(j-26))
             for i in (40, 41) for j in (26, 27)}
    packs['0/42/27'] = bus_packet()
    Path(sys.argv[2]).write_text(json.dumps(packs))
