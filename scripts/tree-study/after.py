"""Study only (#1280): after.py DATA_DIR : winter shape today and in b and g, and how far g's crowns pass the bake's radius."""
import json, sys, glob
from pathlib import Path
D = Path(sys.argv[1]); B = []
for f in glob.glob("web/public/data/scene/square-board/brookwood-*/context.json"):
    c = json.load(open(f)); B += [b["rings"][0] for b in c["buildings"]]
q = lambda a, p: sorted(a)[int(p*(len(a)-1))]
def seg(px, pz, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]; l = dx*dx+dz*dz; t = max(0, min(1, ((px-a[0])*dx+(pz-a[1])*dz)/l)) if l else 0
    return ((px-a[0]-t*dx)**2+(pz-a[1]-t*dz)**2)**.5
views = dict(sherwood=(911, -5151), ansley=(1128, -4347))
for v, (cx, cz) in views.items():
    near = [r for r in B if abs(r[0][0]-cx) < 330 and abs(r[0][1]-cz) < 330]
    for m in "abg":
        T = [t for t in json.load(open(D / f"trees-{m}.json")) if abs(t["x"]-cx) < 250 and abs(t["z"]-cz) < 250 and t.get("bare")]
        J = [t for t in json.load(open(D / f"trees-{m}-june.json")) if abs(t["x"]-cx) < 250 and abs(t["z"]-cz) < 250 and "leafR" in t]
        over = sum(t["leafR"] > min(seg(t["x"], t["z"], r[i-1], r[i]) for r in near for i in range(len(r))) for t in J)
        print(f"{v} {m}: {len(T)} bare; veil top p50/p90/max {q([t['veilTop'] for t in T],.5):.1f}/{q([t['veilTop'] for t in T],.9):.1f}/{q([t['veilTop'] for t in T],1):.1f} m; crown base p50 {q([t['limbBase'] for t in T],.5):.1f}; width/height p50 {q([2*t['veilR']/t['veilTop'] for t in T],.5):.2f}; >=24 m {sum(t['veilTop']>=23.5 for t in T)}; crowns reaching over a building outline {over} of {len(J)} ({over/len(J):.0%}) in June")
