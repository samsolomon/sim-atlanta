"""Unit tests for building:part extraction in `king_memorial_context`.

    .venv/bin/python -m unittest discover -s pipeline/scripts -p 'test_building_parts.py'
"""
import json
import unittest

from king_memorial_context import extract_context, part_height

# A 1 km square around the projection origin, so test coordinates stay local.
BOUNDS = {"minX": -500, "maxX": 500, "minZ": -500, "maxZ": 500}
M_PER_DEG_LAT = 111194.9


def osm(*ways):
    """An Overpass-style document of closed square ways: (id, tags, x0, z0, x1, z1) in metres."""
    import math
    elements, node = [], 1
    for ident, tags, x0, z0, x1, z1 in ways:
        refs = []
        for x, z in [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]:
            lat = 33.7539 - z / M_PER_DEG_LAT
            lon = -84.3916 + x / (M_PER_DEG_LAT * math.cos(math.radians(33.7539)))
            elements.append({"type": "node", "id": node, "lat": lat, "lon": lon})
            refs.append(node)
            node += 1
        elements.append({"type": "way", "id": ident, "nodes": refs + refs[:1], "tags": tags})
    return json.dumps({"elements": elements}).encode()


def buildings(*ways):
    return {b["id"]: b for b in extract_context(osm(*ways), BOUNDS)[0]}


class PartHeightTest(unittest.TestCase):
    def test_height_tag_is_reported(self):
        self.assertEqual(part_height({"building:part": "yes", "height": "40"}, {}), (40.0, 0.0, "reported"))

    def test_levels_scale_to_the_parent_height_unless_a_part_reports_it(self):
        parent = {"height": "100", "building:levels": "5"}
        top, _, tier = part_height({"building:part": "yes", "building:levels": "25"}, parent, tallest=25)
        self.assertAlmostEqual(top, 100)
        self.assertEqual(tier, "inferred")
        top, _, _ = part_height({"building:part": "yes", "building:levels": "25"}, parent, tallest=25, height_taken=True)
        self.assertAlmostEqual(top, 25 * 3.3)

    def test_implausible_parent_ratio_falls_back_to_3_3_m(self):
        top, _, _ = part_height({"building:part": "yes", "building:levels": "10"}, {"height": "100"}, tallest=10)
        self.assertAlmostEqual(top, 33)

    def test_no_data_is_illustrative(self):
        self.assertEqual(part_height({"building:part": "yes"}, {})[2], "illustrative")


