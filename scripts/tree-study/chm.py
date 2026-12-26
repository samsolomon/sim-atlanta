"""Study only (#1280): raw canopy-height crop for one camera area against the crowns City ships.
chm.py NAME CX CZ HALF OUT.json   (run from the repo root with the pipeline venv)"""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, "pipeline/scripts")
from vignette_trees import fetch_crop
from expanded_canopy import sample
name, cx, cz, half, out = sys.argv[1], *map(int, sys.argv[2:5]), sys.argv[5]
x0, x1, z0, z1 = cx - half, cx + half, cz - half, cz + half
H = np.zeros((z1 - z0, x1 - x0), np.uint8)
for key in ("032002311", "032003200"):
    try:
        chm, valid, tr = fetch_crop("study-" + name, (x0, x1), (z0, z1), key)
        sample(np.where(valid, chm, 0), tr, 3857, H, x0, z0)
    except Exception as e:
        print(name, key, "skipped:", type(e).__name__, e)
rows = []
for f in Path("web/public/data/scene/square-board").glob("*/context.json"):
    c = json.loads(f.read_text()); low = c.get("treeLowCount") or 0
    for i, (x, z, h, r) in enumerate(c["trees"]):
        if not (x0 + 12 < x < x1 - 12 and z0 + 12 < z < z1 - 12): continue
        j, k = int(x - x0), int(z - z0); R = int(np.ceil(r))
        yy, xx = np.ogrid[-R:R + 1, -R:R + 1]
        inside = H[k - R:k + R + 1, j - R:j + R + 1][yy**2 + xx**2 <= r * r]
        at = int(H[k - 2:k + 3, j - 2:j + 3].max())
        rows.append(dict(x=x, z=z, h=h, r=r, low=i < low, crownMax=int(inside.max()), at=at, row=c["name"]))
cells = H[H >= 4]
json.dump(dict(name=name, hist=np.bincount(cells, minlength=45).tolist(), rows=rows), open(out, "w"))
h = np.array([t["h"] for t in rows]); m = np.array([t["crownMax"] for t in rows])
print(name, "cells>=4m", cells.size, "p50/90/99/max", *np.percentile(cells, [50, 90, 99, 100]), "| crowns", len(rows), "h", *np.percentile(h, [50, 90, 99, 100]).round(1),
      "| max in crown disc", *np.percentile(m, [50, 90, 99, 100]), "| h below disc max by >=2 m", f"{(m - h >= 2).mean():.0%}", ">=5 m", f"{(m - h >= 5).mean():.0%}")
