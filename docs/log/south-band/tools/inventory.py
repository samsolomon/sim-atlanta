"""Data inventory for the proposed south rows: counts, bytes and bake times, from the real sources.

Runs the base row bake's own functions (downtown_terrain.bake, king_memorial_context.extract_context)
into a scratch folder and counts the staged City data in web/public/data/ga. Writes nothing under
pipeline/ or web/.

  python -I inventory.py REPO OSM_ROWS_DIR OVERTURE_DIR DEM_TIF SCRATCH OUT.json
"""
import collections
import gzip
import json
import math
import sys
import time
from pathlib import Path

REPO, OSM, OVT, TIF, SCRATCH, OUT = (Path(a).resolve() for a in sys.argv[1:7])
sys.path[:0] = [str(REPO / 'pipeline' / 'scripts'), str(REPO / 'docs/log/south-band/tools')]
import numpy as np  # noqa: E402
from shapely.geometry import Point, Polygon, box, shape  # noqa: E402

import downtown_terrain as terrain  # noqa: E402
import vignette  # noqa: E402
from king_memorial_context import extract_context  # noqa: E402
from rows import ROWS, X  # noqa: E402
from terrain_transport import clip_runs  # noqa: E402
from vignette import project  # noqa: E402

Z0, Z1 = min(a for a, _ in ROWS.values()), max(b for _, b in ROWS.values())
boxes = {**ROWS, 'band': (Z0, Z1)}


def gz(data):
    return len(gzip.compress(data, 9, mtime=0))


def bounds(z0, z1):
    return dict(minX=float(X[0]), maxX=float(X[1]), minZ=float(z0), maxZ=float(z1))


def length(runs):
    return sum(math.dist(a, b) for run in runs for a, b in zip(run, run[1:]))


elements = {}
for name in ROWS:
    for e in json.loads(gzip.decompress((OSM / f'{name}.json.gz').read_bytes()))['elements']:
        elements[e['type'], e['id']] = e
ways = [e for (t, _), e in elements.items() if t == 'way']
nodes = {i: project(e['lon'], e['lat']) for (t, i), e in elements.items() if t == 'node'}
merged = json.dumps({'elements': list(elements.values())}).encode()

overture = [(r, shape(json.loads(r['g']))) for r in json.loads(gzip.decompress((OVT / 'buildings.json.gz').read_bytes()))]
overture = [(r, Point(project(*g.representative_point().coords[0]))) for r, g in overture]
overture_parts = [Point(project(*shape(json.loads(r['g'])).representative_point().coords[0]))
                  for r in json.loads(gzip.decompress((OVT / 'building_parts.json.gz').read_bytes()))]

ga = REPO / 'web/public/data/ga'
crossings = json.loads((ga / 'crossings.geojson').read_text())['features']
freight = json.loads((ga / 'freight.geojson').read_text())['features']
routes = json.loads((ga / 'routes.json').read_text())
stops = routes['stops']
buses = json.loads((ga / 'bus-routes.json').read_text())

report = dict(extent=dict(x=list(X), z=[Z0, Z1], km2=(X[1] - X[0]) * (Z1 - Z0) / 1e6), rows={},
              osmRows={n: dict(bytes=len(gzip.decompress((OSM / f'{n}.json.gz').read_bytes())),
                               gz=(OSM / f'{n}.json.gz').stat().st_size) for n in ROWS})

# Terrain: each row against its northern neighbour, as square_board.bake_patch chains them.
reference = REPO / 'pipeline/prototypes/square-board/south-band'
for name, (z0, z1) in ROWS.items():
    vignette.VIGNETTES[name] = dict(x=(float(X[0]), float(X[1])), z=(float(z0), float(z1)))
    out = SCRATCH / name
    started = time.perf_counter()
    terrain.bake(str(TIF), out, name, reference)
    seconds = time.perf_counter() - started
    manifest = json.loads((out / 'ground.json').read_text())
    data = (out / 'ground.i16').read_bytes()
    heights = np.frombuffer(data, '<i2') * 0.1
    report['rows'][name] = dict(ground=dict(rows=manifest['rows'], cols=manifest['cols'], bytes=len(data), gz=gz(data),
                                            noData=manifest['noDataCount'], navd88=[round(float(heights.min()), 1), round(float(heights.max()), 1)],
                                            seconds=round(seconds, 2)))
    reference = out

