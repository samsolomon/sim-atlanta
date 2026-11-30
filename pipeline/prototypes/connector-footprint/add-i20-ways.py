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

with gzip.open(here.parent / "square-board/source/south-band.json.gz") as src:
    elements = json.load(src)["elements"]
nodes = {e["id"]: point(e["lon"], e["lat"]) for e in elements if e["type"] == "node"}
roads = {e["id"]: e for e in elements if e["type"] == "way" and e.get("tags", {}).get("highway") in ("motorway", "motorway_link")}

# I-20's mainline, then every ramp reachable from it end to end (as extract-ways.py walks the Connector's).
selected = {k for k, e in roads.items() if e["tags"].get("name") == "Ralph David Abernathy Freeway"}
while True:
    ends = {tuple(nodes[roads[k]["nodes"][i]]) for k in selected for i in (0, -1)}
    ends |= {tuple(nodes[n]) for k in selected if roads[k]["tags"]["highway"] == "motorway" for n in roads[k]["nodes"]}
    more = {k for k, e in roads.items() if e["tags"]["highway"] == "motorway_link"
            and (tuple(nodes[e["nodes"][0]]) in ends or tuple(nodes[e["nodes"][-1]]) in ends)}
    if more <= selected:
        break
    selected |= more

# A TIGER-imported ramp at the west interchange carries tunnel=yes, layer=-1, but no structure
# crosses it in OSM or the board's roads: open road, drawn and driven at grade.
open_road = {38964550}

out = here / "ways.json"
ways = json.loads(out.read_text())
added = 0
for k in sorted(selected):
    if str(k) in ways:
        continue
    # Only ways that reach the City square (the south band ends at z = 1100): ramps wholly beyond
    # it wait for the south extension.
    if not any(-1000 < x < 1800 and 700 < z < 1100 for x, z in (nodes[n] for n in roads[k]["nodes"])):
        continue
    tags = roads[k]["tags"]
    concealed = (tags.get("covered") == "yes" or tags.get("tunnel") in ("yes", "building_passage")) and k not in open_road
    ways[str(k)] = dict(version=roads[k]["version"], lanes=int(tags.get("lanes", 1)),
        link=tags["highway"] == "motorway_link", kind="tunnel" if concealed
        else "bridge" if tags.get("bridge") == "yes" else "ground",
        hov=tags.get("hov") == "designated", road="I-20", pts=[nodes[n] for n in roads[k]["nodes"]])
    added += 1
out.write_text("{\n" + ",\n".join(f'  "{k}":' + json.dumps(ways[k], separators=(",", ":"))
                                  for k in sorted(ways, key=int)) + "\n}\n")
print(f"added {added} I-20 ways; {len(ways)} in all")
