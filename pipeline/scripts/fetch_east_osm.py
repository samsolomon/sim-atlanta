"""Archive an east row's OpenStreetMap map (square-board/source-east/<row>.json.gz).

The OSM API's /map call refuses a box with more than 50,000 nodes, so a dense row is fetched in
halves (split on the longer side) and merged by element id. The archive is what the row bake reads,
so a new OSM edit changes nothing until this is run again. © OpenStreetMap contributors.

    .venv/bin/python pipeline/scripts/fetch_east_osm.py east-s1 east-s2
"""
import argparse
import gzip
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

from square_board import EAST_ROWS, PACK, bbox, source_path

URL = "https://api.openstreetmap.org/api/0.6/map.json?bbox={}"
AGENT = "sim-atlanta-pipeline"


def fetch(box):
    request = urllib.request.Request(URL.format(",".join(f"{v:.6f}" for v in box)), headers={"User-Agent": AGENT})
    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            return response.read()
    except urllib.error.HTTPError as error:
        if error.code in (400, 509):  # too many nodes, or a rate limit on the answer's size
            return None
        raise


def fetch_split(box, depth=0):
    """The map of `box` as OSM JSON bytes, or merged halves when it holds too many nodes."""
    time.sleep(1)
    raw = fetch(box)
    if raw is not None:
        return raw
    west, south, east, north = box
    if depth > 4:
        raise RuntimeError(f"{box}: still too large after {depth} splits")
    halves = ([(west, south, (west + east) / 2, north), ((west + east) / 2, south, east, north)]
              if east - west > (north - south) * 1.2 else
              [(west, south, east, (south + north) / 2), (west, (south + north) / 2, east, north)])
    parts = [json.loads(fetch_split(half, depth + 1)) for half in halves]
    merged = {}
    for part in parts:
        for element in part["elements"]:
            merged[(element["type"], element["id"])] = element
    order = {"node": 0, "way": 1, "relation": 2}
    out = dict(parts[0], elements=[merged[k] for k in sorted(merged, key=lambda k: (order[k[0]], k[1]))])
    return json.dumps(out, separators=(",", ":")).encode()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rows", nargs="+", choices=list(EAST_ROWS))
    args = parser.parse_args()
    for name in args.rows:
        box = tuple(float(v) for v in bbox(name).split(","))
        raw = fetch_split(box)
        elements = json.loads(raw)["elements"]
        target = source_path(name)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(gzip.compress(raw, 9, mtime=0))
        counts = {kind: sum(e["type"] == kind for e in elements) for kind in ("node", "way", "relation")}
        print(name, counts, f"{target.stat().st_size:,} B gz")
