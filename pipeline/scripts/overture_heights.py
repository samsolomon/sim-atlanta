"""Freeze the Overture height estimates for a square-board row's OSM buildings.

The row's footprints and ids come from its archived OSM map (square_board.py). Where OSM maps no
height, Overture carries one estimated from USGS lidar or Microsoft ML Buildings. This reads the
release pinned in extract_overture.py (the public bucket, no account) for the row plus 35 m, keeps
only those estimates, keyed by OSM record, and writes square-board/overture/<row>.json.gz. The row
bake reads that file, so it needs no network and a new Overture release changes nothing until this
is run again.

    .venv/bin/python pipeline/scripts/overture_heights.py summerhill-north
"""
import argparse
import gzip
import json
import math
from pathlib import Path

from extract_overture import RELEASE, theme
from vignette import K, LAT0, LON0, R, ROOT, VIGNETTES, project

OUT = Path(ROOT) / "pipeline/prototypes/square-board/overture"
# Height sources that are estimates. A height with no property source is OSM's own tag, which the
# row bake reads from the archived map.
ESTIMATES = {"USGS Lidar": "usgs-lidar", "Microsoft ML Buildings": "microsoft-ml"}
OSM_KINDS = {"w": "way", "r": "relation"}


def summarise(rows):
    """Estimates by OSM ref, and a count of the footprints Overture has from elsewhere than OSM."""
    from shapely.geometry import Polygon, shape

    heights, other = {}, []
    for row in rows:
        sources = json.loads(row["sources"])
        whole = next(s for s in sources if not s.get("property"))
        geometry = shape(json.loads(row["g"]))
        polygons = [Polygon([project(*c[:2]) for c in p.exterior.coords],
                            [[project(*c[:2]) for c in hole.coords] for hole in p.interiors])
                    for p in getattr(geometry, "geoms", [geometry])]
        if whole["dataset"] != "OpenStreetMap":
            point = polygons[0].representative_point()
            other.append([round(point.x, 1), round(point.y, 1), whole["dataset"]])
            continue
        source = next((s["dataset"] for s in sources if s.get("property") == "/properties/height"), None)
        if row["height"] is None or source is None:
            continue
        if source not in ESTIMATES:
            raise ValueError(f"Unknown Overture height source {source!r}")
        record = whole["record_id"].split("@")[0]
        ref = f"osm:{OSM_KINDS[record[0]]}:{record[1:]}"
        heights[ref] = [round(row["height"], 1), ESTIMATES[source], round(sum(p.area for p in polygons))]
    return dict(release=RELEASE, heights=dict(sorted(heights.items())), notFromOsm=sorted(other))


def fetch(name):
    import duckdb

    (x0, x1), (z0, z1) = VIGNETTES[name]["x"], VIGNETTES[name]["z"]
    pad = 35
    west, east = (LON0 + math.degrees(x / (R * K)) for x in (x0 - pad, x1 + pad))
    north, south = (LAT0 - math.degrees(z / R) for z in (z0 - pad, z1 + pad))
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; "
                "SET s3_region='us-west-2'; SET geometry_always_xy = true;")
    cursor = con.execute(
        f"SELECT height, to_json(sources) AS sources, ST_AsGeoJSON(geometry) AS g "
        f"FROM read_parquet('{theme('buildings', 'building')}', hive_partitioning=1) "
        f"WHERE bbox.xmax > {west} AND bbox.xmin < {east} AND bbox.ymax > {south} AND bbox.ymin < {north}")
    columns = [d[0] for d in cursor.description]
    return summarise([dict(zip(columns, row)) for row in cursor.fetchall()])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("row", choices=sorted(VIGNETTES))
    row = parser.parse_args().row
    pack = fetch(row)
    OUT.mkdir(parents=True, exist_ok=True)
    data = json.dumps(pack, separators=(",", ":")).encode()
    (OUT / f"{row}.json.gz").write_bytes(gzip.compress(data, 9, mtime=0))
    print(row, len(pack["heights"]), "height estimates;", len(pack["notFromOsm"]), "footprints not from OSM")
