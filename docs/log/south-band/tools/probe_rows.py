"""Stage the proposed rows into a scratch folder: terrain, context, freight and canopy crowns.

The same functions the base row bake and the canopy bake use (square_board.bake_patch's steps and
expanded_canopy.bake), for measuring only. Needs inventory.py's ground bakes and the published
UTCMosaic2023.tif (https://cura.design.gatech.edu/UTC/UTCMosaic2023.zip, 26 MB; SHA-256 checked by
the canopy bake). Writes OUT/<row>/{ground.json,ground.i16,context.json}. Nothing under pipeline/
or web/ changes.

  python -I probe_rows.py REPO OSM_ROWS_DIR GROUND_DIR UTC_TIF OUT
"""
import gzip
import json
import shutil
import sys
import time
from pathlib import Path

REPO, OSM, GROUND, TIF, OUT = (Path(a).resolve() for a in sys.argv[1:6])
sys.path[:0] = [str(REPO / 'pipeline' / 'scripts'), str(REPO / 'docs/log/south-band/tools')]
from shapely.geometry import LineString  # noqa: E402

import expanded_canopy  # noqa: E402
from king_memorial_context import extract_context  # noqa: E402
from rows import ROWS, X  # noqa: E402
from square_board import south_freight  # noqa: E402
from vignette import project  # noqa: E402

contexts, rails = {}, []
for name, (z0, z1) in ROWS.items():
    raw = gzip.decompress((OSM / f'{name}.json.gz').read_bytes())
    bounds = dict(minX=float(X[0]), maxX=float(X[1]), minZ=float(z0), maxZ=float(z1))
    buildings, roads, ground = extract_context(raw, bounds)
    for road in roads:
        if road['cls'].endswith('_link'):
            road['cls'], road['sub'] = road['cls'][:-5], 'link'
    contexts[name] = dict(name=name, bounds=bounds, buildings=buildings, roads=roads, ground=ground, trees=[], rail=[],
                          terrainTransport=dict(version=1, roads=[], rail=south_freight(raw, bounds)))
    elements = json.loads(raw)['elements']
    nodes = {e['id']: project(e['lon'], e['lat']) for e in elements if e['type'] == 'node'}
    for way in elements:
        tags = way.get('tags', {})
        if way['type'] == 'way' and tags.get('railway') in ('rail', 'subway') and tags.get('tunnel', 'no') == 'no':
            rails.append((LineString([nodes[n] for n in way['nodes']]).buffer(3.5), 2))

neighbor = json.loads((REPO / 'pipeline/prototypes/expanded-canopy/crowns.json').read_text())['south-band']['trees']
OUT.mkdir(parents=True, exist_ok=True)
started = time.perf_counter()
_, _, pack = expanded_canopy.bake(TIF, list(ROWS), OUT / 'crowns.json', 'south-band-prep', neighboring_crowns=neighbor,
                                  contexts=json.loads(json.dumps(contexts)), extra_obstacles=rails)
print(f'canopy bake {time.perf_counter() - started:.1f} s')
for name, context in contexts.items():
    folder = OUT / name
    folder.mkdir(exist_ok=True)
    context.update(trees=pack[name]['trees'], treeLowCount=pack[name]['lowCount'])
    data = json.dumps(context, separators=(',', ':')).encode()
    (folder / 'context.json').write_bytes(data)
    for file in ('ground.json', 'ground.i16'):
        shutil.copy(GROUND / name / file, folder / file)
    print(f'{name}: {len(context["buildings"])} buildings, {len(context["trees"])} crowns ({context["treeLowCount"]} on Low), '
          f'{len(context["terrainTransport"]["rail"])} freight runs; context {len(data):,} B, {len(gzip.compress(data, 9, mtime=0)):,} gz')
