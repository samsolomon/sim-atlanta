"""Study only (#1280): summarise measure.mjs output. report.py DIR"""
import json, sys, glob
from pathlib import Path
import statistics as st
D = Path(sys.argv[1])
M = {k: json.loads((D / f"m-{k}.json").read_text())[k] for k in ("high-jan", "high-june", "low-jan", "low-june")}
H = {}
for f in glob.glob("web/public/data/scene/square-board/*/context.json"):
    for x, z, h, r in json.load(open(f))["trees"]: H[round(x * 10), round(z * 10)] = (h, r)
key = lambda t: (round(t["x"] * 10), round(t["z"] * 10))
def q(a, p): a = sorted(a); return a[int(p * (len(a) - 1))] if a else float("nan")
row = lambda a, d=1: " / ".join(f"{q(a, p):.{d}f}" for p in (.1, .5, .9))
out = {}
for tier in ("high", "low"):
    leaf = {key(t): t for t in M[f"{tier}-june"]["trees"]}
    for view in ("sherwood", "ansley", "loring"):
        m = M[f"{tier}-jan"]; s = m["seen"][view]; ts = []
        for i, vpx, ppm in s["trees"]:
            t = m["trees"][i]; k = key(t); mapped = H.get(k)
            if t["kind"] == "pine" or not t.get("bare"): continue
            L = leaf.get(k, {}); into = .65 * 2.3 * t["s"]
            ts.append(dict(h=mapped and mapped[0], r=mapped and mapped[1], s=t["s"], th=t["trunk"] - into, base=t["limbBase"], limbTop=t["limbTop"], veilTop=t["veilTop"],
              veilR=t["veilR"], limbR=t["limbR"], leafTop=L.get("leafTop"), leafBase=L.get("leafBase"), leafR=L.get("leafR"), vpx=vpx, ppm=ppm))
        P = lambda f, d=1: row([f(t) for t in ts if t["h"] and t["leafTop"]], d)
        n = len(ts); mp = [t for t in ts if t["h"] and t["leafTop"]]
        print(f"\n== {tier} {view}: {len(s['trees'])} trees in frame, {n} bare, fov {s['fov']}, p10/p50/p90")
        print(" map height m         ", P(lambda t: t["h"])); print(" map crown radius m   ", P(lambda t: t["r"]))
        print(" June top m           ", P(lambda t: t["leafTop"])); print(" June lowest leaf m   ", P(lambda t: t["leafBase"]))
        print(" Jan limb top m       ", P(lambda t: t["limbTop"])); print(" Jan veil top m       ", P(lambda t: t["veilTop"]))
        print(" Jan crown base m     ", P(lambda t: t["base"])); print(" Jan base / Jan limb top", P(lambda t: t["base"] / t["limbTop"], 2))
        print(" Jan limb top / map h ", P(lambda t: t["limbTop"] / t["h"], 2)); print(" Jan veil top / map h ", P(lambda t: t["veilTop"] / t["h"], 2))
        print(" Jan width / height   ", P(lambda t: 2 * t["veilR"] / t["veilTop"], 2)); print(" June width / height  ", P(lambda t: 2 * t["leafR"] / t["leafTop"], 2))
        print(" trunk width px (mean)", P(lambda t: .32 * t["s"] * t["ppm"], 2)); print(" clear trunk px tall  ", P(lambda t: t["base"] * t["vpx"], 1)); print(" whole tree px tall   ", P(lambda t: t["veilTop"] * t["vpx"], 1)); print(" crown px wide        ", P(lambda t: 2 * t["veilR"] * t["ppm"], 1))
        print(f" at 1.2 m trunk floor  {sum(t['th'] < 1.21 for t in mp)/len(mp):.0%};  s at 4.5 cap {sum(abs(t['s']-4.5)<.01 for t in mp)/len(mp):.0%};  crown radius at 10 m bake cap {sum(t['r']>=10 for t in mp)/len(mp):.0%}")
        tall = sorted(mp, key=lambda t: -t["h"])[:max(1, len(mp) // 10)]
        print(f" tallest tenth: map h {row([t['h'] for t in tall])}, Jan veil top {row([t['veilTop'] for t in tall])}, Jan limb top {row([t['limbTop'] for t in tall])}, clear trunk {row([t['base'] for t in tall])}")
        out[f"{tier}-{view}"] = ts
json.dump(out, open(D / "summary.json", "w"))
print("\nfallback heights (1.8 r + 1.5 where the map reads under 4 m), Low subset losses:")
for f in sorted(glob.glob("web/public/data/scene/square-board/*/context.json")):
    c = json.load(open(f)); T = c["trees"]; n = c["treeLowCount"]
    fb = sum(abs(h - round(1.8 * r + 1.5, 1)) < .11 and abs(h - round(h)) > .01 for _, _, h, r in T)
    tall = q([t[2] for t in T], .9); hi = [i for i, t in enumerate(T) if t[2] >= tall]
    print(f" {c['name']:18} {len(T):5} crowns, non-integer heights matching fallback {fb/len(T):5.0%}, radius cap {sum(t[3]>=10 for t in T)/len(T):4.0%}, tallest-tenth (>= {tall:.0f} m) dropped on Low {sum(i>=n for i in hi)/len(hi):.0%} of {len(hi)}")
