"""Study only (#1280): overlaps.py DIR TIER : bare crowns and limbs against streets, tracks and roofs, today and in each variant.
Limbs are the six drawn limbs' centre lines. Heights are above the tree's own ground, so slopes add error; roof heights are
City's data, or floors x 3.2 m, or 5 m where neither is known."""
import json, sys, glob, gzip, math
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
D, q = sys.argv[1:3]; WALK = ("footway", "steps", "path", "pedestrian", "cycleway")
V = {v: json.load(open(f"{D}/{q}-{v}.json")) for v in ("a", "g", "n1", "n2")}
streets = [LineString(r["pts"]).buffer(r["w"] / 2, cap_style=2) for r in V["a"]["roads"] if r["cls"] not in WALK and not r["bridge"]]
roofs, tops, tracks, seen, boxes = [], [], [], set(), []
for f in glob.glob("web/public/data/scene/square-board/*/context.json"):
    c = json.load(open(f)); b = c["bounds"]
    if c["name"] in V["a"]["names"] or f.split('/')[-2] in V["a"]["names"]: boxes.append((b["minX"], b["maxX"], b["minZ"], b["maxZ"]))
    for b in c["buildings"]:
        g = Polygon(b["rings"][0], b["rings"][1:]).buffer(0)
        if not g.is_empty: roofs.append(g); tops.append(b.get("h") or (b["floors"] * 3.2 if b.get("floors") else 5))
    for r in (c.get("terrainTransport") or {}).get("rail", []) + [r for r in c.get("rail", []) if isinstance(r, dict)]:
        k = (r.get("id"), str(r["pts"][0]))
        if r.get("kind") == "tunnel" or r.get("tunnel") or k in seen: continue
        seen.add(k); tracks.append(LineString(r["pts"]).buffer(2.2, cap_style=2))
T = {"street": STRtree(streets), "track": STRtree(tracks), "roof": STRtree(roofs)}; geo = {"street": streets, "track": tracks, "roof": roofs}
def limbs(t, tilt):
    for i, a in enumerate(tilt):
        b = i / 6 * 2 * math.pi + t["yaw"]
        for f in (.25, .5, .75, 1): yield t["x"] + 1.6 * f * math.sin(a) * math.sin(b) * t["w"], t["base"] + 1.6 * f * math.cos(a) * t["h"], t["z"] + 1.6 * f * math.sin(a) * math.cos(b) * t["w"]
V["june"] = {**V["a"], "trees": [{**t, "w": t["june"] / 1.4} for t in V["a"]["trees"]]}  # today's leaf crown, for scale: crowns only
out = {}
for v, d in V.items():
    n = dict.fromkeys(["bare trees", "crown over street", "limb under 4.5 m over street", "crown over track", "limb under 7 m over track", "crown over roof", "limb inside a building", "wider than today's June crown"], 0); hits = {}
    for t in d["trees"]:
        if not any(a <= t["x"] < b and e <= t["z"] < f for a, b, e, f in boxes): continue  # downtown, King and Auburn keep their streets elsewhere
        n["bare trees"] += 1; c = Point(t["x"], t["z"]).buffer(1.4 * t["w"]); ls = None
        n["wider than today's June crown"] += 1.4 * t["w"] > t["june"] + .05 if v != "g" else 0
        for kind, label, low in (("street", "limb under 4.5 m over street", 4.5), ("track", "limb under 7 m over track", 7), ("roof", "limb inside a building", None)):
            near = [i for i in T[kind].query(c) if geo[kind][i].intersects(c)]
            if not near: continue
            n[f"crown over {kind}"] += 1; hits.setdefault(f"crown over {kind}", []).append((t["x"], t["z"], t["group"])); ls = ls or list(limbs(t, d["tilt"]))
            if v != "june" and any(y < (tops[i] if low is None else low) and geo[kind][i].contains(Point(x, z)) for i in near for x, y, z in ls):
                n[label] += 1; hits.setdefault(label, []).append((t["x"], t["z"], t["group"]))
    out[v] = (n, hits)
print(q, "| tracks", len(tracks), "| roofs", len(roofs)); print("| |", " | ".join(V), "|")
for k in out["a"][0]: print("|", k, "|", " | ".join(f"{out[v][0][k]:,}" for v in V), "|")
A = {l: {(x, z) for x, z, _ in h} for l, h in out["a"][1].items()}
for v in ("n1", "n2"):
    for l, h in out[v][1].items():
        J = {(x, z) for x, z, _ in out["june"][1].get(l, [])}; print(v, l, "beyond June:", sum((x, z) not in J for x, z, _ in h)) if "crown" in l else None
        new = [t for t in h if (t[0], t[1]) not in A.get(l, set())]; print(v, l, "new:", len(new), "gone:", len(A.get(l, set()) - {(x, z) for x, z, _ in h}), new[:6])
json.dump({v: o[1] for v, o in out.items()}, open(f"{D}/hits-{q}.json", "w"))
