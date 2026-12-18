"""The Gulch deck as a built slab (docs/plans/gulch-deck-slab.md). The ground stays as drawn; this
writes the deck's footprint, its level, the street ramps and the lawns to web/src/city/fixtures/gulch-slab.json.

Footprint and heights: the 2018 USGS lidar surface per ground node (lost_deck.py scan) where it
stands over MIN_LIFT_M above the bare earth, below the roof bound, inside the hand boundary, minus
large buildings. Lawn: USDA NAIP aerial imagery (public domain, 2023-10-08, 0.6 m, four bands;
USGS service in NAIP_URL), vegetation index over NDVI_LAWN, paths bridged and only the patches in LAWNS kept. The image is downloaded to
data/raw/gulch-slab and never committed. Lawn is an inference from that index.

usage: python3 pipeline/scripts/gulch_slab.py   (needs data/raw/lost-deck/surface.npz)"""
import io, json, math, urllib.parse, urllib.request
from pathlib import Path
import numpy as np
from scipy import ndimage
import contourpy
from matplotlib.path import Path as MP
from PIL import Image
from shapely.geometry import Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[2]
B = ROOT / 'web/public/data/scene/downtown'
RAW = ROOT / 'data/raw/gulch-slab'
OUT = ROOT / 'web/src/city/fixtures/gulch-slab.json'
NAIP_URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer'
NAIP_ID, NAIP_DATE, NDVI_LAWN = 41283, '2023-10-08', 0.07
# Metres over the bare earth that make a deck, and the roof bound on the scene datum.
MIN_LIFT_M, DECK_TOP_M, BIG_BUILDING_M2 = 4.0, 8.0, 600
# The Congress Center's two south entrances (x0, x1, z0, z1): paving at the forecourt's level right
# up to the doors. The scan reads their steel canopies there, and the mapped footprint covers them.
FRONTS = ((-552, -455, -545, -496), (-718, -660, -512, -486))
# The hand boundary of the real precinct (scene x, z), from the earlier lost-deck work.
BOUNDARY = ((-745, -600), (-190, -600), (-190, -415), (-230, -380), (-266, -348), (-309, -314), (-353, -284),
            (-420, -266), (-465, -242), (-523, -207), (-532, -167), (-570, -138), (-612, -158), (-625, -206),
            (-678, -222), (-699, -185), (-715, -113), (-776, -108), (-860, -108), (-860, -500), (-761, -512), (-745, -575))
# Centennial Olympic Park Dr's junction stays as r28 draws it (Sam preferred it): the slab stops
# short of its decks within this radius, 18 m from a street's centre and 6 m from a footway's.
JUNCTION, JUNCTION_RADIUS_M = (-593.5, -175.4), 120
X0, X1, Z0_, Z1 = -860, -200, -600, -90
# Lawns kept of the index's patches, one point in each, checked against the aerial. The other
# patches are tree crowns over paving, parking planters and banks.
LAWNS = ((-667, -446), (-636, -445), (-592, -444), (-560, -443), (-660, -390), (-645, -280), (-610, -260))
# The deck's level: the State Farm Arena plinth, the base of its ATLANTA sign
# (web/src/city/state-farm-arena.ts: the ground at (-515, -323) plus 10.5). Sam, 2026-12-03.
DECK_Y = -1.6
# The street past the arena, by hand: straight sides, part of the deck. SOUTH is the raster outline
# it replaces (the street and everything south of it); it starts 0.2 m inside STREET, so the two
# overlap there: edge to edge, rounding left pinholes.
STREET = ((-502.9, -259.0), (-362.9, -317.0), (-236.3, -411.7), (-218.9, -388.4), (-353.6, -294.5), (-493.6, -236.5))
SOUTH = ((-514.0, -254.4), (-502.8, -258.8), (-362.7, -316.7), (-236.1, -411.4), (-150, -480), (-150, -200), (-500, -150))
# The track well by the Omni, closed over: the tracks run under the deck and come out of its south
# face, north of r28's street over them (Sam, 2026-12-03). The 2023 aerial shows the real cut open.
WELL = ((-592.0, -228.5), (-587.0, -271.5), (-599.0, -289.5), (-587.5, -305.0), (-553.5, -307.0), (-548.0, -301.5),
        (-550.0, -269.5), (-541.5, -248.0), (-545.5, -238.0), (-557.0, -230.5), (-571.0, -219.0), (-581.0, -217.5))
