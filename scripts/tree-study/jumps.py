"""Study only (#1280): jumps.py DIR TIER : largest one-day change in each tree's drawn top and width across the seasons."""
import json, sys
import numpy as np
D, q = sys.argv[1:3]
for season, d0 in (("fall", 303), ("spring", 50)):
    for v in ("a", "n1", "n2"):
        try: R = json.load(open(f"{D}/series-{season}-{q}-{v}.json"))
        except FileNotFoundError: continue
        for f, name in (("top", "top height"), ("r", "crown width")):
            A = np.array([t[f] for t in R]) * (2 if f == "r" else 1); J = np.abs(np.diff(A, axis=1)); m = J.max(1); rel = (J / np.maximum(A[:, :-1], 1)).max(1)
            i = int(m.argmax()); k = int(J[i].argmax())
            print(f"{season} {q} {v} {name}: biggest one-day step per tree, median {np.median(m):.2f} m, p99 {np.quantile(m,.99):.2f} m, max {m.max():.2f} m (tree {R[i]['x']},{R[i]['z']} {R[i]['group']} kept={R[i]['kept']} day {d0+k} {A[i][k]:.1f}->{A[i][k+1]:.1f}); over 1 m: {(m>1).mean():.0%}; over 15%: {(rel>.15).mean():.1%} of {len(R)}, of which blossom trees {sum(bool(t.get('blossom')) for t, x in zip(R, rel) if x > .15)} of {(rel>.15).sum()}")
