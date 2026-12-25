"""Opt-in offline terrain input for the City tile bake. Never writes Vite public data."""
import hashlib
import json
from pathlib import Path

import numpy as np

SOURCE = Path(__file__).resolve().parents[1] / "prototypes"
BOARD = (-1000, -6500, 3500, 1500)
STEP = 5


def lattice(level):
    if level not in range(7):
        raise ValueError(level)
    indices = range(16 >> level, (59 >> level) + 1)
    size = 800 << level
    for j in indices:
        for i in indices:
            x, z = -30600 + i * size, -32100 + j * size
            yield f"{level}/{i}/{j}", (x, z, x + size, z + size)


def coverage(board=BOARD):
    left, top, right, bottom = board
    for level in range(7):
        for key, (x, z, end_x, end_z) in lattice(level):
            box = max(left, x), max(top, z), min(right, end_x), min(bottom, end_z)
            if box[0] < box[2] and box[1] < box[3]:
                yield key, box


def window(box):
    x, z, end_x, end_z = box
    left, top, right, bottom = BOARD
    if not (left <= x < end_x <= right and top <= z < end_z <= bottom
            and all(v % STEP == 0 for v in box)):
        raise ValueError(box)
    return np.s_[(z-top)//STEP:(end_z-top)//STEP+1, (x-left)//STEP:(end_x-left)//STEP+1]


def terrain():
    """Reject conflicting or missing nodes before computing any gradients."""
    left, top, right, bottom = BOARD
    grid = np.full(((bottom-top)//STEP+1, (right-left)//STEP+1), -32768, dtype="<i2")
    sources = [SOURCE / "downtown-ground", SOURCE / "king-memorial/ground",
               SOURCE / "sweet-auburn/ground"]
    sources.extend(sorted(p.parent for p in (SOURCE / "square-board").glob("*/ground.json")))
    for path in sources:
        meta = json.loads((path / "ground.json").read_text())
        raw = (path / "ground.i16").read_bytes()
        if (meta["stepM"], meta["scaleM"], meta["offsetM"], meta["noDataCount"],
                meta["sha256"]) != (STEP, 0.1, 0, 0, hashlib.sha256(raw).hexdigest()):
            raise ValueError(f"Unexpected terrain input {path}")
        values = np.frombuffer(raw, dtype="<i2").reshape(meta["rows"], meta["cols"])
        bounds = tuple(meta["bounds"][k] for k in ("minX", "minZ", "maxX", "maxZ"))
        if any(int(v) != v for v in bounds):
            raise ValueError(f"Non-integral bounds {path}")
        out = grid[window(tuple(map(int, bounds)))]
        if out.shape != values.shape or np.any((out != -32768) & (out != values)):
            raise ValueError(f"Conflicting terrain at {path}")
        out[:] = values
    if np.any(grid == -32768):
        raise ValueError("Incomplete terrain")
    return grid
