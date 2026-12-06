"""Extract Historic Fourth Ward Park's mapped retaining walls and basin from the archived east rows.

Plan positions are OSM (reported). Wall heights and the amphitheatre are not mapped: the walls take
their height from the ground either side, and the amphitheatre is placed from aerial and street
imagery (docs/landmarks/old-fourth-ward.md), so its numbers are estimates.
Usage: .venv/bin/python pipeline/scripts/fourth_ward_park.py
"""
import gzip
import json
from pathlib import Path

from vignette import ROOT, project

PACK = Path(ROOT) / "pipeline/prototypes"
BASIN = 182470309
WALLS = [182527158, 182527159, 182527946, 182527947, 182527948, 182527949, 182527950, 182530001, 496236679, 496236680]


def bake():
    # S7 archives every way the park uses; S6 repeats the north end, so one archive is enough.
    elements = json.loads(gzip.decompress((PACK / "square-board/source-east/east-s7.json.gz").read_bytes()))["elements"]
    nodes = {e["id"]: [round(c, 1) for c in project(e["lon"], e["lat"])] for e in elements if e["type"] == "node"}
    ways = {e["id"]: e for e in elements if e["type"] == "way"}
    pts = lambda i: [nodes[n] for n in ways[i]["nodes"]]
    out = dict(basin=dict(osm=f"osm:way:{BASIN}", ring=pts(BASIN)[:-1]),
               walls=[dict(osm=f"osm:way:{i}", pts=pts(i)) for i in WALLS])
    (PACK / "fourth-ward-park").mkdir(exist_ok=True)
    (PACK / "fourth-ward-park/features.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
    return out


if __name__ == "__main__":
    print(len(bake()["walls"]), "walls")
