"""The plain I-85 deck between City's edge and the ground, as committed."""
import gzip
import json
import unittest

import numpy as np

from strip_road import PLAIN, ROOT, road_file

SQUARES = {'0/40/31': (1400, -7300), '0/41/31': (2200, -7300)}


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
        self.assertLessEqual(sum(map(len, self.tri.values())), 310)

    def test_starts_on_the_seam_and_stays_in_its_square(self):
        every = np.concatenate(list(self.tri.values())).reshape(-1, 9)
        self.assertEqual(every[every[:, 6] == 23][:, 2].max(), -6500)
        self.assertLessEqual(every[:, 2].max(), -6499)
        deck = {k: t[t[:, 0, 6] == 23].reshape(-1, 9) for k, t in self.tri.items()}
        self.assertLessEqual(deck['0/40/31'][:, 0].max(), 2200.05)
        self.assertGreaterEqual(deck['0/41/31'][:, 0].min(), 2199.95)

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
            self.assertTrue(np.isin(top[:, :, 7], (1, 2, 3, 4)).all())
            self.assertTrue((top[:, :, 4] > 100).all())          # it faces up
            # Every panel counts along the road from the start of a dash.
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
