"""Bake the downtown freight track that runs under decks into the web bundle.

terrain_transport.py drops every tunnel span (Overture `is_tunnel`), so City drew no track
where the freight mains pass under the Gulch decks, Georgia International Plaza, The CTR and
Underground Atlanta. Those spans are decks on columns, not bored tunnels (docs/undercroft.md).
This writes each covered span of a standard-gauge segment as its own polyline, in scene metres,
for web/src/city/undercroft.ts to draw on an illustrative bed.

Usage: python3 pipeline/scripts/undercroft_rail.py [overture_downtown_rail.geojson] [downtown vignette.json]
(default data/raw/overture_downtown_rail.geojson, Overture release extract_overture.RELEASE)
"""
import bisect
import itertools
import json
import math
import os
import sys
from pathlib import Path

from terrain_transport import GEOD, _key, smooth_centreline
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


def lead_in(pts, end, drawn):
    """Bend a span's end onto the drawn track it joins. The drawn run is pinned at the mouth with
    its own last direction; where the span leaves at another angle a long car swings off the
    rails across the join. A virtual vertex on the drawn run's line, filleted with the rest, makes
    the span leave the mouth tangent to it."""
    p0 = pts[0] if end == 0 else pts[-1]
    for run in drawn:
        for a, b in ((run[0], run[1]), (run[-1], run[-2])):
            if math.dist(a, p0) > 0.01:
                continue
            # Direction out of the drawn run into the span, from a point about 3 m back.
            back = b
            for q in (run[1:] if a is run[0] else run[-2::-1]):
                back = q
                if math.dist(q, a) >= 3:
                    break
            ux, uz = (a[0] - back[0]), (a[1] - back[1])
            n = math.hypot(ux, uz) or 1
            ux, uz = ux / n, uz / n
            nxt = pts[1] if end == 0 else pts[-2]
            seg = math.dist(p0, nxt)
            vx, vz = (nxt[0] - p0[0]) / seg, (nxt[1] - p0[1]) / seg
            if ux * vx + uz * vz > math.cos(math.radians(KINK_DEG)):
                return pts
            # Raw vertices close to the mouth leave no room for a long-radius lead-in: drop them
            # (the fillet stays within COVERED_SHIFT_M of the mapped line).
            body = pts if end == 0 else pts[::-1]
            while len(body) > 3 and math.dist(body[1], p0) < CLEAR_M:
                body = [body[0], *body[2:]]
            pts = body if end == 0 else body[::-1]
            nxt = pts[1] if end == 0 else pts[-2]
            seg = math.dist(p0, nxt)
            t = min(LEAD_IN_M, seg * 0.45)
            v = [p0[0] + ux * t, p0[1] + uz * t]
            return [pts[0], v, *pts[1:]] if end == 0 else [*pts[:-1], v, pts[-1]]
    return pts


LEAD_IN_M = 18.0
CLEAR_M = 35.0
# A kink under 2° swings a 19.2 m truck base under 0.2 m: left as mapped.
KINK_DEG = 2.0
# Under a deck the track may move further off its mapped line than in a drawn cut: the corridor
# is drawn around it. A long radius matters more there (trains are seen passing underneath).
COVERED_SHIFT_M = 4.0


def main():
    source = Path(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAW, "overture_downtown_rail.geojson"))
    # The drawn freight runs (pnpm data), for the joins: tangents at each mouth.
    vignette = Path(sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "web/public/data/scene/downtown/vignette.json"))
    drawn = [r["pts"] for r in json.loads(vignette.read_text())["terrainTransport"]["rail"] if r["cls"] == "standard_gauge"]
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
            pts = lead_in(lead_in(pts, 0, drawn), 1, drawn)
            pts, report = smooth_centreline(pts, {_key(pts[0]), _key(pts[-1])}, COVERED_SHIFT_M)
            spans.append({"source": props["id"], "between": [a, b], "minRadius": report["min_radius"],
                          "pts": [[round(x, 2), round(z, 2)] for x, z in pts]})
    spans.sort(key=lambda s: (s["pts"][0][0], s["pts"][0][1]))
    out = Path(ROOT) / "web/src/city/fixtures/undercroft-rail.json"
    out.write_text(json.dumps(spans, separators=(",", ":")) + "\n")
    print(f"wrote {len(spans)} covered spans to {out}")


if __name__ == "__main__":
    main()
