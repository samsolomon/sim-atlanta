"""Overture buildings and building parts for the band (read-only public bucket, no account).

Writes OUT/buildings.json.gz and OUT/building_parts.json.gz (one row per feature, GeoJSON geometry)
and OUT/rings.json (footprint outer rings in scene metres, the lost-deck building mask). Uses the
release pinned in pipeline/scripts/extract_overture.py. The box covers z 900..3135.

  python -I overture.py REPO OUT
"""
import gzip
import json
import math
import sys
import time
from pathlib import Path

REPO, OUT = (Path(a).resolve() for a in sys.argv[1:3])
sys.path.insert(0, str(REPO / 'pipeline' / 'scripts'))
import duckdb  # noqa: E402
from shapely.geometry import shape  # noqa: E402

from extract_overture import RELEASE, theme  # noqa: E402
from vignette import K, LAT0, LON0, R, project  # noqa: E402


def ll(x, z):
    return LON0 + math.degrees(x / (R * K)), LAT0 - math.degrees(z / R)


w, n = ll(-1060, 900)
e, s = ll(1860, 3135)
print('release', RELEASE, 'bbox', round(w, 6), round(s, 6), round(e, 6), round(n, 6))
con = duckdb.connect()
con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET geometry_always_xy = true;")
where = f'bbox.xmax > {w} AND bbox.xmin < {e} AND bbox.ymax > {s} AND bbox.ymin < {n}'
queries = dict(
    buildings=f"SELECT id, height, num_floors, class, names.primary AS name, sources[1].dataset AS src, ST_AsGeoJSON(geometry) AS g "
              f"FROM read_parquet('{theme('buildings', 'building')}', hive_partitioning=1) WHERE {where}",
    building_parts=f"SELECT id, building_id, height, min_height, num_floors, ST_AsGeoJSON(geometry) AS g "
                   f"FROM read_parquet('{theme('buildings', 'building_part')}', hive_partitioning=1) WHERE {where}")
OUT.mkdir(parents=True, exist_ok=True)
for name, sql in queries.items():
    started = time.time()
    cursor = con.execute(sql)
    columns = [d[0] for d in cursor.description]
    rows = [dict(zip(columns, r)) for r in cursor.fetchall()]
    data = gzip.compress(json.dumps(rows).encode(), 6, mtime=0)
    (OUT / f'{name}.json.gz').write_bytes(data)
    print(name, len(rows), 'rows', len(data), 'B gz', round(time.time() - started, 1), 's', flush=True)
    if name == 'buildings':
        rings = []
        for row in rows:
            g = shape(json.loads(row['g']))
            rings.append([[[round(v, 2) for v in project(*c[:2])] for c in poly.exterior.coords]
                          for poly in getattr(g, 'geoms', [g])])
        (OUT / 'rings.json').write_text(json.dumps(rings, separators=(',', ':')))
