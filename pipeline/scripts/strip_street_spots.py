"""Street lamp and signal spots for the Buckhead strip (runtime, no strip bake).

    python3 pipeline/scripts/strip_street_spots.py <raw dir with the pinned strip Overture files>

Reads the roads and buildings the strip bake is pinned to, plus strip_signals.json, and
writes web/src/city/tiles/street-spots.json. Standard library only. Lamp spacing is
illustrative; signal places are mapped (OSM), their timing and posts illustrative.
"""
import hashlib
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'web/src/city/tiles/street-spots.json'
PINNED = {
    'overture_downtown_roads.geojson': '3869041d54de612f4994713dd59f88267f8efc5de06e7a2a72274e7c42a57310',
    'overture_downtown_buildings.geojson': '8604c6ff15ec3008c552a42ccdc1b2f93899614b573fbd7438f736b1ce252142',
}
# Painted as paths, so a post may stand on them (tile_paving.py).
PATHS = ('footway', 'pedestrian', 'steps', 'cycleway', 'path')
STRIP = (-1000, -11300, 3500, -6500)
R = 6_371_008.8
LON0, LAT0 = -84.3916, 33.7539
DEG = math.radians(1) * R
K = math.cos(math.radians(LAT0))
# City's drawn widths (vignette/world.ts WIDTH).
WIDTH = {'motorway': 13, 'trunk': 14, 'primary': 13, 'secondary': 11, 'tertiary': 9,
         'residential': 7.5, 'unclassified': 7, 'service': 4.5}
LIT = ('trunk', 'primary', 'secondary')
GA400 = 'T Harvey Mathis Parkway'
# Signals are drawn along these roads, busiest crossing first. Weights are rough daily
# volumes in thousands, from docs/plans/buckhead-traffic-people.md.
MAIN = ('Peachtree Road', 'Piedmont Road', 'Lenox Road')
VOLUME = {'Peachtree Road': 37, 'Piedmont Road': 40, 'Lenox Road': 35, 'Roswell Road': 30,
          'West Paces Ferry': 20, 'Sidney Marcus': 18, 'Roxboro Road': 16}


def xz(lon, lat):
    return ((lon - LON0) * DEG * K, -(lat - LAT0) * DEG)


def inside(x, z):
    return STRIP[0] <= x < STRIP[2] and STRIP[1] <= z < STRIP[3]


def rules(value):
    return json.loads(value) if isinstance(value, str) else value or []


def roads(features):
    """One entry per stretch: drawn on the ground, or raised or in a tunnel."""
    for f in sorted(features, key=lambda f: f['properties']['id']):
        p, g = f['properties'], f['geometry']
        if g['type'] != 'LineString' or p['class'] not in WIDTH:
            continue
        line = Line([xz(*c) for c in g['coordinates']])
        off = [r.get('between') or [0, 1] for r in rules(p.get('level_rules')) if r.get('value')]
        off += [r.get('between') or [0, 1] for r in rules(p.get('road_flags'))
                if {'is_tunnel', 'is_bridge'} & set(r.get('values', ()))]
        oneway = 0
        for r in rules(p.get('access_restrictions')):
            when = r.get('when') or {}
            if r.get('access_type') == 'denied' and when.get('heading') and not when.get('mode'):
                oneway = 1 if when['heading'] == 'backward' else -1
        link = p.get('subclass') == 'link'
        yield dict(cls=p['class'], name=p.get('name') or '', link=link, line=line,
                   off=[(a * line.length, b * line.length) for a, b in off], oneway=oneway,
                   width=6.5 if link and p['class'] == 'motorway' else WIDTH[p['class']])


class Line:
    def __init__(self, pts):
        self.pts = pts
        self.cum = [0.0]
        for a, b in zip(pts, pts[1:]):
            self.cum.append(self.cum[-1] + math.dist(a, b))
        self.length = self.cum[-1]

    def at(self, s):
        i = 1
        while i < len(self.pts) - 1 and self.cum[i] < s:
            i += 1
        (ax, az), (bx, bz) = self.pts[i - 1], self.pts[i]
        d = self.cum[i] - self.cum[i - 1] or 1
        t = (s - self.cum[i - 1]) / d
        return ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / d, (bz - az) / d

    def nearest(self, x, z):
        best = (math.inf, 0.0)
        for i in range(1, len(self.pts)):
            (ax, az), (bx, bz) = self.pts[i - 1], self.pts[i]
            dx, dz = bx - ax, bz - az
            t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz or 1)))
            d = math.hypot(ax + dx * t - x, az + dz * t - z)
            if d < best[0]:
                best = (d, self.cum[i - 1] + t * math.sqrt(dx * dx + dz * dz))
        return best


