"""What each candidate east-west seam or south edge cuts, and the neighbourhood shares north of it.

  python -I edges.py REPO OSM_DIR      (OSM_DIR must reach z 3135)
"""
import gzip
import json
import sys
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

REPO, OSM = (Path(a).resolve() for a in sys.argv[1:3])
sys.path.insert(0, str(REPO / 'pipeline' / 'scripts'))
from vignette import project  # noqa: E402

nodes, ways = {}, {}
for f in sorted(OSM.glob('*.gz')):
    for e in json.loads(gzip.decompress(f.read_bytes()))['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = project(e['lon'], e['lat'])
        elif e['type'] == 'way':
            ways[e['id']] = e
places = {}
for f in json.loads((REPO / 'web/public/data/ga/neighborhoods.json').read_text())['features']:
    g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    places[f['properties']['name']] = unary_union([Polygon([project(*p) for p in poly[0]]) for poly in polys])
for z in (1500, 1900, 2300, 2500, 2600, 2700, 2800, 2900, 3000, 3100):
    cut = LineString([(-1000, z), (1800, z)])
    bridges, rail = set(), 0
    for w in ways.values():
        t = w.get('tags', {})
        pts = [nodes[n] for n in w['nodes'] if n in nodes]
        if len(pts) < 2 or not ('highway' in t or t.get('railway') in ('rail', 'subway')):
            continue
        g = LineString(pts)
        if not g.intersects(cut):
            continue
        if t.get('bridge', 'no') != 'no':
            bridges.add((t.get('name') or t.get('highway') or t.get('railway'), round(g.bounds[1]), round(g.bounds[3])))
        elif t.get('railway') == 'rail':
            rail += 1
    band = box(-1000, 1100, 1800, z)
    share = {n: f'{places[n].intersection(band).area / places[n].area:.0%}' for n in ('Summerhill', 'Mechanicsville', 'Peoplestown')}
    print(f'z {z}: {2800 * (z - 1100) / 1e6:.2f} km2; bridge ways cut {sorted(bridges)}; surface rail ways cut {rail}; {share}')