class AttachPartsTest(unittest.TestCase):
    def test_planted_roof_requires_mapped_grass(self):
        found = buildings((1, {"building": "retail", "roof:material": "grass"}, 0, 0, 50, 40),
                          (2, {"building:part": "yes", "roof:material": "grass", "height": "9"}, 0, 0, 20, 40),
                          (3, {"building:part": "yes", "roof:colour": "green", "height": "12"}, 20, 0, 40, 40))
        parent = found["osm:way:1"]
        self.assertTrue(parent["plantedRoof"])
        parts = {p["id"]: p for p in parent["parts"]}
        self.assertTrue(parts["osm:way:2"]["plantedRoof"])
        self.assertTrue(parts["podium"]["plantedRoof"])
        self.assertNotIn("plantedRoof", parts["osm:way:3"])

    def test_podium_never_reports_the_whole_building_height(self):
        # Parts map 40% of a 100 m parent: the remainder is capped at the tallest part.
        b = buildings((1, {"building": "hotel", "height": "100", "building:levels": "30"}, 0, 0, 50, 50),
                      (2, {"building:part": "yes", "height": "60"}, 0, 0, 20, 50))["osm:way:1"]
        podium = [p for p in b["parts"] if p["id"] == "podium"]
        self.assertTrue(podium)
        self.assertTrue(all(p["h"] == 60 and p["tier"] == "inferred" for p in podium))

    def test_sparse_parts_leave_the_parent_height(self):
        # A small entrance part (4% of the plan) is a detail on the 86 m parent.
        b = buildings((1, {"building": "apartments", "building:levels": "24"}, 0, 0, 50, 50),
                      (2, {"building:part": "yes", "building:levels": "1"}, 0, 0, 10, 10))["osm:way:1"]
        self.assertAlmostEqual(max(p["h"] for p in b["parts"]), 86.4)

    def test_raised_part_stands_on_a_ground_floor_but_a_canopy_stays_open(self):
        b = buildings((1, {"building": "yes", "building:levels": "7"}, 0, 0, 50, 50),
                      (2, {"building:part": "yes", "height": "25", "min_height": "4"}, 0, 0, 50, 20),
                      (3, {"building:part": "yes", "height": "25"}, 0, 20, 50, 50))["osm:way:1"]
        raised = next(p for p in b["parts"] if p["id"] == "osm:way:2")
        self.assertEqual(raised["minH"], 4)
        # The parent's own 25.2 m never fills the raised part's footprint; a 4 m floor does.
        self.assertEqual(sorted(p["h"] for p in b["parts"] if p["id"] == "podium"), [4])
        c = buildings((1, {"building": "yes", "building:levels": "2"}, 0, 0, 50, 50),
                      (2, {"building:part": "roof", "height": "6", "min_height": "5"}, 0, 0, 50, 20),
                      (3, {"building:part": "yes", "height": "7"}, 0, 20, 50, 50))["osm:way:1"]
        self.assertFalse([p for p in c["parts"] if p["id"] == "podium"])

    def test_orphans_keep_their_own_ids_names_and_tiers(self):
        found = buildings((5, {"building:part": "yes", "height": "10", "name": "A"}, 100, 100, 120, 120),
                          (6, {"building:part": "commercial", "height": "10"}, 200, 200, 220, 220),
                          (7, {"building:part": "yes"}, 300, 300, 320, 320))
        self.assertEqual(found["osm:way:5"]["name"], "A")
        self.assertEqual(found["osm:way:6"]["cls"], "commercial")
        self.assertEqual(found["osm:way:7"]["parts"][0]["tier"], "illustrative")
        self.assertEqual(found["osm:way:5"]["parts"][0]["tier"], "reported")

    def test_a_taller_part_trims_a_contained_one(self):
        b = buildings((1, {"building": "yes", "building:levels": "10"}, 0, 0, 40, 40),
                      (2, {"building:part": "yes", "height": "80"}, 0, 0, 20, 40),
                      (3, {"building:part": "yes", "height": "20"}, 0, 0, 40, 40))["osm:way:1"]
        low = [p for p in b["parts"] if p["id"] == "osm:way:3"]
        xs = [x for p in low for x, _ in p["rings"][0]]
        self.assertGreaterEqual(min(xs), 19.9)



class DowntownPartsTest(unittest.TestCase):
    def feature(self, ident, parent, props, x0, z0, x1, z1):
        import math
        def ll(x, z):
            return [-84.3916 + x / (M_PER_DEG_LAT * math.cos(math.radians(33.7539))), 33.7539 - z / M_PER_DEG_LAT]
        ring = [ll(x0, z0), ll(x1, z0), ll(x1, z1), ll(x0, z1), ll(x0, z0)]
        return {"geometry": {"type": "Polygon", "coordinates": [ring]},
                "properties": {"id": ident, "building_id": parent, **props}}

    def test_overture_parts_attach_by_building_id_and_keep_the_parent(self):
        from downtown_parts import attach
        parent = {"id": "p", "h": 50.0, "floors": 12, "rings": [[[0, 0], [40, 0], [40, 40], [0, 40]]]}
        vignette = {"buildings": [parent, {"id": "q", "h": 10.0, "floors": 3, "rings": [[[60, 0], [70, 0], [70, 10]]]}]}
        features = [self.feature("t", "p", {"height": 30.0}, 0, 0, 20, 40),
                    self.feature("u", "p", {}, 20, 0, 40, 40)]
        self.assertEqual(attach(vignette, features), 1)
        parts = {p["id"]: p for p in parent["parts"]}
        self.assertEqual((parts["overture:t"]["h"], parts["overture:t"]["tier"]), (30.0, "reported"))
        # A part with no data takes the parent's 50 m, inferred, not the 8 m default.
        self.assertEqual((parts["overture:u"]["h"], parts["overture:u"]["tier"]), (50.0, "inferred"))
        self.assertEqual(parent["h"], 50.0)
        self.assertNotIn("parts", vignette["buildings"][1])

    def test_dataless_part_does_not_copy_a_height_another_part_reports(self):
        from downtown_parts import attach
        parent = {"id": "p", "h": 212.0, "floors": None, "rings": [[[0, 0], [40, 0], [40, 40], [0, 40]]]}
        features = [self.feature("t", "p", {"height": 212.0}, 0, 0, 20, 40),
                    self.feature("u", "p", {}, 20, 0, 40, 40)]
        attach({"buildings": [parent]}, features)
        parts = {p["id"]: p for p in parent["parts"]}
        self.assertEqual((parts["overture:u"]["h"], parts["overture:u"]["tier"]), (8, "illustrative"))


if __name__ == "__main__":
    unittest.main()
