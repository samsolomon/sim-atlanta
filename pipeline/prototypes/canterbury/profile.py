#!/usr/bin/env python3
"""Per-track heights through Canterbury Junction, from survey.json to profile.json.

Rows follow web/src/city/fixtures/north-profile-study.json: [s, x, height, z], s in metres past
the split and height in scene metres (NAVD88 minus 323.8). Even 8 m samples make the fit; the
others are held out for the test. Run: python3 pipeline/prototypes/canterbury/profile.py
"""
import json
import math
from pathlib import Path

HERE = Path(__file__).parent
ZERO = 323.8
# Metres past the split. The mapped 400 Line bridges end at 922 m (east) and 908 m (west).
LENGTH = {"red": 760, "gold": 760}
LEAST = 8  # returns; thinner samples under the deck read up to 0.3 m high
SIGMA = 14  # metres; about a third of the shortest vertical curve seen in the survey


def between(rows, s, column):
    for a, b in zip(rows, rows[1:]):
        if a[0] <= s <= b[0]:
            return a[column] + (b[column] - a[column]) * (s - a[0]) / ((b[0] - a[0]) or 1)
    raise ValueError(f"no data at {s}")


def height(samples, s):
    """Local straight-line fit, so a steady grade is not flattened at a gap or an end."""
    w = [(math.exp(-(((q[0] - s) / SIGMA) ** 2) / 2), q[0] - s, q[1]) for q in samples if abs(q[0] - s) < 4 * SIGMA]
    a, b, c = (sum(k * d**n for k, d, _ in w) for n in (0, 1, 2))
    p, q = sum(k * h for k, _, h in w), sum(k * d * h for k, d, h in w)
    return (c * p - b * q) / (a * c - b * b)


def build(survey, lengths=LENGTH):
    tracks = []
    for t in survey["tracks"]:
        length = lengths[t["route"]]
        fit = [q for q in t["samples"] if q[0] % 8 == 0 and q[2] >= LEAST]
        stations = sorted({*range(0, length + 1, 2), *(p[0] for p in t["axis"] if 0 < p[0] < length)})
        rows = [[s, round(between(t["axis"], s, 1), 2), round(height(fit, s) - ZERO, 3), round(between(t["axis"], s, 2), 2)] for s in stations]
        used = [q[0] for q in fit if 0 <= q[0] <= length]
        tracks.append({
            "track": t["track"], "route": t["route"], "direction": t["direction"], "directionTier": "inferred",
            "ways": t["ways"], "physicalRailheadM": None,
            "scope": "surveyed bed or deck top; railhead not measured",
            "anchors": len(used), "maxAnchorGapM": max(b - a for a, b in zip(used, used[1:])),
            "rows": rows,
        })
    return tracks


if __name__ == "__main__":
    survey = json.loads((HERE / "survey.json").read_text())
    tracks = build(survey)
    (HERE / "profile.json").write_text(json.dumps(tracks, separators=(",", ":")) + "\n")
    for t in tracks:
        g = [(b[2] - a[2]) / (b[0] - a[0]) * 100 for a, b in zip(t["rows"], t["rows"][1:]) if b[0] - a[0] > 0.5]
        print(t["track"], len(t["rows"]), "rows, grade %.2f to %.2f%%, gap %d m" % (min(g), max(g), t["maxAnchorGapM"]))
