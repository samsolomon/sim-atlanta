"""Street lamp and signal spots for the Buckhead strip (runtime, no strip bake).

    python3 pipeline/scripts/strip_street_spots.py <raw dir with the pinned strip Overture files>

Reads the roads and buildings the strip bake is pinned to, plus strip_signals.json, and
writes web/src/city/tiles/street-spots.json. Seating lamps on decks and banks needs the City Python
(numpy, scipy, shapely). Lamp spacing is illustrative; signal places are mapped (OSM), their timing and posts illustrative.
"""
import gzip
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
DATUM = 323.8                      # City's zero in NAVD88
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
        mine = onward(road) if road else set()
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


def surfaces():
    """What is drawn over the terrain where a lamp may stand, City metres: the street decks as drawn
    (decks.py rounds their corners and runs them onto the banks) and the tops of GA 400's wall banks."""
    sys.path.insert(0, str(HERE.parent / 'prototypes/ga400'))
    import decks
    import shapely as sh
    out = []
    for d in decks.load():
        walks = sh.union_all([sh.Polygon(w) for w in d.walks])

        def tread(x, z, d=d, walks=walks):     # the deck's tread, and a sidewalk's kerb only on a sidewalk
            kerb = decks.KERB if walks.intersects(sh.Point(x, z)) else 0
            return float(d.level(x, z)) - DATUM + decks.LIFT + kerb
        out.append((d.shape, tread, True))
    for key, part in json.loads(gzip.decompress((HERE.parent / 'prototypes/ga400/mainline.json.gz').read_bytes())).items():
        col, row = map(int, key.split('/')[1:])
        # The pack's units: 1/40 m from 300 m outside the square and 100 m below City's zero.
        left, top, v = 2200 + 800 * (col - 41) - 300, -8100 + 800 * (row - 30) - 300, part.get('bank', [])
        for k in range(0, len(v), 9):
            (ax, ay, az), (bx, by, bz), (cx, cy, cz) = [(left + v[k+n] / 40, v[k+n+1] / 40 - 100, top + v[k+n+2] / 40)
                                                        for n in (0, 3, 6)]
            area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
            if not area:
                continue
            def level(x, z, a=(ax, ay, az), e=(bx - ax, by - ay, bz - az), f=(cx - ax, cy - ay, cz - az), area=area):
                u = ((x - a[0]) * f[2] - f[0] * (z - a[2])) / area
                w = (e[0] * (z - a[2]) - (x - a[0]) * e[2]) / area
                return a[1] + u * e[1] + w * f[1]
            out.append((sh.Polygon([(ax, az), (bx, bz), (cx, cz)]), level, False))
    return out


def seated(spot, drawn):
    """A lamp on a deck or a wall bank carries that surface's height as a fourth value: its post
    stands there, not on the terrain below (web/src/city/tiles/street-lamps.ts)."""
    import shapely as sh
    x, z = spot[:2]
    point = sh.Point(x, z)
    tops = [level(x, z) for shape, level, _ in drawn if shape.distance(point) < 1e-6]
    return [*spot[:3], round(max(tops), 2)] if tops else spot[:3]


def inbound(ways, cx, cz, ax, az):
    """Whether a road runs out from the crossing along (ax, az) and lets traffic drive back.
    A divided street's other carriageway counts: same name, parallel, within 25 m."""
    for out_m in (28, 40):
        x, z = cx + ax * out_m, cz + az * out_m
        names = {r['name'] for r in ways if r['line'].nearest(x, z)[0] <= r['width'] / 2 + 4}
        for r in ways:
            away, at = r['line'].nearest(x, z)
            if r['name'] not in names or away > (25 if r['name'] else r['width'] / 2 + 4):
                continue
            _, _, dx, dz = r['line'].at(at)
            along = dx * ax + dz * az
            if abs(along) > .6 and (not r['oneway'] or r['oneway'] * along < 0):
                return True
    return False


