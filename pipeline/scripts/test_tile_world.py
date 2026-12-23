"""Exercise the checked-in board without a network fetch or a City build."""
import unittest

import numpy as np

from tile_world import SOURCE, coverage, lattice, terrain


class TileWorldTest(unittest.TestCase):
    def test_addresses(self):
        self.assertEqual([len(list(lattice(i))) for i in range(7)], [1936, 484, 121, 36, 9, 4, 1])
        self.assertEqual(list(lattice(6)), [("6/0/0", (-30600, -32100, 20600, 19100))])
        active = dict(coverage())
        self.assertEqual(len(active), 93)
        for key, (x, z, end_x, end_z) in active.items():
            level, i, j = map(int, key.split("/"))
            if level < 6:
                a, b, c, d = active[f"{level+1}/{i//2}/{j//2}"]
                self.assertTrue(a <= x < end_x <= c and b <= z < end_z <= d)

    def test_1142_elevation(self):
        seam = terrain()[1440, :401]
        for folder, row, cols in [("downtown-ground", -1, 401), ("square-board/south-band", 0, 561)]:
            grid = np.fromfile(SOURCE / folder / "ground.i16", "<i2").reshape(-1, cols)
            np.testing.assert_array_equal(seam, grid[row, :401])


class HostingTest(unittest.TestCase):
    def test_actual_paths_and_collision(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from tile_release import union, LIMIT
        with TemporaryDirectory() as tmp:
            a, b = Path(tmp)/"now", Path(tmp)/"rollback"
            a.mkdir()
            b.mkdir()
            for root in (a, b):
                (root/"same").write_bytes(b"x")
            (b/"preview").write_bytes(b"x")
            self.assertEqual(union(a, b), (2, 2))
            (b/"same").write_bytes(b"y")
            with self.assertRaisesRegex(ValueError, "collision"):
                union(a, b)
            with (b/"preview").open("wb") as stream:
                stream.truncate(LIMIT+1)
            with self.assertRaisesRegex(ValueError, "Oversize"):
                union(b)


class ArchiveTest(unittest.TestCase):
    def test_pinned_snapshot(self):
        import json
        import os
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from tile_release import stage
        from tile_audit import audit
        if not os.environ.get("TILE_INDEX"):
            self.skipTest("Run with TILE_INDEX pointing to the pinned bake")
        path = Path(os.environ["TILE_INDEX"])
        self.assertEqual(audit(path.parent, path.name)["pairs"], 104)
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            clean = stage(root)
            self.assertEqual(clean, path.name)
            dest = root/"tiles"
            nodes = json.loads((dest/clean).read_bytes())["nodes"]
            leaf = dest/nodes["0/38/40"]["sha256"]
            leaf.unlink()
            self.assertEqual(stage(root), clean)
            self.assertTrue(leaf.exists())
            leaf.write_bytes(b"bad")
            with self.assertRaisesRegex(ValueError, "Corrupt"):
                audit(dest, clean)


class DeckTest(unittest.TestCase):
    def test_opposite_winding_shared_tread(self):
        from tile_surface import clip_triangle
        tri = [[1790, 1170, 325], [1810, 1170, 326], [1801, 1190, 327]]
        def boundary(vertices, box):
            return {tuple(p) for t in clip_triangle(vertices, box) for p in t if p[0] == 1800}
        west = boundary(tri, (1000, 700, 1800, 1500))
        east = boundary(tri[::-1], (1800, 700, 2600, 1500))
        self.assertEqual(west, east)
        self.assertIn((1800, 1170, 325.5), east)
        self.assertEqual(len(west), 2)

    def test_distinct_sources(self):
        from tile_audit import check_joins
        from tile_surface import deck_packets
        joins = {("road", "bridge", "footway", -666.3, -2500):
                 [("0/37/36", 293.5, "north"), ("0/37/37", 293.6, "south")]}
        with self.assertRaisesRegex(ValueError, "Route height mismatch"):
            check_joins(joins)
        mid = [-666.3, -2500, 293.5]
        data = deck_packets({
            "0/37/36": [["road", "north", "bridge", "footway", [[-666.3, -2501.9, 293.474], mid]]],
            "0/37/37": [["road", "south", "bridge", "footway", [mid, [-666.31, -2490, 293.431]]]],
        })
        traces = [{tuple(p) for tri in data[key] for p in tri if p[1] == -2500}
                  for key in ("0/37/36", "0/37/37")]
        self.assertTrue(traces[0])
        self.assertEqual(*traces)
