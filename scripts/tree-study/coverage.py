"""Study only (#1280): coverage.py STILLS : share of each view that the trees hide (pixels that change when trees are not drawn)."""
import sys, glob, os
import numpy as np
from PIL import Image
S = sys.argv[1]; rows = {}
load = lambda p: np.asarray(Image.open(p).convert("RGB")).astype(int)
for p in sorted(glob.glob(S + "/*-notrees.png")):
    n = os.path.basename(p)[:-12]; a, b = load(f"{S}/{n}.png"), load(p)
    d = np.abs(a - b).max(2); view, date, q, v = n.rsplit("-", 3)
    # over 45: mostly hidden (limbs, evergreens); over 14: also tinted by a see-through crown. Grain is about 6.
    rows.setdefault((view, date, q), {})[v] = ((d > 14).mean(), (d > 45).mean())
for k, r in rows.items(): print(*k, *(f"{v}: {x:.1%} touched, {y:.1%} strongly" for v, (x, y) in r.items()), sep=" | ")