def crossing_arms(ways, cx, cz, mx, mz):
    """The two arms of the crossing street, a quarter turn on from the busiest road (mx, mz) and
    back again. Neither need be square to it, nor in line with the other: each is where the biggest
    road on that side stands 30 m from the crossing, 37 degrees or more off (mx, mz).
    A side with no road keeps the square direction."""
    found = {1: [], -1: []}
    # A street is mapped in short pieces: take every piece of the names that reach the crossing.
    names = {r['name'] for r in ways if r['line'].nearest(cx, cz)[0] <= 35}
    for r in ways:
        if r['name'] not in names:
            continue
        for metres in range(0, int(r['line'].cum[-1]) + 1, 2):
            x, z, rx, rz = r['line'].at(metres)
            far = math.hypot(x - cx, z - cz)
            if not 28 <= far <= 32:
                continue
            dx, dz = (x - cx) / far, (z - cz) / far
            along = dx * mx + dz * mz
            # An arm runs away from the crossing: a parallel carriageway passing it does not.
            if abs(along) < .8 and abs(rx * dx + rz * dz) >= .8:
                side = 1 if -mz * dx + mx * dz > 0 else -1
                found[side].append((-VOLUME.get(named(r['name']), 0), abs(far - 30), abs(along), dx, dz))
    return [min(found[side])[3:] if found[side] else (-side * mz, side * mx) for side in (1, -1)]


def signals(ways, clear, points, kerb=lambda *_: True):
    """One head per corner of each crossing on the three main roads: a junction's controllers
    are one crossing with one clock. Each head stands on the near right of one approach and
    faces it. Axis 0 is the busiest road, axis 1 the crossing street, so they alternate."""
    streets = [r for r in ways if r['cls'] in (*LIT, 'tertiary') and not r['link']]
    sides = [r for r in ways if r['cls'] in CARRIAGEWAYS and not r['link']]
    out = []
    for cx, cz in cluster(points, 45):
        if not inside(cx, cz):
            continue
        near = [(r, r['line'].nearest(cx, cz)) for r in streets]
        near = [(r, at) for r, (d, at) in near if d <= 35]
        names = {named(r['name']) for r, _ in near} - {None}
        if not names.intersection(MAIN):
            continue
        busiest, at = min(near, key=lambda e: (-VOLUME.get(named(e[0]['name']), 0), e[0]['line'].nearest(cx, cz)[0]))
        *_, mx, mz = busiest['line'].at(at)
        left, right = crossing_arms(sides, cx, cz, mx, mz)
        heads = []
        # The arms leaving the crossing in turn: the busiest road and the crossing one alternate.
        for k, (ax, az) in enumerate(((mx, mz), left, (-mx, -mz), right)):
            if not inbound(sides, cx, cz, ax, az):
                continue
            # Traffic arrives along -a, so its right-hand corner lies along (az, -ax).
            corner = sorted(((back + side, back, side) for back in range(6, 40, 2) for side in range(4, 34, 2)))
            for _, back, side in corner:
                px, pz = cx + ax * back + az * side, cz + az * back - ax * side
                if clear(px, pz) and kerb(px, pz, None, 1.5) and all(math.dist((px, pz), h[:2]) >= 10 for h in heads):
                    heads.append([round(px, 1), round(pz, 1), heading(ax, az), k % 2])
                    break
        if heads:
            out.append(dict(volume=sum(VOLUME[n] for n in names), key=f'{round(cx)},{round(cz)}',
                            at=(cx, cz), heads=heads))
    out.sort(key=lambda c: (-c['volume'], c['key']))
    return one_head_each(out)


def one_head_each(controllers):
    """Neighbouring crossings can reach the same stop line. The nearer keeps the head (then the
    key): no two posts within 6 m, or within 20 m facing the same way, so one approach shows
    one phase."""
    claims = sorted((math.dist(c['at'], h[:2]), c['key'], n, i) for n, c in enumerate(controllers)
                    for i, h in enumerate(c['heads']))
    kept, won = [], set()
    for _, _, n, i in claims:
        spot = controllers[n]['heads'][i]
        if not any(math.dist(spot[:2], other[:2]) < 6 or (math.dist(spot[:2], other[:2]) < 20
                   and abs((spot[2] - other[2] + 180) % 360 - 180) < 45) for other in kept):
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
    drawn = surfaces()
    return dict(about='Buckhead street lamp and signal spots: [x, z, heading degrees(, signal axis)]. '
                      'Generated by pipeline/scripts/strip_street_spots.py. Lamps illustrative; signal '
                      'places from OpenStreetMap (ODbL), posts and timing illustrative.',
                lamps=[seated(spot, drawn) for spot in lamps(ways, lambda x, z: clear(x, z) and all(math.dist((x, z), h[:2]) > 4 for h in posts), kerb)],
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