for name, (z0, z1) in boxes.items():
    row = report['rows'].setdefault(name, {})
    b, area = bounds(z0, z1), box(X[0], z0, X[1], z1)
    started = time.perf_counter()
    buildings, roads, cover = extract_context(merged, b)
    seconds = time.perf_counter() - started
    context = json.dumps(dict(name=name, bounds=b, buildings=buildings, roads=roads, ground=cover, trees=[], rail=[]),
                         separators=(',', ':')).encode()
    by_class = collections.defaultdict(list)
    for r in roads:
        by_class[r['cls']].append(r['pts'])
    row['context'] = dict(
        seconds=round(seconds, 2), bytes=len(context), gz=gz(context), buildings=len(buildings),
        heightOrLevels=sum(x['h'] is not None or x['floors'] is not None for x in buildings),
        footprintM2=round(sum(Polygon(x['rings'][0]).area for x in buildings)),
        ringVertices=sum(len(r) for x in buildings for r in x['rings']),
        roadRuns=len(roads), roadKm=round(length([r['pts'] for r in roads]) / 1000, 1),
        roadKmByClass={k: round(length(v) / 1000, 1) for k, v in sorted(by_class.items(), key=lambda a: -length(a[1]))},
        bridgeRuns=sum(r['bridge'] for r in roads), tunnelRuns=sum(r['tunnel'] for r in roads),
        ground=dict(collections.Counter(c['kind'] for c in cover)))
    rail = collections.defaultdict(float)
    for w in ways:
        t = w.get('tags', {})
        if 'railway' not in t:
            continue
        pts = [nodes[i] for i in w['nodes'] if i in nodes]
        kind = t['railway'] + ('/bridge' if t.get('bridge', 'no') != 'no' else '/tunnel' if t.get('tunnel', 'no') != 'no' else '')
        rail[kind] += length(list(clip_runs(pts, b)))
    row['osmRailM'] = {k: round(v) for k, v in rail.items() if v}
    tagged = collections.Counter()
    for (t, i), e in elements.items():
        if t != 'node' or not area.covers(Point(nodes[i])):
            continue
        for key in ('highway', 'railway'):
            if key in e.get('tags', {}):
                tagged[f'{key}={e["tags"][key]}'] += 1
    row['osmNodes'] = {k: tagged[k] for k in ('highway=traffic_signals', 'highway=stop', 'highway=crossing', 'highway=motorway_junction',
                                              'highway=bus_stop', 'railway=level_crossing', 'railway=switch', 'railway=signal')}
    sel = [r for r, p in overture if area.covers(p)]
    row['overture'] = dict(buildings=len(sel), height=sum(r['height'] is not None for r in sel),
                           floors=sum(r['num_floors'] is not None for r in sel),
                           heightOver20m=sum((r['height'] or 0) >= 20 for r in sel),
                           sources=dict(collections.Counter(r['src'] for r in sel)),
                           parts=sum(area.covers(p) for p in overture_parts))
    inside = [f['properties'] | dict(x=round(project(*f['geometry']['coordinates'])[0]), z=round(project(*f['geometry']['coordinates'])[1]))
              for f in crossings if area.covers(Point(project(*f['geometry']['coordinates'])))]
    row['fraCrossings'] = inside
    arcs = []
    for f in freight:
        g = f['geometry']
        lines = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        metres = sum(length(list(clip_runs([project(*c[:2]) for c in line], b))) for line in lines)
        if metres:
            arcs.append(dict(f['properties'], metresInside=round(metres)))
    row['narnArcs'] = dict(count=len(arcs), km=round(sum(a['metresInside'] for a in arcs) / 1000, 2), arcs=arcs)
    paths = collections.defaultdict(list)
    for p in routes['paths']:
        c = p['coords']
        c = c if isinstance(c[0], list) else list(zip(c[0::2], c[1::2]))
        for run in clip_runs([project(*q[:2]) for q in c], b):
            paths[p['routeId']].append(dict(path=p['id'], metres=round(length([run])), start=run[0], end=run[-1]))
    row['gtfsRail'] = {k: max(v, key=lambda a: a['metres']) for k, v in paths.items()}
    row['gtfsRailStops'] = [s['name'] for s in stops if area.covers(Point(project(s['lon'], s['lat'])))]
bus_routes = buses.get('routes', buses) if isinstance(buses, dict) else buses
report['busRoutesFile'] = dict(topKeys=list(buses)[:6] if isinstance(buses, dict) else None, bytes=(ga / 'bus-routes.json').stat().st_size)
OUT.write_text(json.dumps(report, indent=1) + '\n')
for name, row in report['rows'].items():
    c = row['context']
    print(f"\n== {name}: ground {row.get('ground')}\n context {c}\n rail {row['osmRailM']}\n nodes {row['osmNodes']}\n overture {row['overture']}"
          f"\n fra {[(a['id'], a['street'], a['x'], a['z'], a['dayTrains'], a['nightTrains']) for a in row['fraCrossings']]}\n narn {row['narnArcs']['count']} arcs {row['narnArcs']['km']} km"
          f"\n gtfs {row['gtfsRail']} stops {row['gtfsRailStops']}")
print(report['osmRows'], report['busRoutesFile'])
