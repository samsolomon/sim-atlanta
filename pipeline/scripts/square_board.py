"""Rebuild the square-board sections and south rows from the archived OSM maps and pinned DEM."""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path

import downtown_terrain as terrain
from king_memorial_context import extract_context
from terrain_transport import clip_runs, osm_row_rail
from vignette import K, LAT0, LON0, MIDTOWN_ROWS, R, ROOT, VIGNETTES, project

PACK = Path(ROOT) / "pipeline/prototypes/square-board"
DOWNTOWN = PACK.parent / "downtown-ground"
KING = PACK.parent / "king-memorial/ground"
AUBURN = PACK.parent / "sweet-auburn/ground"
# South of today's board (docs/south-band-plan.md): each row's northern neighbour, which its terrain
# must match node for node, and the buildings its context leaves out.
SOUTH_ROWS = {"summerhill-north": "south-band"}
# Rows with active physical rail in the archived maps.
PHYSICAL_RAIL_ROWS = {
    "r16", "brookwood-station", "brookwood-south", "midtown-upper", "midtown-central",
    "midtown-south", "north-band", "south-band", "summerhill-north", "east-s1", "east-s9", "east-s10",
}
# East of today's board (docs/east-extension-plan.md): each row's western neighbour, held to the same rules.
# Parents are City board ids (web/src/square-board/sections.ts). S10 meets King, the south corner and the
# south band along x 1800; it stands on King, the first the plan names.
EAST_ROWS = {
    "east-s1": "r16", "east-s2": "brookwood-station", "east-s3": "brookwood-south", "east-s4": "midtown-upper",
    "east-s5": "midtown-central", "east-s6": "midtown-south", "east-s7": "north-band", "east-s8": "north-corner",
    "east-s9": "auburn", "east-s10": "king", "east-s11": "summerhill-north"}
ROW_PARENTS = {**SOUTH_ROWS, **EAST_ROWS}
# A row that also meets a second board: S7 reaches north of z -1700, beside Midtown South.
ROW_ALSO = {"east-s7": "midtown-south"}
# Archives that were not fetched as one box (the S6/S7 seam moved from z -1700 on 2026-12-07). Remove a
# row's entry when fetch_east_osm.py archives it again.
ASSEMBLED = {
    "east-s6": "the archive fetched for z -2500 to -1700; the row now ends at z -1930",
    "east-s7": "cut from the archives fetched for z -2500 to -1700 and -1700 to -1300"}
# Where a parent's published files live. Sweet Auburn and King Memorial predate the square-board packs.
PARENT_DIRS = {"auburn": (PACK.parent / "sweet-auburn", AUBURN), "king": (PACK.parent / "king-memorial", KING)}


def parent_context(name):
    """The row's parent's published context.json."""
    parent = ROW_PARENTS[name]
    return (PARENT_DIRS[parent][0] if parent in PARENT_DIRS else PACK / parent) / "context.json"


def parent_ground(name):
    """The directory holding the row's parent's ground.json and ground.i16."""
    parent = ROW_PARENTS[name]
    return PARENT_DIRS[parent][1] if parent in PARENT_DIRS else PACK / parent
EXCLUDED = {"summerhill-north": {
    "osm:way:271021207": "Lemuel P. Grant Mansion crosses z 1500 by 3.4 m; it comes with row 2 (Sam, 2026-11-29)"}}
# An Overture height is an estimate. On a small footprint, one above City's tallest house
# (web/src/city/residential.ts) is tree canopy more often than roof; one under a storey is no
# building. Both are dropped, and the building keeps City's default height.
SMALL_M2, SMALL_MAX_M, MIN_HEIGHT_M = 300, 14, 2.5


def source_path(name):
    """A row's archived OSM map. East rows keep theirs apart: scripts that glob source/ (crowns,
    land use) read today's boards only."""
    return PACK / ("source-east" if name in EAST_ROWS else "source") / f"{name}.json.gz"


def bbox(name):
    x0, x1 = VIGNETTES[name]["x"]
    z0, z1 = VIGNETTES[name]["z"]
    pad = 35
    return ",".join(f"{v:.6f}" for v in (
        LON0 + math.degrees((x0-pad)/(R*K)), LAT0 - math.degrees((z1+pad)/R),
        LON0 + math.degrees((x1+pad)/(R*K)), LAT0 - math.degrees((z0-pad)/R)))


def south_freight(raw, bounds):
    """Continue the five mapped surface tracks from Castleberry Hill to the west edge."""
    elements = json.loads(raw)["elements"]
    nodes = {e["id"]: project(e["lon"], e["lat"]) for e in elements if e["type"] == "node"}
    rails = []
    for way in elements:
        tags = way.get("tags", {})
        if way["type"] != "way" or tags.get("railway") != "rail" or tags.get("operator") != "Norfolk Southern Railway":
            continue
        if any(tags.get(key, "no") != "no" for key in ("bridge", "tunnel")):
            continue
        for pts in clip_runs([nodes[i] for i in way["nodes"]], bounds):
            rails.append(dict(kind="ground", cls="standard_gauge", name=tags.get("name"), pts=pts))
    return rails


