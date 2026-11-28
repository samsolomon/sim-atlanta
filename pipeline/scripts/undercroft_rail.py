"""Bake the downtown freight track that runs under decks into the web bundle.

terrain_transport.py drops every tunnel span (Overture `is_tunnel`), so City drew no track
where the freight mains pass under the Gulch decks, Georgia International Plaza, The CTR and
Underground Atlanta. Those spans are decks on columns, not bored tunnels (docs/undercroft.md).
This writes each covered span of a standard-gauge segment as its own polyline, in scene metres,
for web/src/city/undercroft.ts to draw on an illustrative bed.

Usage: python3 pipeline/scripts/undercroft_rail.py [overture_downtown_rail.geojson]
(default data/raw/overture_downtown_rail.geojson, Overture release extract_overture.RELEASE)
"""
import bisect
import itertools
import json
import math
import os
import sys
from pathlib import Path

from terrain_transport import GEOD, MAX_SHIFT_M, _key, smooth_centreline
from vignette import RAW, ROOT, project

BOUNDS = {"minX": -1000.0, "maxX": 1000.0, "minZ": -1300.0, "maxZ": 700.0}


def cut(coords, a, b):
    """The part of a lon/lat polyline between fractions a and b of its WGS84 length, the way
    terrain_transport.intervals resolves Overture rules, so the ends meet the drawn runs."""
    distances = list(itertools.accumulate(GEOD.line_lengths(*zip(*coords)), initial=0.0))
    fractions = [d / distances[-1] for d in distances]

    def at(f):
        i = min(bisect.bisect_right(fractions, f) - 1, len(coords) - 2)
        if f == 1:
            return coords[-1]
        t = (f - fractions[i]) / (fractions[i + 1] - fractions[i])
        return [u + t * (v - u) for u, v in zip(coords[i], coords[i + 1])]

    inner = coords[bisect.bisect_right(fractions, a):bisect.bisect_left(fractions, b)]
    return [list(project(*c)) for c in [at(a), *inner, at(b)]]


def main():
    source = Path(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAW, "overture_downtown_rail.geojson"))
    spans = []
    for feature in json.loads(source.read_text())["features"]:
        props = feature["properties"]
        if props.get("class") != "standard_gauge" or feature["geometry"]["type"] != "LineString":
            continue
        coords = feature["geometry"]["coordinates"]
        for flag in props.get("rail_flags") or []:
            if "is_tunnel" not in flag["values"]:
                continue
            a, b = flag.get("between") or (0.0, 1.0)
            pts = cut(coords, a, b)
            if not all(BOUNDS["minX"] <= x <= BOUNDS["maxX"] and BOUNDS["minZ"] <= z <= BOUNDS["maxZ"] for x, z in pts):
                continue
            # Fillet the source corners like the drawn freight (terrain_transport.smooth_freight):
            # a long car spanning a raw vertex swings off the rails. Both ends stay exact, and
            # repeated vertices go.
            pts = [p for k, p in enumerate(pts) if k == 0 or math.dist(p, pts[k - 1]) > 0.01]
            pts, report = smooth_centreline(pts, {_key(pts[0]), _key(pts[-1])}, MAX_SHIFT_M["ground"])
            spans.append({"source": props["id"], "between": [a, b], "minRadius": report["min_radius"],
                          "pts": [[round(x, 2), round(z, 2)] for x, z in pts]})
    spans.sort(key=lambda s: (s["pts"][0][0], s["pts"][0][1]))
    out = Path(ROOT) / "web/src/city/fixtures/undercroft-rail.json"
    out.write_text(json.dumps(spans, separators=(",", ":")) + "\n")
    print(f"wrote {len(spans)} covered spans to {out}")


if __name__ == "__main__":
    main()
