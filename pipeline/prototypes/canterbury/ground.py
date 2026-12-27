#!/usr/bin/env python3
"""Ground beside the Canterbury Junction tracks, from USGS 3DEP ground returns to ground.json.

Heights in scene metres (NAVD88 minus 323.8) on a grid that follows the north-east centre track:
one row every STEP metres past the split, one column per offset, positive to the right of travel
north. Medians of class 2 returns. A cell with fewer than 4 is filled, not surveyed: a straight line
across a gap (most are beside or under a deck), or the nearest return held flat past the outermost ones.
Needs the .venv and network (or a filled data/raw). Run:
.venv/bin/python pipeline/prototypes/canterbury/ground.py [cache folder]
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parents[1] / "scripts"))
import king_memorial_corridor as corridor  # noqa: E402

ZERO = 323.8
STEP = 12
STATIONS = list(range(-48, 625, STEP))
OFFSETS = [-50, -42, -34, -28, -23, -19, -16, -13, -10, -7, -4, 0, 4, 7, 10, 13, 16, 20, 25, 31, 38, 46]


def ground_points(track):
    """Class 2 returns of both survey blocks in 100 m squares along the corridor."""
    lon = lambda x: corridor.LON0 + math.degrees(x / (corridor.R * corridor.K))
    lat = lambda z: corridor.LAT0 - math.degrees(z / corridor.R)
    squares = {(math.floor((x + a) / 100), math.floor((z + b) / 100))
               for x, z in track for a in (-55, 0, 55) for b in (-55, 0, 55)}
    out = []
    for i, j in sorted(squares):
        box = (lon(i * 100), lat(j * 100 + 100), lon(i * 100 + 100), lat(j * 100))
        for block in ("B2", "B3"):
            x, z, h, kind, _ = corridor.ept_points(box, block=block, allow_empty=True)
            keep = (kind == 2) & (x >= i * 100) & (x < i * 100 + 100) & (z >= j * 100) & (z < j * 100 + 100)
            out.append(np.stack([x[keep], z[keep], h[keep]], 1))
    return np.concatenate(out)


def main():
    if len(sys.argv) > 1:
        corridor.RAW = Path(sys.argv[1])
    survey = json.loads((HERE / "survey.json").read_text())
    axis = np.array(next(t["axis"] for t in survey["tracks"] if t["track"] == "north-east"))
    at = lambda s: np.array([np.interp(s, axis[:, 0], axis[:, k]) for k in (1, 2)])
    points = ground_points([at(s) for s in range(-60, 641, 20)])
    rows, across_gap, past_edge = [], 0, 0
    for s in STATIONS:
        d = at(s + 4) - at(s - 4)
        d /= np.hypot(*d)
        v = points[:, :2] - at(s)
        along, across = v @ d, v @ np.array([-d[1], d[0]])
        near = abs(along) < STEP / 2
        cells = []
        for k, o in enumerate(OFFSETS):
            lo = (OFFSETS[max(k - 1, 0)] + o) / 2 - (k == 0) * 4
            hi = (OFFSETS[min(k + 1, len(OFFSETS) - 1)] + o) / 2 + (k == len(OFFSETS) - 1) * 4
            h = points[near & (across >= lo) & (across < hi), 2]
            cells.append(np.median(h) if len(h) >= 4 else np.nan)
        cells = np.array(cells)
        known = np.isfinite(cells)
        first, last = np.flatnonzero(known)[[0, -1]]
        gap = int((~known[first:last]).sum())
        across_gap += gap
        past_edge += int((~known).sum()) - gap
        cells = np.interp(OFFSETS, np.array(OFFSETS)[known], cells[known])
        rows.append([round(float(h) - ZERO, 2) for h in cells])
    filled, total = across_gap + past_edge, len(STATIONS) * len(OFFSETS)
    note = (f"Medians of USGS 3DEP class 2 returns, scene metres, except {filled} of {total} cells with fewer than 4 returns. "
            f"Those are not surveyed: {across_gap} are straight interpolation across a gap, most beside or under the decks, and "
            f"{past_edge} lie past the outermost returns and repeat the nearest return. Rows follow the north-east track, columns are offsets to its right.")
    (HERE / "ground.json").write_text(json.dumps(dict(
        note=note, sources=survey["sources"], stations=STATIONS, offsets=OFFSETS, filled=dict(acrossGap=across_gap, pastEdge=past_edge), rows=rows,
    ), separators=(",", ":")) + "\n")
    print(len(points), "returns,", filled, "of", total, "cells filled:", across_gap, "across a gap,", past_edge, "past the edge")


if __name__ == "__main__":
    main()
