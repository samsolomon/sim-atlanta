"""The plain I-85 from City's edge to the area's, as committed."""
import gzip
import json
import sys
import unittest

import numpy as np

from strip_road import PLAIN, road_file

sys.path[:0] = [str(PLAIN.parent)]
from i85_plain import SQUARES  # noqa: E402


def load():
    return json.loads(gzip.decompress(PLAIN.read_bytes()))


def triangles(part, left=0, top=0):
    v = np.array(part['v'], float).reshape(-1, 9)
    v[:, :3] = (v[:, :3]-12000)/40+[left, 200+323.8, top]
    return v[np.array(part['idx']).reshape(-1, 3)]


class PlainDeckTest(unittest.TestCase):
    def setUp(self):
        self.plain = load()
        self.tri = {k: triangles(p, *SQUARES[k]) for k, p in self.plain['squares'].items()}

    def test_price(self):
        self.assertLessEqual(sum(map(len, self.tri.values())), 490)

    def test_runs_from_edge_to_edge_inside_its_squares(self):
        deck = {k: t[t[:, 0, 6] == 23].reshape(-1, 9) for k, t in self.tri.items()}
        every = np.concatenate(list(deck.values()))
        self.assertAlmostEqual(every[:, 2].max(), -6500, delta=.03)
        self.assertAlmostEqual(every[:, 0].max(), 3500, delta=.2)
        for k, (x, z) in SQUARES.items():
            v = deck[k]
            self.assertTrue(((v[:, 0] > x-.1) & (v[:, 0] < x+800.1) & (v[:, 2] > z-.1) & (v[:, 2] < z+800.1)).all())

    def test_no_gap_along_either_road(self):
        import shapely as sh
        top = np.concatenate([t[t[:, 0, 6] == 23] for t in self.tri.values()])
        road = sh.union_all(sh.polygons(top[:, :, [0, 2]])).buffer(.06)
        parts = [p for p in sh.get_parts(road) if p.area > 100]
        self.assertLessEqual(len(parts), 2)
        self.assertGreater(sum(p.area for p in parts), 1900*17*2)

    def test_meets_the_sharp_deck_at_its_edge(self):
        from test_ga400_i85 import pack
        _, tri, colour = pack('i85.json.gz')
        road = tri[(colour == (23, 24, 28)).all(1)]
        tops = [t for t in self.tri.values()]
        rim = np.concatenate(tops).reshape(-1, 9)
        rim = rim[(rim[:, 6] == 23) & (abs(rim[:, 2]+6500) < .03)]
        self.assertGreaterEqual(len(np.unique(rim[:, 0])), 4)
        for x, y, z in np.unique(rim[:, :3], axis=0):
            near = road.reshape(-1, 3)
            d = np.hypot(near[:, 0]-x, near[:, 2]-z)
            self.assertLess(d.min(), 12)
            # The nearest points of the sharp deck: the same level to a step of paint.
            self.assertLess(abs(near[d < d.min()+1][:, 1]-y).min(), .15)

    def test_marks(self):
        for tri in self.tri.values():
            top = tri[tri[:, 0, 6] == 23]
            mark = top[:, :, 7].astype(int)
            self.assertTrue(np.isin(mark & 127, range(5, 14)).all())         # four to six lanes, in quarters
            self.assertFalse((mark == 24).any())                             # ordinary asphalt
            self.assertTrue((top[:, :, 4] > 100).all())                      # it faces up
            self.assertTrue(((top[:, :, 8] >= 0) & (top[:, :, 8] < 256)).all())

    def test_ends_both_lists_of_the_packet(self):
        row = lambda k: dict(key=k, coverage=[*SQUARES[k], SQUARES[k][0]+800, SQUARES[k][1]+800])
        part = dict(vertices=[[12000, 4000, 12000, 0, 127, 0, 23, 24, 28], [12400, 4000, 12000, 0, 127, 0, 23, 24, 28],
                              [12000, 4000, 12400, 0, 127, 0, 23, 24, 28]], indices=[0, 2, 1])
        kept = {}
        spec = road_file([row('0/41/31')], [part], lambda data: kept.update(data=data) or dict(hash='', bytes=len(data)),
                         self.plain['squares'], [row('0/40/31')])
        here, west = spec['runs']
        self.assertEqual((here['near']-3, here['far']-3), (here['plain'],)*2)
        self.assertEqual((west['near'], west['far']), (west['plain'],)*2)
        ix = np.frombuffer(kept['data'], '<u2', offset=18*spec['vertices'])
        self.assertEqual(ix.max()+1, spec['vertices'])
        near, far = ix[:here['near']], ix[here['near']:here['near']+here['far']]
        np.testing.assert_array_equal(near[-here['plain']:], far[-here['plain']:])


if __name__ == '__main__':
    unittest.main()
