"""I-85 in the strip: the packed road at its surveyed level, its edge with Midtown, and its room under GA 400."""
import csv
import gzip
import json
import unittest
from pathlib import Path

import numpy as np

from test_ga400_mainline import heights

HERE = Path(__file__).parent.parent/'prototypes/ga400'
ROAD, UNDER, CONCRETE = (23, 24, 28), (99, 91, 79), (149, 141, 124)
EDGE = -6500


def pack(name):
    tri, colour, cells = [], [], json.loads(gzip.decompress((HERE/name).read_bytes()))
    for key, c in cells.items():
        i, j = map(int, key.split('/')[1:])
        v = np.array(c['v']).reshape(-1, 9)
        p = np.c_[v[:, 0]/40+800*i-30900, v[:, 1]/40-100+323.8, v[:, 2]/40+800*j-32400]
        idx = np.array(c['idx']).reshape(-1, 3)
        tri.append(p[idx])
        colour.append(v[idx[:, 0], 6:])
    return cells, np.concatenate(tri), np.concatenate(colour)


class I85(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cells, cls.tri, cls.colour = pack('i85.json.gz')
        cls.road = cls.tri[(cls.colour == ROAD).all(1)]
        with (HERE/'i85.csv').open() as f:
            cls.rows = [(r['run'], int(r['s']), *(float(r[k]) for k in ('x', 'z', 'tread'))) for r in csv.DictReader(f)]
        cls.join = json.loads((HERE/'i85-join.json').read_text())

    def test_the_road_is_there_at_its_level_along_both_directions(self):
        seen = 0
        for run, s, x, z, level in self.rows:
            if z > EDGE-2 or x > 3498:
                continue
            y = heights(self.road, x, z)
            self.assertTrue(len(y) and np.abs(y-level-.12).min() < .05, (run, s))
            seen += 1
        self.assertGreater(seen, 380)

    def test_it_meets_midtown_at_the_agreed_section(self):
        self.assertEqual(self.join['z'], EDGE)
        self.assertLessEqual(self.tri[:, :, 2].max(), EDGE+1e-6)
        on = np.isclose(self.road[:, :, 2], EDGE, atol=.01)
        at = self.road[on]
        for key, way in self.join['ways'].items():
            edge = way['edge']
            west, east = edge['tread']
            mine = at[(at[:, 0] > west-.5) & (at[:, 0] < east+.5)]
            near = mine[np.abs(mine[:, 0]-edge['x']) < 3]
            self.assertLess(np.abs(near[:, 1]-edge['drawn']).max(), .06, key)
        sides = [q for w in self.join['ways'].values() for q in w['edge']['tread']]
        self.assertAlmostEqual(at[:, 0].min(), min(sides), delta=.03)
        self.assertAlmostEqual(at[:, 0].max(), max(sides), delta=.03)

    def test_the_agreed_levels_are_the_surveyed_ones(self):
        level = {(run, x, z): h for run, _, x, z, h in self.rows}
        for key, way in self.join['ways'].items():
            self.assertGreater(len(way['levels']), 25, key)
            for x, z, h in way['levels']:
                self.assertEqual(level[way['run'], x, z], h, key)

    def test_ga_400_clears_it(self):
        _, tri, colour = pack('mainline.json.gz')
        under, room = tri[(colour == UNDER).all(1)], []
        for _, _, x, z, level in self.rows:
            if z < EDGE:
                y = heights(under, x, z)
                room += [v-level-.12 for v in y if v > level+1]
        self.assertGreater(len(room), 3)
        self.assertGreater(min(room), 4.9)       # 16 ft

    def test_its_price(self):
        size = {k: len(c['idx'])//3 for k, c in self.cells.items()}
        self.assertLess(sum(size.values()), 12500)       # 11,651 for the road, the rest for its short bridges
        two = sorted(size.values())[-2:]
        self.assertLess(sum(two), 10300)         # the approved worst pair of squares


if __name__ == '__main__':
    unittest.main()