# State Farm Arena's outline: its plinth ledge stands at DECK_Y, so the deck stops 10 cm inside the
# wall instead of lying over it.
ARENA_ID = '274e7277-5fe9-4a57-9e5c-01a6e6458c8a'
# The street's two ramps down to r28's own deck, ring order: top, bottom, bottom, top. The top edge
# lies 0.2 m inside STREET; the bottom meets the smoothed deck just below its tread. A ramp is
# that deck's width (10.4 m) all along: wider, the railings of the footway decks beside it came
# up through its low end.
RAMPS = (
    (((-500.0, -252.7), (-544.3, -231.1), (-539.7, -221.7), (-496.1, -243.0)), -2.56),   # toward COP Dr
    (((-230.9, -404.1), (-194.8, -436.7), (-187.8, -428.9), (-224.7, -395.8)), -4.80),   # to grade, east
)
# Andrew Young Blvd leaves the deck twice, each as a chain of ramp pieces along the way:
# (centre line from the deck outwards, width, height at the far end).
ROAD_RAMPS = (
    # East: r28 lays the street on the low ground, which rises to meet it here (about 2%); wide
    # enough for the street and its sidewalks.
    (((-446.0, -452.4), (-425.0, -454.0), (-414.0, -456.0), (-395.0, -461.0), (-390.5, -463.0)), 15.0, -2.85),
    # The original south leg fixes the cut in the plaza. Only its plan is used.
    (((-696.5, -285.8), (-690.0, -269.1), (-682.4, -257.5), (-669.4, -242.2), (-651.5, -225.4), (-643.3, -218.5),
      (-622.3, -199.8), (-605.2, -186.0), (-601.3, -182.5)), 10.4, DECK_Y),
)
# The flat plaza cut above stays fixed. Widen only the departing strip
# toward NBI 12104740's sidewalk envelope. End on the two mapped corners
# of the arena crossing, not on the old near-ground proxy below it.
# Scene heights in metres, fitted between the slab and the 2018 scan.
ARENA_ROWS = (
    ((-701.3, -283.9), (-691.7, -287.7), -1.6),
    ((-700.8, -263.5), (-679.2, -274.7), -1.1),
    ((-692.7, -249.9), (-672.1, -265.1), -0.7),
    ((-678.7, -233.4), (-660.1, -251.0), -0.1),
    ((-660.1, -215.9), (-642.9, -234.9), 0.6),
    ((-651.7, -208.8), (-634.9, -228.2), 0.9),
    ((-630.6, -190.0), (-614.0, -209.6), 1.3),
    ((-612.5, -177.6), (-597.6, -195.8), 1.65),
)
GROUND_CLEAR_M = 0.05


def ramp_chain(line, width, foot):
    """The pieces of a road ramp as (ring, [top, foot]), mitred, falling evenly along the line."""
    pts = np.array(line); steps = np.diff(pts, axis=0); lengths = np.hypot(*steps.T)
    units = steps / lengths[:, None]; normals = np.stack([-units[:, 1], units[:, 0]], 1)
    sides = [normals[0]]
    for a, c in zip(normals, normals[1:]):
        sides.append((a + c) / (1 + a @ c))
    sides.append(normals[-1])
    at = np.concatenate([[0], np.cumsum(lengths)]) / lengths.sum()
    heights = [round(float(DECK_Y + (foot - DECK_Y) * t), 2) for t in at]
    left, right = ([[round(float(v), 1) for v in p + side * s * width / 2] for p, side in zip(pts, sides)] for s in (1, -1))
    return [((left[i], left[i + 1], right[i + 1], right[i]), heights[i:i + 2]) for i in range(len(line) - 1)]

