"""The height join of the rows south of today's board (square_board.py, overture_heights.py)."""
import json
import unittest

from overture_heights import summarise
from square_board import join_heights, paths_on_old_rail


def building(ident, h=None, floors=None, **extra):
    return dict(id=ident, h=h, floors=floors, **extra)


class PathsOnOldRail(unittest.TestCase):
    """The Eastside Trail's cycleways keep OSM's `railway=abandoned` (east rows)."""

    def test_keeps_the_path_and_leaves_live_track_alone(self):
        ways = [{"type": "way", "tags": {"highway": "cycleway", "railway": "abandoned"}},
                {"type": "way", "tags": {"highway": "service", "railway": "tram"}},
                {"type": "way", "tags": {"railway": "abandoned"}}]
        out = json.loads(paths_on_old_rail(json.dumps({"elements": ways}).encode()))["elements"]
        self.assertEqual([w["tags"].get("railway") for w in out], [None, "tram", "abandoned"])


class HeightJoin(unittest.TestCase):
    def test_only_fills_buildings_osm_leaves_unmapped(self):
        buildings = [building("osm:way:1"), building("osm:way:1/1"), building("osm:way:2", h=12.0),
                     building("osm:way:3", floors=2), building("osm:way:4", parts=[{}]), building("osm:way:5")]
        pack = {"heights": {f"osm:way:{i}": [6.0, "usgs-lidar", 500] for i in range(1, 5)}}
        joined, dropped = join_heights(buildings, pack)
        self.assertEqual(joined, {"usgs-lidar": 2})
        self.assertEqual(dropped, [])
        self.assertEqual([(b["h"], b.get("hTier")) for b in buildings],
                         [(6.0, "inferred"), (6.0, "inferred"), (12.0, None), (None, None), (None, None), (None, None)])

    def test_leaves_a_building_the_northern_neighbour_also_draws(self):
        buildings = [building("osm:way:1/1"), building("osm:way:2")]
        pack = {"heights": {f"osm:way:{i}": [6.0, "usgs-lidar", 500] for i in (1, 2)}}
        join_heights(buildings, pack, {"osm:way:1"})
        self.assertEqual([b["h"] for b in buildings], [None, 6.0])

    def test_drops_canopy_on_small_footprints_and_sub_storey_heights(self):
        cases = {1: (14.0, 299, True), 2: (14.1, 299, False), 3: (30.0, 300, True), 4: (2.4, 900, False), 5: (2.5, 90, True)}
        buildings = [building(f"osm:way:{i}") for i in cases]
        pack = {"heights": {f"osm:way:{i}": [h, "microsoft-ml", area] for i, (h, area, _) in cases.items()}}
        _, dropped = join_heights(buildings, pack)
        self.assertEqual([b["h"] is not None for b in buildings], [kept for _, _, kept in cases.values()])
        self.assertEqual([d[0] for d in dropped], ["osm:way:2", "osm:way:4"])

    def test_frozen_estimates_come_only_from_estimated_sources(self):
        def row(record, height, source, dataset="OpenStreetMap"):
            sources = [dict(property="", dataset=dataset, record_id=record)]
            if source:
                sources.append(dict(property="/properties/height", dataset=source))
            ring = [[-84.39, 33.742], [-84.3899, 33.742], [-84.3899, 33.7421], [-84.39, 33.742]]
            return dict(height=height, sources=json.dumps(sources), g=json.dumps(dict(type="Polygon", coordinates=[ring])))

        pack = summarise([row("w7@2", 5.04, "USGS Lidar"), row("r8@1", 9.0, "Microsoft ML Buildings"),
                          row("w9@1", 20.0, None), row("w10@1", None, None), row(None, 4.0, None, "Microsoft ML Buildings")])
        self.assertEqual({k: v[:2] for k, v in pack["heights"].items()},
                         {"osm:relation:8": [9.0, "microsoft-ml"], "osm:way:7": [5.0, "usgs-lidar"]})
        self.assertEqual(len(pack["notFromOsm"]), 1)
        with self.assertRaises(ValueError):
            summarise([row("w11@1", 5.0, "A new source")])


if __name__ == "__main__":
    unittest.main()