def with_physical_rail(context, raw):
    """Publish the physical rail ways in a row context without changing its other layers."""
    transport = context.setdefault("terrainTransport", dict(version=1, roads=[], rail=[]))
    if context["name"] == "south-band":
        transport["railFallback"] = south_freight(raw, context["bounds"])
    transport["rail"] = osm_row_rail(raw, context["bounds"])
    return context


def join_heights(buildings, pack, drawn_north=()):
    """Give each building OSM maps no height or levels for its frozen Overture estimate, marked
    `hTier: inferred`. Returns how many were joined by source, and the dropped estimates. Buildings
    in `drawn_north` are left alone: the northern neighbour draws their other half."""
    joined, dropped = {}, []
    for building in buildings:
        ref = building["id"].split("/")[0]
        if (ref in drawn_north or building["h"] is not None or building["floors"] is not None
                or building.get("parts") or ref not in pack["heights"]):
            continue
        height, source, area = pack["heights"][ref]
        if height < MIN_HEIGHT_M or (area < SMALL_M2 and height > SMALL_MAX_M):
            dropped.append([building["id"], height, source, area])
            continue
        building.update(h=height, hTier="inferred")
        joined[source] = joined.get(source, 0) + 1
    return joined, dropped


def row_buildings(name, buildings):
    """A south or east row's buildings from its map's: exclusions removed, height estimates joined.
    A building across the parent's seam keeps the height its published half has, so the two agree."""
    kept = [b for b in buildings if b["id"].split("/")[0] not in EXCLUDED.get(name, {})]
    published = [parent_context(name)] + ([PACK / ROW_ALSO[name] / "context.json"] if name in ROW_ALSO else [])
    parent = {b["id"].split("/")[0]: b for path in published for b in json.loads(path.read_bytes())["buildings"]}
    across = sorted({b["id"].split("/")[0] for b in kept} & set(parent))
    for building in kept:
        ref = building["id"].split("/")[0]
        if ref in parent:
            building.update(h=parent[ref]["h"], floors=parent[ref]["floors"])
    frozen = (PACK / "overture" / f"{name}.json.gz").read_bytes()
    pack = json.loads(gzip.decompress(frozen))
    joined, dropped = join_heights(kept, pack, set(across))
    return kept, dict(release=pack["release"], sha256=hashlib.sha256(frozen).hexdigest(),
                      joined=dict(sorted(joined.items())), dropped=dropped,
                      **{"acrossNorthSeam" if name in SOUTH_ROWS else "acrossWestSeam": across},
                      footprintsNotUsed=sum(bounds_hold(name, x, z) for x, z, _ in pack["notFromOsm"]))


def bounds_hold(name, x, z):
    (x0, x1), (z0, z1) = VIGNETTES[name]["x"], VIGNETTES[name]["z"]
    return x0 <= x <= x1 and z0 <= z <= z1


def heights_note(heights):
    """The context's attribution of its estimated heights."""
    return (f"Overture Maps {heights['release']} (USGS lidar and Microsoft ML Buildings estimates) "
            "where OSM maps no height or levels; inferred.")


def record(name, out, raw, context, heights):
    """The row's acceptance record (docs/expansion-checklist.md): inputs, counts and the hashes of
    the files as written in `out`."""
    sha = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
    buildings, roads = context["buildings"], context["roads"]
    return json.dumps(dict(
        row=name, bounds=context["bounds"], **{"north" if name in SOUTH_ROWS else "west": ROW_PARENTS[name]},
        osm=dict(file=source_path(name).relative_to(PACK).as_posix(), sha256=sha(source_path(name)),
                 jsonSha256=hashlib.sha256(raw).hexdigest(), bbox=bbox(name),
                 **({"assembled": ASSEMBLED[name]} if name in ASSEMBLED else {})),
        overture=dict(file=f"overture/{name}.json.gz", **heights),
        excluded=EXCLUDED.get(name, {}),
        counts=dict(
            buildings=len(buildings),
            heights=dict(osmHeight=sum(b["h"] is not None and "hTier" not in b for b in buildings),
                         osmLevelsOnly=sum(b["h"] is None and b["floors"] is not None for b in buildings),
                         inferred=sum("hTier" in b for b in buildings),
                         cityDefault=sum(b["h"] is None and b["floors"] is None for b in buildings)),
            roads=len(roads), bridgeRuns=sum(r["bridge"] for r in roads),
            tunnelRuns=sum(r["tunnel"] for r in roads), ground=len(context["ground"])),
        outputs={file: sha(out / file) for file in ("ground.json", "ground.i16", "context.json")}), indent=1) + "\n"


