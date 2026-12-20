"""Add I-20 (the Ralph David Abernathy Freeway) and its connected ramps to ways.json.

Road kit step 3: the I-20/Connector junction's decks are drawn from these ways as directed
carriageways with lanes, gores and zones, like the Connector's. The source is the frozen
south-band board archive (square-board/source/south-band.json.gz), so the result does not depend
on a fresh OSM pull. Ways already in ways.json keep their frozen record. Run after extract-ways.py.
"""
import gzip
import json
import math
from pathlib import Path

here = Path(__file__).parent
scale = 6371008.8 * math.pi / 180
def point(lon, lat):
    return [round((float(lon) + 84.3916) * scale * math.cos(math.radians(33.7539)), 2),
            round((33.7539 - float(lat)) * scale, 2)]

# The south band's archive, then row 1's (summerhill-north, z 1100..1500; I-20 row 1 road prep,
# coordinator 2026-11-30). A way in both keeps one record: the API returns a way's every node.
def load(*names, source="source"):
    elements = []
    for name in names:
        with gzip.open(here.parent / f"square-board/{source}/{name}.json.gz") as src:
            elements += json.load(src)["elements"]
    nodes = {e["id"]: point(e["lon"], e["lat"]) for e in elements if e["type"] == "node"}
    roads = {e["id"]: e for e in elements if e["type"] == "way" and e.get("tags", {}).get("highway") in ("motorway", "motorway_link")}
    return nodes, {k: e for k, e in roads.items() if all(n in nodes for n in e["nodes"])}

# The first pass (the City square) walks the south band's archive alone, as it always has; row 1
# adds its own archive.
nodes, roads = load("south-band")
square_roads = roads

def reachable(seeds):
    """Every ramp reachable end to end from the seeds (as extract-ways.py walks the Connector's)."""
    selected = set(seeds)
    while True:
        ends = {tuple(nodes[roads[k]["nodes"][i]]) for k in selected for i in (0, -1)}
        ends |= {tuple(nodes[n]) for k in selected if roads[k]["tags"]["highway"] == "motorway" for n in roads[k]["nodes"]}
        more = {k for k, e in roads.items() if e["tags"]["highway"] == "motorway_link"
                and (tuple(nodes[e["nodes"][0]]) in ends or tuple(nodes[e["nodes"][-1]]) in ends)}
        if more <= selected:
            return selected
        selected |= more

touches = lambda k, z0, z1: any(-1000 < x < 1800 and z0 < z < z1 for x, z in (nodes[n] for n in roads[k]["nodes"]))
# I-20's mainline and its ramps that reach the City square (the first pass).
selected = {k for k in reachable(k for k, e in roads.items() if e["tags"].get("name") == "Ralph David Abernathy Freeway") if touches(k, 700, 1100)}
nodes, roads = load("south-band", "summerhill-north")
# Row 1's interchange: ramps that meet the Downtown Connector first, the Connector itself south of
# the square, and every motorway and link way touching the row (south-band-plan.md counts 58), reachable
# or not (an HOV ramp, 793956996 -> 39160317, leaves the network for a surface street).
south = reachable(k for k, e in roads.items() if e["tags"].get("name") == "Downtown Connector" and any(z > 1100 for _, z in (nodes[n] for n in e["nodes"])))
selected |= {k for k in south | set(roads) if touches(k, 1100, 1500)}

# The x=1800 and z=1100 clips split whole ways. Keep whole sections through
# their next lane changes, then let each row clip the very same pavement.
east_nodes, east_roads = load("east-s10", "east-s11", source="source-east")
nodes.update(east_nodes)
roads.update(east_roads)
for k, e in east_roads.items():
    # Keep standalone bridge owners (the Boulevard return) out of the ground graph.
    if e["tags"].get("bridge") == "yes":
        continue
    points = [nodes[n] for n in e["nodes"]]
    if any(min(a[0], b[0]) <= 3500 and max(a[0], b[0]) >= 1800 and
           min(a[1], b[1]) <= 1500 and max(a[1], b[1]) >= 280 for a, b in zip(points, points[1:])):
        selected.add(k)

# A TIGER-imported ramp at the west interchange carries tunnel=yes, layer=-1, but no structure
# crosses it in OSM or the board's roads: open road, drawn and driven at grade.
open_road = {38964550}

out = here / "ways.json"
ways = json.loads(out.read_text())
added = 0
for k in sorted(selected):
    if str(k) in ways:
        continue
    tags = roads[k]["tags"]
    concealed = (tags.get("covered") == "yes" or tags.get("tunnel") in ("yes", "building_passage")) and k not in open_road
    ways[str(k)] = dict(version=roads[k]["version"], lanes=int(tags.get("lanes", 1)),
        link=tags["highway"] == "motorway_link", kind="tunnel" if concealed
        else "bridge" if tags.get("bridge") == "yes" else "ground",
        hov=tags.get("hov") == "designated", pts=[nodes[n] for n in roads[k]["nodes"]])
    # The Connector's own mainline is the Connector; the rest is I-20 and its interchange ramps,
    # unsurveyed, so the Connector's surveyed edges stay off them.
    if tags.get("name") != "Downtown Connector":
        ways[str(k)] = dict(ways[str(k)], road="I-20")
    added += 1
out.write_text("{\n" + ",\n".join(f'  "{k}":' + json.dumps(ways[k], separators=(",", ":"))
                                  for k in sorted(ways, key=int)) + "\n}\n")
print(f"added {added} I-20 and row 1 ways; {len(ways)} in all")
