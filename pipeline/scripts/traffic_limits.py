"""Keep PR 4 ground trips clear of inferred GA 400 and I-85 lane treads."""
import argparse
import json
from math import ceil, floor
from pathlib import Path

from shapely import LineString, get_parts, union_all

ROOT = Path(__file__).resolve().parents[2]
TILES = ROOT / "web/src/city/tiles"
NAMES = ("Peachtree Road", "Piedmont Road", "Roswell Road", "West Paces Ferry Road",
         "Lenox Road", "Sidney Marcus Boulevard")


def limits(archive, lanes):
    # One lane width clears half the tread and allows for the path offset
    # and rounding. Do not drive short islands between adjacent ramps.
    width = lanes["laneWidthM"]
    excluded = union_all([LineString([p[:2] for p in lane["points"]]).buffer(width)
                          for lane in lanes["lanes"]])
    cuts = {}
    for r in archive["roads"]:
        if r["grade"] != "ground" or not (r["name"] or "").startswith(NAMES):
            continue
        line = LineString(r["points"])
        hits = [line.project(p) for part in get_parts(line.intersection(excluded))
                if not part.is_empty for p in part.boundary.geoms]
        if hits:
            cuts[r["id"]] = [max(0, floor(min(hits)) - 3), ceil(max(hits)) + 3]
    return cuts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lanes", type=Path, default=ROOT / "pipeline/prototypes/ga400/lane-table.json")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    payload = limits(json.loads((TILES / "traffic-paths.json").read_text()), json.loads(args.lanes.read_text()))
    target = TILES / "traffic-limits.json"
    if args.check:
        if json.loads(target.read_text()) != payload:
            raise SystemExit("Ground approaches changed. Regenerate traffic-limits.json and check endpoints.")
    else:
        target.write_text(json.dumps(payload, sort_keys=True, indent=2) + "\n")