def state_farm_ramp(slabs):
    """OSM 1545451832 and 562444412, down to the north edge of the arena approach.
    The two ways share a node at (-530.55, -232.83), so the drive must meet
    Centennial Olympic Park Drive at grade. Give the 4 m service road its own
    deck with estimated 2.2 m shoulders. Match each corner to its own grade.
    """
    (a, b, c, d), foot = RAMPS[0]

    def join(x, a, b, lap):
        t = (x - a[0]) / (b[0] - a[0])
        # Lap the receiving ramp by 20 cm against rounding cracks.
        return [x, round(a[1] + t * (b[1] - a[1]) + lap, 1)], round(DECK_Y + t * (foot - DECK_Y), 2)

    west, yw = join(-535.2, a, b, 0.2)
    east, ye = join(-526.8, a, b, 0.2)
    ring = [[-534.2, -286.0], west, east, [-525.8, -286.0]]
    slot = Polygon([[-534.2, -285.8], west, east, [-525.8, -285.8]])
    for level in slabs:
        if level.get('street'):
            continue
        outer, *holes = level['rings']
        deck = Polygon(outer, holes)
        if deck.intersects(slot):
            cut, = rings_of(deck.difference(slot), DECK_Y)
            level['rings'] = cut['rings']
    slabs.append({'y': DECK_Y, 'ys': [DECK_Y, yw, ye, DECK_Y], 'street': True, 'road': True, 'rings': [ring]})

    # OSM 586620630 continues south across the junction. Taper to the 4 m
    # service bridge at z = -124 (Low -9.42, High -9.38). The smoothed
    # arena street lifts the junction, so run 16 m farther to stay below 8% grade.
    west, yw = join(-534.7, d, c, -0.2)
    east, ye = join(-526.3, d, c, -0.2)
    # Keep the concrete margins and parapets past the junction. Narrow
    # over the last 24 m only, as the approach meets the old bridge.
    left, right = [-532.3, -148.0], [-524.7, -148.0]
    slabs.append({'y': yw, 'ys': [yw, -7.68, -7.68, ye], 'street': True, 'road': True,
                  'rings': [[west, left, right, east]]})
    slabs.append({'y': -7.68, 'ys': [-7.68, -9.44, -9.44, -7.68], 'street': True, 'road': True,
                  'rings': [[left, [-529.8, -124.0], [-525.8, -124.0], right]]})


def lonlat(x, z, m):
    h = m['horizontal']; k = math.cos(math.radians(h['originLat']))
    return h['originLon'] + math.degrees(x / (h['radiusM'] * k)), h['originLat'] - math.degrees(z / h['radiusM'])


def naip(m):
    """(red, near infrared) on the 1 m raster, rows z, columns x."""
    path = RAW / 'naip2023.tif'
    (w, n), (e, s) = lonlat(X0, Z0_, m), lonlat(X1, Z1, m)
    if not path.exists():
        RAW.mkdir(parents=True, exist_ok=True)
        q = urllib.parse.urlencode({'bbox': f'{w:.7f},{s:.7f},{e:.7f},{n:.7f}', 'bboxSR': 4326, 'imageSR': 4326, 'size': '1100,850',
                                    'format': 'tiff', 'pixelType': 'U8', 'bandIds': '0,1,2,3', 'f': 'image',
                                    'mosaicRule': json.dumps({'mosaicMethod': 'esriMosaicLockRaster', 'lockRasterIds': [NAIP_ID]})})
        req = urllib.request.Request(f'{NAIP_URL}/exportImage?{q}', headers={'User-Agent': 'sim-atlanta-data/1.0'})
        path.write_bytes(urllib.request.urlopen(req, timeout=120).read())
    a = np.asarray(Image.open(path), float)
    xs, zs = np.arange(X0, X1) + .5, np.arange(Z0_, Z1) + .5
    X, Z = np.meshgrid(xs, zs)
    col = (X - X0) / (X1 - X0) * a.shape[1] - .5; row = (Z - Z0_) / (Z1 - Z0_) * a.shape[0] - .5
    return tuple(ndimage.map_coordinates(a[:, :, i], [row, col], order=1, mode='nearest') for i in (0, 3))


def simplify(pts, tol):
    keep = np.zeros(len(pts), bool); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, c = stack.pop()
        if c <= a + 1: continue
        d = pts[c] - pts[a]; l = np.hypot(*d)
        dist = np.hypot(*(pts[a + 1:c] - pts[a]).T) if l < 1e-6 else np.abs((pts[a + 1:c, 0] - pts[a, 0]) * d[1] - (pts[a + 1:c, 1] - pts[a, 1]) * d[0]) / l
        k = int(np.argmax(dist))
        if dist[k] > tol: keep[a + 1 + k] = True; stack += [(a, a + 1 + k), (a + 1 + k, c)]
    return pts[keep]


def polygons(mask, xs, zs, tol, min_m2):
    """Polygons with holes ([outer, hole, ...]) of a 1 m mask, simplified."""
    gen = contourpy.contour_generator(xs, zs, mask.astype(float), fill_type='OuterOffset')
    points, offsets = gen.filled(0.5, 2)
    area = lambda r: abs(np.dot(r[:, 0], np.roll(r[:, 1], 1)) - np.dot(r[:, 1], np.roll(r[:, 0], 1))) / 2
    out = []
    for pts, off in zip(points, offsets):
        rings = [simplify(pts[a:c], tol)[:-1] for a, c in zip(off[:-1], off[1:])]
        if not rings or len(rings[0]) < 3 or area(rings[0]) < min_m2: continue
        rings = [rings[0]] + [r for r in rings[1:] if len(r) >= 3 and area(r) >= min_m2 / 2]
        out.append([[[round(float(a), 1), round(float(c), 1)] for a, c in r] for r in rings])
    return out