def paths_on_old_rail(raw):
    """The Eastside Trail runs on a former rail bed, and OSM keeps `railway=abandoned` on those
    cycleways. extract_context reads any `railway` tag as not a road, so drop it from a highway
    whose railway is gone. East rows only: today's boards' contexts stay as they are."""
    data = json.loads(raw)
    for element in data["elements"]:
        tags = element.get("tags", {})
        if element["type"] == "way" and "highway" in tags and tags.get("railway") in ("abandoned", "disused", "razed"):
            del tags["railway"]
    return json.dumps(data).encode()


def bake_patch(tile, name, north_tile=None):
    out = PACK / name
    reference = DOWNTOWN
    if name in MIDTOWN_ROWS:
        previous = next((key for key, row in MIDTOWN_ROWS.items() if row["minZ"] == MIDTOWN_ROWS[name]["maxZ"]), "north-band")
        reference = PACK / previous
    if name in ROW_PARENTS:
        reference = parent_ground(name)
    out.mkdir(parents=True, exist_ok=True)
    terrain.bake(tile, out, name, reference, north_tile)
    manifest = json.loads((out / "ground.json").read_text())
    if manifest["noDataCount"]:
        raise ValueError(f"{name} extends beyond the valid DEM")
    if name.endswith("-corner"):
        import numpy as np
        heights = np.fromfile(out / "ground.i16", dtype="<i2").reshape(manifest["rows"], manifest["cols"])
        terrain.verify_shared_edge(heights, AUBURN if name == "north-corner" else KING)
        terrain.verify_shared_edge(heights, PACK / name.replace("-corner", "-band"))
    if name in ROW_ALSO:
        import numpy as np
        heights = np.fromfile(out / "ground.i16", dtype="<i2").reshape(manifest["rows"], manifest["cols"])
        terrain.verify_shared_edge(heights, PACK / ROW_ALSO[name])
    raw = gzip.decompress(source_path(name).read_bytes())
    station = dict(station_building="osm:way:265350477", named_deck=38978515) if name == "brookwood-station" else {}
    buildings, roads, ground = extract_context(paths_on_old_rail(raw) if name in EAST_ROWS else raw, manifest["bounds"], water=name in EAST_ROWS, **station)
    for road in roads:
        if road["cls"].endswith("_link"):
            road["cls"], road["sub"] = road["cls"][:-5], "link"
    if name == "east-s6":
        # The seam at z -1930 leaves 0.18 m of North Avenue's west trail bridge here, which City would
        # dress as a second whole bridge with its own heights. S7 holds the bridge.
        roads = [r for r in roads if not (r["bridge"] and sum(math.dist(a, b) for a, b in zip(r["pts"], r["pts"][1:])) < .5)]
    heights = None
    if name in ROW_PARENTS:
        buildings, heights = row_buildings(name, buildings)
    context = dict(name=name, bounds=manifest["bounds"], buildings=buildings, roads=roads,
                   ground=ground, trees=[], rail=[], source=dict(
                       attribution="© OpenStreetMap contributors", sha256=hashlib.sha256(raw).hexdigest(),
                       url="https://api.openstreetmap.org/api/0.6/map.json?bbox="+bbox(name)))
    if name in ASSEMBLED:
        # No one request returns this archive, so name how it was made instead of a URL.
        del context["source"]["url"]
        context["source"]["assembled"] = ASSEMBLED[name]
    if heights:
        context["source"]["heights"] = heights_note(heights)
    if name in PHYSICAL_RAIL_ROWS:
        with_physical_rail(context, raw)
    (out / "context.json").write_text(json.dumps(context, separators=(",", ":"))+"\n")
    if heights:
        (out / "inputs.json").write_text(record(name, out, raw, context, heights))
    print(name, len(buildings), "buildings,", len(roads), "road/path runs")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tile", type=Path)
    parser.add_argument("--section", choices=["north", "south", "midtown", "south-rows", "east-rows"])
    parser.add_argument("--north-tile", type=Path, help="Adjacent pinned x74y375 GeoTIFF for Midtown")
    parser.add_argument("--row", choices=list(MIDTOWN_ROWS), help="Bake a single Midtown row against its predecessor")
    args = parser.parse_args()
    if args.row and args.section != "midtown":
        parser.error("--row requires --section midtown")
    if (args.section in ("midtown", "east-rows")) != (args.north_tile is not None):
        parser.error("--section midtown and east-rows require --north-tile and use it exclusively")
    for section in [args.section] if args.section else ["north", "south"]:
        if section == "midtown":
            names = [args.row] if args.row else list(MIDTOWN_ROWS)
        elif section in ("south-rows", "east-rows"):
            names = list(SOUTH_ROWS if section == "south-rows" else EAST_ROWS)
        else:
            names = [f"{section}-band", f"{section}-corner"]
        for name in names:
            bake_patch(args.tile, name, args.north_tile)
