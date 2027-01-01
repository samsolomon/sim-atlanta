"""The plain I-85 from City's edge to the area's, as committed."""
import gzip
import json
import sys
import unittest

import numpy as np

from strip_road import PLAIN, road_file

sys.path[:0] = [str(PLAIN.parent)]
from i85_plain import ASPHALT, PAINT_END, SHOULDER, SQUARES, Line, mark  # noqa: E402
from mainline_pack import MERGE  # noqa: E402
from test_ga400_mainline import heights  # noqa: E402


def load():
    return json.loads(gzip.decompress(PLAIN.read_bytes()))


def triangles(part, left=0, top=0):
    v = np.array(part['v'], float).reshape(-1, 9)
    v[:, :3] = (v[:, :3]-12000)/40+[left, 200+323.8, top]
    return v[np.array(part['idx']).reshape(-1, 3)]


def panels(tri):
    """The road's top with its lane marks, without the plain asphalt that hides a line."""
    return tri[(tri[:, 0, 6] == 23) & (tri[:, 0, 7] != 24)]


class PlainDeckTest(unittest.TestCase):
    def setUp(self):
        self.plain = load()
        self.tri = {k: triangles(p, *SQUARES[k]) for k, p in self.plain['squares'].items()}

    def test_price(self):
        self.assertLessEqual(sum(map(len, self.tri.values())), 468)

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
        join = json.loads((PLAIN.parent/'i85-join.json').read_text())
        expected = sorted(x for way in join['ways'].values() for x in way['edge']['tread'])
        np.testing.assert_allclose(np.unique(rim[:, 0]), expected, atol=.013, rtol=0)
        np.testing.assert_allclose(rim[:, 2], join['z'], atol=.013, rtol=0)
        for x, y, z in np.unique(rim[:, :3], axis=0):
            near = road.reshape(-1, 3)
            d = np.hypot(near[:, 0]-x, near[:, 2]-z)
            self.assertLess(d.min(), 12)
            # The nearest points of the sharp deck: the same level to a step of paint.
            self.assertLess(abs(near[d < d.min()+1][:, 1]-y).min(), .15)

    def test_southbound_barrier_and_paint_reach_the_ga400_toe(self):
        # Way 366337500 ends at the shoulder. Hide the short 6→4 change
        # under its tread, with the wall raised right up to the join.
        v = self.tri['0/41/31'].reshape(-1, 9)
        toe = v[np.hypot(v[:, 0]-2700.65, v[:, 2]+7171.125) < .2]
        self.assertTrue(np.any((toe[:, 6] == 23) & (toe[:, 7] == 13)))
        self.assertTrue(np.any((toe[:, 6] == 149) & (toe[:, 1] > 253.4)))

    def test_low_stops_the_merge_line_where_the_paint_stops(self):
        # Past it, asphalt lies over the shader's line, all but the one dash that High draws too.
        line = Line('sb')
        merge = next(a for a, _, n, m in line.steps if (n, m) == (6, 4))
        tops = [t for t in self.tri['0/41/31'] if tuple(t[0, 6:]) == ASPHALT]
        self.assertEqual(len(tops), 4)
        over = lambda s, k: [h for h in heights(np.array(tops)[:, :, :3], *line.at(s, -1, -SHOULDER+k)[:2])]
        bare = [s for s in np.arange(merge+1.1, merge+14, .1) if not all(over(s, k) for k in (-.15, 0, .15))]
        dash, rest = [s for s in bare if s < merge+8], [s for s in bare if s > merge+8]
        self.assertAlmostEqual(max(dash)-min(dash), 3, delta=.3)
        self.assertLess(np.hypot(*(line.at(min(rest), -1, -SHOULDER)[:2]-PAINT_END)), 1.5)
        self.assertLess(np.hypot(*np.subtract(MERGE[0], PAINT_END)), 1.5)
        from test_ga400_i85 import WHITE, pack
        _, tri, colour = pack('i85.json.gz')
        white = tri[(colour == WHITE).all(1)]
        self.assertTrue(any(len(heights(white, *line.at(np.mean(dash), -1, -SHOULDER+k)[:2])) for k in np.arange(-.3, .31, .05)))

    def test_width_changes_at_a_ramp_do_not_slant(self):
        # The outer edge steps sideways a whole lane or two there. Over a long panel that is a line across the ramp.
        for tri in self.tri.values():
            top = panels(tri)
            lanes = ((top[:, :, 7].astype(int) & 127)-1)/4+3
            for t, n in zip(top, lanes):
                if np.ptp(n) > 1.5:
                    ends = [t[n == v][:, [0, 2]] for v in (n.min(), n.max())]
                    along = min(np.hypot(*(a-b)) for a in ends[0] for b in ends[1])
                    self.assertLess(along, 9, t[:, [0, 2]])

    def test_no_barrier_crosses_a_lane(self):
        lanes = json.loads((PLAIN.parent/'lane-table.json').read_text())['lanes']
        mid = np.vstack([np.array(r['points'], float) for r in lanes])
        for tri in self.tri.values():
            side = tri[tri[:, 0, 6] == 149]
            for t in side:
                a, b = t[:, [0, 2]].min(0)-2, t[:, [0, 2]].max(0)+2
                near = mid[((mid[:, :2] > a) & (mid[:, :2] < b)).all(1)]
                e = max(((t[i], t[j]) for i in range(3) for j in range(i)), key=lambda q: np.hypot(*(q[0]-q[1])[[0, 2]]))
                u = (e[1]-e[0])[[0, 2]]
                for x, z, y in near:
                    k = np.clip(((x, z)-e[0][[0, 2]])@u/max(u@u, 1e-6), 0, 1)
                    if abs(e[0][1]+k*(e[1][1]-e[0][1])-y) < 1.2:
                        self.assertGreater(np.hypot(*(e[0][[0, 2]]+k*u-(x, z))), 1.2, (x, z))

    def test_marks(self):
        for tri in self.tri.values():
            top = panels(tri)
            mark = top[:, :, 7].astype(int)
            self.assertTrue(np.isin(mark & 127, range(5, 14)).all())         # four to six lanes, in quarters
            self.assertFalse((mark == 24).any())                             # ordinary asphalt
            self.assertTrue((top[:, :, 4] > 100).all())                      # it faces up
            self.assertTrue(((top[:, :, 8] >= 0) & (top[:, :, 8] < 256)).all())

    def test_every_number_of_lanes_has_its_own_mark(self):
        green = [mark(n/4, side, 0)[1] for side in (False, True) for n in range(4, 29)]
        self.assertEqual(len(set(green)), 50)
        self.assertFalse({24, 152} & set(green))                             # ordinary asphalt
        self.assertEqual([mark(n, False, 7) for n in (1, 2, 3, 6)], [(23, 33, 7), (23, 37, 7), (23, 1, 7), (23, 13, 7)])
        for lanes in (0, .8, 7.3):
            self.assertRaises(ValueError, mark, lanes, False, 0)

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