class Grid:
    """Buckets by 50 m cell, so a spot is checked against its neighbours only."""
    def __init__(self):
        self.cells = {}

    def add(self, item, minx, minz, maxx, maxz):
        for i in range(int(minx // 50), int(maxx // 50) + 1):
            for j in range(int(minz // 50), int(maxz // 50) + 1):
                self.cells.setdefault((i, j), []).append(item)

    def at(self, x, z):
        return self.cells.get((int(x // 50), int(z // 50)), ())


def in_ring(x, z, ring):
    hit = False
    for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]):
        if (az > z) != (bz > z) and x < ax + (z - az) / (bz - az) * (bx - ax):
            hit = not hit
    return hit


def seg_distance(x, z, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz or 1)))
    return math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)


def blockers(ways, rings):
    treads, blocks = Grid(), Grid()
    for road in ways:
        half = road['width'] / 2 + .3
        # Every stretch: the paint draws raised and tunnelled roads on the ground too.
        for a, b in zip(road['line'].pts, road['line'].pts[1:]):
            treads.add((a, b, half), min(a[0], b[0]) - half, min(a[1], b[1]) - half,
                       max(a[0], b[0]) + half, max(a[1], b[1]) + half)
    for ring in rings:
        xs, zs = [p[0] for p in ring], [p[1] for p in ring]
        blocks.add(ring, min(xs), min(zs), max(xs), max(zs))

    def clear(x, z):
        return (inside(x, z) and not any(seg_distance(x, z, a, b) < half for a, b, half in treads.at(x, z))
                and not any(in_ring(x, z, ring) for ring in blocks.at(x, z)))
    return clear


# Roads a post keeps well back from unless it stands on their own kerb: junction corners,
# splitter islands and medians are too narrow to read as anything but road.
CARRIAGEWAYS = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified')


# Places where the rules pass but a render shows a post in the road: (x, z, radius).
KEEP_OUT = (
    (2740, -10723, 6),  # the painted splitter island at Peachtree and Lenox
)


def kerbside(ways):
    """kerb(x, z, road, margin): no carriageway edge within margin metres, bar the road the
    post stands beside and the straight pieces it runs on into."""
    carriageways = [r for r in ways if r['cls'] in CARRIAGEWAYS]
    grid, ends, own = Grid(), {}, {}
    for road in carriageways:
        reach = road['width'] / 2 + 5
        for a, b in zip(road['line'].pts, road['line'].pts[1:]):
            grid.add((a, b, road['width'] / 2, id(road)), min(a[0], b[0]) - reach, min(a[1], b[1]) - reach,
                     max(a[0], b[0]) + reach, max(a[1], b[1]) + reach)
        for at in (0, -1):
            u, v = road['line'].pts[at]
            ends.setdefault((round(u), round(v)), []).append((road, at))

    def onward(road):
        """Pieces that carry straight on from either end, three deep."""
        if id(road) not in own:
            found, edge = {id(road)}, [road]
            for _ in range(3):
                nexts = []
                for piece in edge:
                    for at, sign in ((0, -1), (-1, 1)):
                        u, v = piece['line'].pts[at]
                        *_, dx, dz = piece['line'].at(0 if at == 0 else piece['line'].length)
                        for other, end in ends.get((round(u), round(v)), ()):
                            if id(other) in found:
                                continue
                            *_, p, q = other['line'].at(0 if end == 0 else other['line'].length)
                            if (p * dx + q * dz) * sign * (1 if end == 0 else -1) > .87:
                                found.add(id(other))
                                nexts.append(other)
                edge = nexts
            own[id(road)] = found
        return own[id(road)]

    def open_behind(x, z):
        """A splitter island or a median has road on opposite sides: a kerb leaves at least
        a third of the compass clear for 8 m."""
        hit = []
        for k in range(16):
            u, v = math.cos(k * math.tau / 16), math.sin(k * math.tau / 16)
            hit.append(any(seg_distance(x + u * r, z + v * r, a, b) < half
                           for r in (2, 4, 6, 8) for a, b, half, _ in grid.at(x + u * r, z + v * r)))
        return any(not any(hit[(k + i) % 16] for i in range(5)) for k in range(16))

    def kerb(x, z, road, margin):
        mine = onward(road)
        return not any(math.hypot(x - u, z - v) < r for u, v, r in KEEP_OUT) and open_behind(x, z) and not any(key not in mine and seg_distance(x, z, a, b) - half < margin
                       for a, b, half, key in grid.at(x, z))
    return kerb


def heading(dx, dz):
    """Rotation about +y that turns local +z along (dx, dz), in whole degrees."""
    return round(math.degrees(math.atan2(dx, dz))) % 360


def other_treads(features):
    """Classes without a City width (Overture 'unknown' and such): the strip paint
    still draws them 4 m wide, so no post may stand on them."""
    for f in features:
        p, g = f['properties'], f['geometry']
        if g['type'] == 'LineString' and p['class'] not in WIDTH and p['class'] not in PATHS:
            yield dict(line=Line([xz(*c) for c in g['coordinates']]), width=4)


def lamps(ways, clear, kerb=lambda *_: True):
    """Midtown's rule: streets every 28 m on alternating sides. GA 400 every 50 m on the
    outer shoulder of each carriageway, because MARTA runs in its median."""
    ga = [r for r in ways if r['cls'] == 'motorway' and r['name'] == GA400 and not r['link']]
    spots, taken = [], Grid()

    def free(x, z):
        return not any(math.hypot(x - u, z - v) < 14 for u, v in taken.at(x, z))

    for road in ways:
        highway = road in ga
        if road['link'] or not (highway or road['cls'] in LIT):
            continue
        offset, side, s = road['width'] / 2 + 2.6, 1, 12.0
        while s < road['line'].length:
            x, z, dx, dz = road['line'].at(s)
            on_ground = not any(a <= s <= b for a, b in road['off'])
            s += 50 if highway else 28
            # The far kerb when this side is a median or a corner.
            sides = (side, -side)
            side = -side
            if not on_ground:
                continue
            if highway:
                others = [o for o in ga if o is not road]

                def median(k):
                    px, pz = x - dz * offset * k, z + dx * offset * k
                    return min((o['line'].nearest(px, pz)[0] for o in others), default=0)
                sides = (max((1, -1), key=median),)
            for k in sides:
                px, pz = x - dz * offset * k, z + dx * offset * k
                if not clear(px, pz) or not kerb(px, pz, road, 4) or not free(px, pz):
                    continue
                taken.add((px, pz), px - 14, pz - 14, px + 14, pz + 14)
                spots.append([round(px, 1), round(pz, 1), heading(dz * k, -dx * k)])
                break
    return spots


def cluster(points, radius=25):
    groups = []
    for x, z in points:
        for g in groups:
            if math.hypot(g[0] / g[2] - x, g[1] / g[2] - z) <= radius:
                g[0] += x
                g[1] += z
                g[2] += 1
                break
        else:
            groups.append([x, z, 1])
    return [(g[0] / g[2], g[1] / g[2]) for g in groups]


def named(name):
    return next((k for k in VOLUME if name.startswith(k)), None)


def approach(streets, road, s, direction, back):
    """The point `back` metres before chainage s for travel in `direction`, carried onto
    the straightest connected piece when this one ends first: OSM and Overture split
    roads at junctions. Returns (road, s, direction), or None at a dead end."""
    for _ in range(8):
        target = s - direction * back
        if 0 <= target <= road['line'].length:
            return road, target, direction
        end = 0 if target < 0 else road['line'].length
        back -= abs(s - end)
        tip = road['line'].pts[0 if target < 0 else -1]
        *_, dx, dz = road['line'].at(end)
        best = None
        for other in streets:
            if other is road:
                continue
            for index, at in ((0, 0), (-1, other['line'].length)):
                if math.dist(other['line'].pts[index], tip) > .5:
                    continue
                # Travel on the next piece runs toward the shared tip.
                onward = -1 if index == 0 else 1
                if other['oneway'] and other['oneway'] != onward:
                    continue
                *_, u, v = other['line'].at(at)
                straight = (u * dx + v * dz) * onward * direction
                if straight > .5 and (best is None or straight > best[0]):
                    best = (straight, other, at, onward)
        if best is None:
            return None
        _, road, s, direction = best


def signals(ways, clear, points, kerb=lambda *_: True):
    """One head per approach arm of each mapped controller on the three main roads.
    Axis 0 is the busiest road and arms within 45 degrees of it; the rest are axis 1."""
    streets = [r for r in ways if r['cls'] in (*LIT, 'tertiary') and not r['link']]
    out = []
    for cx, cz in cluster(points):
        if not inside(cx, cz):
            continue
        near = [(r, r['line'].nearest(cx, cz)) for r in streets]
        near = [(r, s) for r, (d, s) in near if d <= 20]
        names = {named(r['name']) for r, _ in near} - {None}
        if not names.intersection(MAIN):
            continue
        arms = []
        for piece, at in sorted(near, key=lambda e: (-VOLUME.get(named(e[0]['name']), 0), e[0]['name'])):
            # An arm on either side of the junction; travel is toward the controller.
            for travel in (1, -1):
                if piece['oneway'] and piece['oneway'] != travel:
                    continue
                stops = []
                # Further back, or nearer, when the first stop has no kerb to stand on.
                for setback in (14, 18, 24, 30, 10):
                    found = approach(streets, piece, at, travel, setback)
                    if not found:
                        continue
                    road, back, direction = found
                    if any(a <= back <= b for a, b in road['off']):
                        continue
                    x, z, dx, dz = road['line'].at(back)
                    stops.append((x, z, dx * direction, dz * direction, road))
                if not stops:
                    continue
                x, z, dx, dz, _ = stops[0]
                if any(dx * u + dz * v > .87 and math.hypot(x - ax, z - az) < 8
                       for (ax, az, u, v, _), *_ in arms):
                    continue
                arms.append(stops)
        if not arms:
            continue
        rx, rz = arms[0][0][2], arms[0][0][3]
        heads = []
        for stops in arms:
            # On the approach's right, beyond the kerb, facing the oncoming driver.
            for x, z, dx, dz, road, extra in ((*stop, extra) for stop in stops for extra in (2.0, 3.0)):
                offset = road['width'] / 2 + extra
                px, pz = x - dz * offset, z + dx * offset
                if clear(px, pz) and kerb(px, pz, road, 2.5):
                    heads.append([round(px, 1), round(pz, 1), heading(-dx, -dz),
                                  0 if abs(dx * rx + dz * rz) >= math.cos(math.pi / 4) else 1])
                    break
        if heads:
            out.append(dict(volume=sum(VOLUME[n] for n in names), key=f'{round(cx)},{round(cz)}',
                            at=(cx, cz), heads=heads))
    out.sort(key=lambda c: (-c['volume'], c['key']))
    return one_head_each(out)


def one_head_each(controllers):
    """Two controllers, or two arms, can reach the same corner. The nearer controller keeps the
    head (then the key): one post within 6 m, so no spot shows two phases."""
    claims = sorted((math.dist(c['at'], h[:2]), c['key'], n, i) for n, c in enumerate(controllers)
                    for i, h in enumerate(c['heads']))
    kept, won = [], set()
    for _, _, n, i in claims:
        spot = controllers[n]['heads'][i][:2]
        if not any(math.dist(spot, other) < 6 for other in kept):
            kept.append(spot)
            won.add((n, i))
    result = [dict(key=c['key'], heads=[h for i, h in enumerate(c['heads']) if (n, i) in won][:4])
              for n, c in enumerate(controllers)]
    return [c for c in result if c['heads']]


def build(features, rings, points, lid):
    ways = list(roads(features))
    clear = blockers([*ways, *other_treads(features)], [*rings, lid])
    kerb = kerbside(ways)
    heads = signals(ways, clear, points, kerb)
    posts = [h for c in heads for h in c['heads']]
    return dict(about='Buckhead street lamp and signal spots: [x, z, heading degrees(, signal axis)]. '
                      'Generated by pipeline/scripts/strip_street_spots.py. Lamps illustrative; signal '
                      'places from OpenStreetMap (ODbL), posts and timing illustrative.',
                lamps=lamps(ways, lambda x, z: clear(x, z) and all(math.dist((x, z), h[:2]) > 4 for h in posts), kerb),
                signals=heads)


def main(raw):
    files = {}
    for name, sha in PINNED.items():
        data = (Path(raw) / name).read_bytes()
        if hashlib.sha256(data).hexdigest() != sha:
            raise ValueError(f'{name} is not the pinned strip input')
        files[name] = json.loads(data)['features']
    rings = []
    for f in files['overture_downtown_buildings.geojson']:
        g = f['geometry']
        if g['type'] == 'Polygon':
            ring = [xz(*c) for c in g['coordinates'][0]]
            if any(inside(*p) for p in ring):
                rings.append(ring)
    points = [xz(lon, lat) for lat, lon, _ in json.loads((HERE / 'strip_signals.json').read_text())['points']]
    lid = [tuple(p) for p in json.loads((HERE / 'tile_lid.json').read_text())['ring']]
    spots = build(files['overture_downtown_roads.geojson'], rings, points, lid)
    OUT.write_text(json.dumps(spots, separators=(',', ':')) + '\n')
    heads = sum(len(c['heads']) for c in spots['signals'])
    print(f"{len(spots['lamps'])} lamps, {len(spots['signals'])} signal controllers, {heads} heads")


if __name__ == '__main__':
    main(sys.argv[1])
