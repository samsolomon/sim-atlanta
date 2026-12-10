"""Rejoin the archived building footprints cut at Hulsey and selected nearby row joins."""

import json
from pathlib import Path
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

repo = Path(__file__).resolve().parents[2]
root = repo / 'pipeline/prototypes'
paths = {
    'king': 'king-memorial',
    'auburn': 'sweet-auburn',
}
# Use only pinned rows. A streamed row may stand in for its neighbour at close range,
# so both pieces must retain their own detailed finish in those rows.
# Outside Hulsey, limit the pass to the large generic buildings confirmed in the survey.
other = {
    "osm:way:39450426",  # WSB-TV, Brookwood Station / Brookwood South
    "osm:way:40817466", "osm:way:40817463",  # North Band warehouses
    "osm:way:128365784",  # Midtown Central / Midtown Upper parking deck
    "osm:way:234734229", "osm:way:42872649",  # Midtown Central / Midtown South
}
hulsey = set(paths)
for row in ("brookwood-station", "brookwood-south", "north-band", "midtown-south",
            "midtown-central", "midtown-upper"):
    paths[row] = "square-board/" + row
contexts = {row: json.loads((root / path / 'context.json').read_text()) for row, path in paths.items()}
pieces = {}
for row, context in contexts.items():
    for building in context['buildings']:
        pieces.setdefault(building['id'], {}).setdefault(row, []).append(building)

result = {}
for ident, by_row in sorted(pieces.items()):
    if len(by_row) < 2 or (ident not in other and not set(by_row) <= hulsey):
        continue
    if any(k.startswith(ident + '/') for k in pieces):
        continue
    if any(len(bs) != 1 or bs[0].get('parts') for bs in by_row.values()):
        print('Skip parts or multiple pieces', ident, list(by_row))
        continue
    polygons = {row: Polygon(bs[0]['rings'][0], bs[0]['rings'][1:]) for row, bs in by_row.items()}
    if not all(p.is_valid for p in polygons.values()):
        print('Skip invalid', ident, list(by_row))
        continue
    joined = unary_union(list(polygons.values()))
    if joined.geom_type != 'Polygon' or abs(joined.area - sum(p.area for p in polygons.values())) > 0.01:
        print('Skip disconnected or overlapping', ident, list(by_row))
        continue
    owner = min(polygons, key=lambda row: (-polygons[row].area, row))
    joined = orient(joined.simplify(0.006, preserve_topology=True), sign=1 if polygons[owner].exterior.is_ccw else -1)
    rings = [[[round(x, 2), round(z, 2)] for x, z in ring.coords[:-1]] for ring in (joined.exterior, *joined.interiors)]
    result[ident] = dict(owner=owner, rows=sorted(polygons), rings=rings)
    print(ident, owner, [round(p.area) for p in polygons.values()])
(repo / 'web/src/city/fixtures/row-seam-buildings.json').write_text(
    '{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in result.items()) + '\n}\n')
