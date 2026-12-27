"""overlaps.py MAIN.json BRANCH.json : bare crowns and limbs over streets, tracks and roofs, from measure.mjs. Needs Shapely.
Run from the repository root with staged data. Limbs are the six drawn limbs' centre lines. Heights are above the tree's
own ground, so slopes add error; roof heights are City's data, or floors x 3.2 m, or 5 m where neither is known.
Exits 1 if the branch puts a crown over a street, track or roof that main's bare crown did not reach."""
import glob, json, math, sys
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
WALK = ("footway", "steps", "path", "pedestrian", "cycleway")
V = {"main": json.load(open(sys.argv[1])), "branch": json.load(open(sys.argv[2]))}
main = V["main"]
streets = [LineString(r["pts"]).buffer(r["w"] / 2, cap_style=2) for r in main["roads"] if r["cls"] not in WALK and not r["bridge"]]
roofs, tops, tracks, seen, boxes = [], [], [], set(), []
for f in glob.glob("web/public/data/scene/square-board/*/context.json"):
    c = json.load(open(f)); b = c["bounds"]
    if c["name"] in main["names"] or f.split("/")[-2] in main["names"]: boxes.append((b["minX"], b["maxX"], b["minZ"], b["maxZ"]))
    for b in c["buildings"]:
        g = Polygon(b["rings"][0], b["rings"][1:]).buffer(0)
        if not g.is_empty: roofs.append(g); tops.append(b.get("h") or (b["floors"] * 3.2 if b.get("floors") else 5))
    for r in (c.get("terrainTransport") or {}).get("rail", []) + [r for r in c.get("rail", []) if isinstance(r, dict)]:
        k = (r.get("id"), str(r["pts"][0]))
        if r.get("kind") == "tunnel" or r.get("tunnel") or k in seen: continue
        seen.add(k); tracks.append(LineString(r["pts"]).buffer(2.2, cap_style=2))
geo = {"street": streets, "track": tracks, "roof": roofs}; index = {k: STRtree(g) for k, g in geo.items()}
def limbs(t, tilt):
    for i, a in enumerate(tilt):
        b = i / 6 * 2 * math.pi + t["yaw"]
        for f in (.25, .5, .75, 1): yield t["x"] + 1.6 * f * math.sin(a) * math.sin(b) * t["w"], t["base"] + 1.6 * f * math.cos(a) * t["h"], t["z"] + 1.6 * f * math.sin(a) * math.cos(b) * t["w"]
V["June crown"] = {**main, "trees": [{**t, "w": t["june"] / 1.4} for t in main["trees"]]}
out = {}
for v, d in V.items():
    n = dict.fromkeys(["bare trees", "crown over street", "limb under 4.5 m over street", "crown over track", "limb under 7 m over track", "crown over roof", "limb inside a building"], 0); hits = {}
    for t in d["trees"]:
        # Downtown, King Memorial and Sweet Auburn keep their streets elsewhere.
        if not any(a <= t["x"] < b and e <= t["z"] < f for a, b, e, f in boxes): continue
        n["bare trees"] += 1; c = Point(t["x"], t["z"]).buffer(1.4 * t["w"]); ls = None
        for kind, label, low in (("street", "limb under 4.5 m over street", 4.5), ("track", "limb under 7 m over track", 7), ("roof", "limb inside a building", None)):
            near = [i for i in index[kind].query(c) if geo[kind][i].intersects(c)]
            if not near: continue
            n[f"crown over {kind}"] += 1; hits.setdefault(f"crown over {kind}", set()).add((t["x"], t["z"])); ls = ls or list(limbs(t, d["tilt"]))
            if v != "June crown" and any(y < (tops[i] if low is None else low) and geo[kind][i].contains(Point(x, z)) for i in near for x, y, z in ls):
                n[label] += 1; hits.setdefault(label, set()).add((t["x"], t["z"]))
    out[v] = (n, hits)
print("tracks", len(tracks), "| roofs", len(roofs)); print("| |", " | ".join(V), "|")
for k in out["main"][0]: print("|", k, "|", " | ".join(f"{out[v][0][k]:,}" for v in V), "|")
bad = 0
for k in out["main"][0]:
    if k == "bare trees": continue
    was, now = out["main"][1].get(k, set()), out["branch"][1].get(k, set())
    new = sorted(now - was); bad += bool(new) and k.startswith("crown"); print(f"{k}: {len(new)} new, {len(was - now)} gone", new[:6])
sys.exit(bool(bad))