def rings_of(geom, y, street=False):
    """Slab entries of a shapely (multi)polygon, slivers dropped."""
    out = []
    for g in getattr(geom, 'geoms', [geom]):
        if g.area < 100 or g.area / g.length < 3: continue  # slivers left by the street cut
        rings = [g.exterior] + [i for i in g.interiors if Polygon(i).area >= 50]
        out.append({'y': y, **({'street': True} if street else {}),
                    'rings': [[[round(a, 1), round(c, 1)] for a, c in list(r.coords)[:-1]] for r in rings]})
    return out


def main():
    m = json.load(open(B / 'ground.json')); b = m['bounds']; Z0 = m['vertical']['sceneZeroNavd88M']
    dem = np.frombuffer(open(B / 'ground.i16', 'rb').read(), dtype='<i2').reshape(m['rows'], m['cols']) * m['scaleM'] - Z0
    surf = np.load(ROOT / 'data/raw/lost-deck/surface.npz')['surf']
    deck5 = np.isfinite(surf) & (surf - dem > MIN_LIFT_M) & (surf <= DECK_TOP_M)
    xs, zs = np.arange(X0, X1) + .5, np.arange(Z0_, Z1) + .5
    X, Z = np.meshgrid(xs, zs); P = np.stack([X.ravel(), Z.ravel()], 1)
    at5 = [(Z - b['minZ']) / 5, (X - b['minX']) / 5]
    field = ndimage.map_coordinates(ndimage.gaussian_filter(deck5.astype(float), 0.7), at5, order=1)
    mask = (field > 0.45) & MP(np.array(BOUNDARY)).contains_points(P).reshape(X.shape)
    v = json.load(open(B / 'vignette.json'))
    # One closed deck: heal the scan's gaps, then take the piece with the plaza in it.
    mask = ndimage.binary_closing(mask, iterations=4)
    for bd in v['buildings']:
        r = bd.get('rings')
        if not r or len(r[0]) < 3: continue
        ring = np.array(r[0]); lo, hi = ring.min(0), ring.max(0)
        if hi[0] < X0 or lo[0] > X1 or hi[1] < Z0_ or lo[1] > Z1: continue
        x, y = ring[:, 0], ring[:, 1]
        if abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2 <= BIG_BUILDING_M2: continue
        mask &= ~MP(ring).contains_points(P).reshape(X.shape)
    for r in v['terrainTransport']['roads']:
        if r['kind'] != 'bridge' or r['cls'] not in ('tertiary', 'footway'): continue
        if not any(math.dist(p, JUNCTION) < 25 for p in r['pts']): continue
        for (ax, az), (cx, cz) in zip(r['pts'], r['pts'][1:]):
            dx, dz = cx - ax, cz - az; t = np.clip(((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz or 1), 0, 1)
            near = np.hypot(ax + t * dx - X, az + t * dz - Z) < (18 if r['cls'] == 'tertiary' else 6)
            mask &= ~(near & (np.hypot(X - JUNCTION[0], Z - JUNCTION[1]) < JUNCTION_RADIUS_M))
    # The freight's open cuts stay open: 8 m either side of a ground track that the scan left low.
    low = ndimage.map_coordinates((np.isfinite(surf) & (surf - dem <= MIN_LIFT_M)).astype(float), at5, order=1) > 0.5
    for r in v['terrainTransport']['rail']:
        if r['kind'] != 'ground': continue
        for (ax, az), (cx, cz) in zip(r['pts'], r['pts'][1:]):
            dx, dz = cx - ax, cz - az; t = np.clip(((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz or 1), 0, 1)
            mask &= ~((np.hypot(ax + t * dx - X, az + t * dz - Z) < 8) & low)
    front = np.zeros(X.shape, bool)
    for x0, x1, z0, z1 in FRONTS: front |= (X >= x0) & (X <= x1) & (Z >= z0) & (Z <= z1)
    mask = ndimage.binary_opening(mask | front, iterations=3)
    lab, _ = ndimage.label(mask)
    mask = lab == lab[int(-380 - Z0_), int(-620 - X0)]
    # One flat deck (a second level put an inked step line across the paving), with the arena
    # street and its ramps.
    shape = unary_union([Polygon(r[0], r[1:]).buffer(0) for r in polygons(ndimage.binary_opening(mask, iterations=5), xs, zs, 4.5, 400)])
    chains = [ramp_chain(*c) for c in ROAD_RAMPS]
    # The deck is cut for each road ramp from 0.2 m along it, so the two overlap at its top.
    cuts = []
    for (line, width, _), chain in zip(ROAD_RAMPS, chains):
        a, c = np.array(line[0]), np.array(line[1]); u = (c - a) / math.dist(a, c); n = np.array((-u[1], u[0]))
        lip = Polygon([a + n * width, a - n * width, a - n * width + u * 0.2, a + n * width + u * 0.2])
        cuts += [Polygon(r).difference(lip) for r, _ in chain]
    # Close the scan notch through the lawn beside the south boulevard ramp.
    # Bring the arena apron to the ramp edge before cutting State Farm Drive
    # through it. Otherwise the drive ends up on an island at the junction.
    lawn_corner = Polygon([(-684, -286), (-677.5, -259.8), (-658, -256.5), (-625, -298), (-675, -309)])
    (top_edge, foot_edge, _, _), _ = RAMPS[0]
    apron = Polygon([top_edge, foot_edge, (-556.8, -230.3), (-549, -251), (-518, -280), (-500, -265)])
    deck = shape.union(Polygon(WELL).buffer(0.3, join_style='mitre')).difference(Polygon(SOUTH))
    deck = deck.union(lawn_corner).union(apron).difference(unary_union([Polygon(r) for r, _ in RAMPS] + cuts))
    arena = Polygon(next(b for b in v['buildings'] if b.get('id') == ARENA_ID)['rings'][0]).buffer(-0.1)
    slabs = rings_of(deck.difference(arena), DECK_Y) + rings_of(Polygon(STREET).difference(arena), DECK_Y, True)
    pieces = [(ring, [DECK_Y, foot, foot, DECK_Y], False) for ring, foot in RAMPS]
    # A road ramp's corner is never under the ground it comes down to (the ground tilts across it).
    def ground(x, z): return float(ndimage.map_coordinates(dem, [[(z - b['minZ']) / 5], [(x - b['minX']) / 5]], order=1)[0])
    # Andrew Young's east landing crosses a shallow crown between the two
    # corners. At the south shoulder the drawn triangles rose 5 cm through
    # the straight chord on both tiers. Ease that corner into the last span.
    def corner(p, h):
        crown = 0.10 if tuple(p) == (-392.5, -453.9) else 0
        return round(max(h, ground(*p) + GROUND_CLEAR_M) + crown, 2)

    pieces += [(ring, [corner(p, h) for p, h in zip(ring, (top, foot, foot, top))], True)
               for ring, (top, foot) in chains[0]]
    pieces += [((a, b, c, d), [y, h, h, y], True)
               for (a, d, y), (b, c, h) in zip(ARENA_ROWS, ARENA_ROWS[1:])]
    for ring, ys, road in pieces:
        # `road`: the way itself has moved up here, so r28's copy below goes (slab.ts).
        slabs.append({'y': ys[0], 'ys': ys, 'street': True, **({'road': True} if road else {}), 'rings': [[list(p) for p in ring]]})
    state_farm_ramp(slabs)
    red, nir = naip(m)
    veg = ((nir - red) / (nir + red + 1) > NDVI_LAWN) & mask
    # Bridge the paths (they are painted over the lawn again), fill holes under 50 m2.
    veg = ndimage.binary_closing(veg, iterations=3)
    holes, n = ndimage.label(ndimage.binary_fill_holes(veg) & ~veg)
    veg |= np.isin(holes, [i for i in range(1, n + 1) if (holes == i).sum() < 50])
    veg = ndimage.binary_opening(veg, iterations=2) & mask
    patches, _ = ndimage.label(veg)
    seeds = [int(patches[int(z - Z0_), int(x - X0)]) for x, z in LAWNS]
    assert all(seeds), ('a lawn seed is off its patch', seeds)
    veg = np.isin(patches, seeds)
    lawn = polygons(veg, xs, zs, 1.5, 25)
    json.dump({'version': 1, 'board': 'downtown', 'gridSha256': m['sha256'],
               'sources': {'surface': 'USGS 3DEP GA_Statewide_B2_2018 lidar (pipeline/scripts/lost_deck.py scan)',
                           'lawn': f'USDA NAIP {NAIP_DATE} via {NAIP_URL} (raster {NAIP_ID}), NDVI > {NDVI_LAWN}; inferred'},
               'slabs': slabs, 'lawn': lawn}, open(OUT, 'w'), separators=(',', ':'))
    print('deck', DECK_Y, 'slab polygons', len(slabs), 'footprint m2', int(mask.sum()), 'lawn m2', int(veg.sum()), 'lawns', len(lawn), 'bytes', OUT.stat().st_size)


if __name__ == '__main__':
    main()
