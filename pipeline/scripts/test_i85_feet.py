"""Fail closed on missing or duplicate I-85 supports and check both signs of clearance."""
import csv
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'prototypes/ga400'))
from i85_feet import Surface, audit, columns  # noqa: E402


class FootTest(unittest.TestCase):
    def setUp(self):
        self.writer = csv.writer(io.StringIO())
        # One 1.2 by 1.6 m column centred at (2100, -6600), with bottom at 250 m.
        self.box = [1.2, 0, 0, 0, 0, 5, 0, 0, 0, 0, 1.6, 0, 2100, -71.3, -6600, 1]
        self.boxes = {(2100, -6600): self.box}
        self.pack = {'0/40/31': {'v': [v for x in (-24, 24) for z in (-32, 32)
                                       for v in (40000+x, 1048, 40000+z, 127, 0, 0, 149, 141, 124)]}}

    def test_missing_drawn_ground_is_an_error(self):
        surface = Surface.__new__(Surface)
        surface.rows = {}
        with self.assertRaisesRegex(ValueError, 'No drawn terrain'):
            audit(surface, self.pack, self.boxes, 'sharp', self.writer, True)

    def test_a_dropped_foot_is_an_error(self):
        self.boxes[(2150, -6650)] = self.box[:12]+[2150, -71.3, -6650, 1]
        with self.assertRaisesRegex(ValueError, 'Missing packed feet'):
            audit(lambda *args: 250, self.pack, self.boxes, 'sharp', self.writer, False)

    def test_duplicate_is_an_error(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'piers.json'
            path.write_text(json.dumps([self.box, self.box]))
            with self.assertRaisesRegex(ValueError, 'Duplicate'):
                columns(path)

    def test_burial_and_air_gap_fail_on_near_ground(self):
        for h in (249.6, 250.4):
            with self.assertRaisesRegex(ValueError, 'outside tolerance'):
                audit(lambda *args: h, self.pack, self.boxes, 'sharp', self.writer, False)

    def test_fit_follows_a_slope_and_round_trips(self):
        def sample(x, z, kind='terrain'):
            return 250+(x-2100)*.8+(3 if kind == 'coarse' else 0)
        for seat in (True, False):
            audit(sample, self.pack, self.boxes, 'sharp', self.writer, seat)
        v = np.array(self.pack['0/40/31']['v']).reshape(-1, 9)
        self.assertGreater(np.ptp(v[:, 1]), 30)
