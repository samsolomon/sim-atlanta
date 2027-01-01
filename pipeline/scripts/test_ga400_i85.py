"""I-85 in the strip: the packed road at its surveyed level, its edge with Midtown, and its room under GA 400."""
import csv
import gzip
import json
import sys
import unittest
from pathlib import Path

import numpy as np
import shapely as sh

from test_ga400_mainline import heights

sys.path[:0] = [str(Path(__file__).parent.parent/'prototypes/ga400')]
from mainline_pack import MERGE, seam  # noqa: E402

HERE = Path(__file__).parent.parent/'prototypes/ga400'
ROAD, UNDER, CONCRETE, WHITE, SEAM = (23, 24, 28), (99, 91, 79), (149, 141, 124), (218, 210, 190), (23, 24, 27)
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

    def test_every_dash_is_there_where_ga_400_joins(self):
        """I-85's lanes shift sideways here, and GA 400's line is the nearer one for some of them (#1586)."""
        white = self.tri[(self.colour == WHITE).all(1)]
        for x, z in ((2722.5, -7180.4), (2719.2, -7181.8), (2716., -7183.1),
                     (2717.5, -7169.6), (2714.2, -7171.), (2711., -7172.3)):
            self.assertTrue(len(heights(white, x, z)), (x, z))

    def test_the_line_between_ga_400s_lanes_and_i_85_is_solid(self):
        """An aerial shows it painted solid down the merge, and dashes from its end on."""
        white = self.tri[(self.colour == WHITE).all(1)]
        _, tri, colour = pack('mainline.json.gz')
        road = np.concatenate([self.road, tri[(colour == ROAD).all(1)]])
        for (x, z), (u, v) in zip(MERGE, MERGE[1:]):
            for t in np.linspace(.001, .999, 60):
                p = x+(u-x)*t, z+(v-z)*t
                paint = heights(white, *p)
                self.assertTrue(len(paint), p)
                over = max(paint)-max(h for h in heights(road, *p) if abs(h-max(paint)) < 1)
                self.assertTrue(.015 < over < .18, (p, over))           # the two roads step by up to 9 cm
        d = (np.array(MERGE[0])-MERGE[1])/np.hypot(*np.subtract(MERGE[0], MERGE[1]))
        # The dash beyond is half as wide, and beside the middle.
        beyond = [any(len(heights(white, *(np.array(MERGE[0])+d*k+d[::-1]*(o, -o)))) for o in (-.2, -.1, 0, .1, .2)) for k in np.arange(.3, 9, .2)]
        self.assertFalse(any(beyond[:20]))
        self.assertTrue(any(beyond))

    def test_a_crack_beside_a_lone_triangle(self):
        """Where the number of lanes changes the kit leaves single triangles. seam() read their fourth corner."""
        side = lambda *p: np.array(p, float)
        left = side((0, 0, 0), (0, 0, 10), (5, 0, 10), (5, 0, 0))
        right = side((5.025, 0, 0), (5.025, 0, 10), (9, 0, 10))
        strips = seam([(left, ROAD), (right, ROAD)], [])
        self.assertTrue(strips)
        self.assertTrue(all(len(q) == 4 and q[:, 1].max() < 0 for q, _ in strips))

    def test_no_wide_crack_shows_between_the_pieces_of_road(self):
        """The packs round their corners apart. The ink drew a crack as a black line where GA 400's pavement ends (#1586)."""
        _, tri, colour = pack('mainline.json.gz')
        plan = lambda t: sh.union_all(sh.polygons(t[:, :, [0, 2]]))
        other = tri[(colour == ROAD).all(1)]
        mine = plan(self.road)
        other = other[sh.intersects(mine.buffer(1), sh.polygons(other[:, :, [0, 2]]))]
        road = sh.union_all([mine, plan(other)])
        gaps = road.buffer(.03, join_style='mitre').buffer(-.03, join_style='mitre').difference(road)
        strips = plan(self.tri[(self.colour == SEAM).all(1)])
        # A crack over 15 mm wide for a metre, and its ends until they are 4 mm wide.
        wide = [g for g in sh.get_parts(gaps.buffer(-.0075)) if g.length/2 > 1]
        long = [g for g in sh.get_parts(gaps.buffer(-.002)) if any(g.intersects(w) for w in wide)]
        self.assertGreater(len(long), 1)
        for g in long:
            self.assertLess(g.difference(strips).length/2, .1, g.centroid)

    def test_the_strip_under_a_crack_lies_below_both_roads(self):
        _, tri, colour = pack('mainline.json.gz')
        road = np.concatenate([self.road, tri[(colour == ROAD).all(1)]])
        seen = 0
        for t in self.tri[(self.colour == SEAM).all(1)]:
            for w in ((1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4), (8, 8, 1), (1, 8, 8), (8, 1, 8)):
                x, y, z = np.array(w)@t/sum(w)
                near = [v for v in heights(road, x, z) if abs(v-y) < .5]
                if near:
                    self.assertGreater(min(near), y+.01, (x, z))
                    seen += 1
        self.assertGreater(seen, 30)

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
