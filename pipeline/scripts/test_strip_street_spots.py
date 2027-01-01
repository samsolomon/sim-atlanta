import json
import math
import unittest

import strip_street_spots as s


def way(pts, cls='secondary', name='Lenox Road', oneway=0, width=11, off=()):
    return dict(cls=cls, name=name, link=False, line=s.Line(pts), off=list(off), oneway=oneway, width=width)


class StreetSpots(unittest.TestCase):
    def test_ga400_lamps_stand_outside_the_median(self):
        roads = [way([(0, -7000 - k), (400, -7000 - k)], 'motorway', s.GA400, width=13) for k in (0, 30)]
        spots = s.lamps(roads, lambda x, z: True)
        self.assertTrue(spots)
        self.assertTrue(all(z > -7000 or z < -7030 for _, z, _ in spots))

    def test_raised_stretches_and_links_get_no_lamp(self):
        road = way([(0, -7000), (200, -7000)], off=[(0, 200)])
        self.assertEqual(s.lamps([road], lambda x, z: True), [])

    def test_signals_skip_roads_that_are_not_the_three(self):
        cross = [way([(-100, -7000), (100, -7000)], name='Roxboro Road'),
                 way([(0, -7100), (0, -6900)], name='Pharr Road')]
        self.assertEqual(s.signals(cross, lambda x, z: True, [(0, -7000)]), [])
        cross[0]['name'] = 'Lenox Road'
        [controller] = s.signals(cross, lambda x, z: True, [(0, -7000)])
        self.assertEqual(sorted(h[3] for h in controller['heads']), [0, 0, 1, 1])
        # One head to a corner, and facing drivers on opposite axes means the crossing street's.
        corners = {(x > 0, z > -7000) for x, z, _, _ in controller['heads']}
        self.assertEqual(len(corners), 4)
        for x, z, face, axis in controller['heads']:
            self.assertEqual(axis, 0 if face in (90, 270) else 1)

    def test_no_head_on_the_exit_of_a_one_way_street(self):
        cross = way([(0, -7100), (0, -6900)], name='Pharr Road')
        # Lenox runs eastbound only: nobody arrives on the east arm, so no head faces them.
        for points, oneway in (([(-100, -7000), (100, -7000)], 1), ([(100, -7000), (-100, -7000)], -1)):
            [controller] = s.signals([way(points, oneway=oneway), cross], lambda x, z: True, [(0, -7000)])
            self.assertEqual(len(controller['heads']), 3)
            self.assertNotIn(90, [h[2] for h in controller['heads']])

    def test_a_two_way_street_leaving_at_a_skew_keeps_its_head(self):
        # A road 45 degrees off the arm, crossing the probe point 28 m out.
        skew = [way([(8, -7020), (48, -6980)])]
        self.assertTrue(s.inbound(skew, 0, -7000, 1, 0))
        self.assertFalse(s.inbound([way([(28, -7040), (28, -6960)])], 0, -7000, 1, 0))

    def test_a_skewed_crossing_keeps_heads_on_both_streets(self):
        d = 100 / math.sqrt(2)
        cross = [way([(-100, -7000), (100, -7000)]), way([(-d, -7000 - d), (d, -7000 + d)], name='Pharr Road')]
        [controller] = s.signals(cross, lambda x, z: True, [(0, -7000)])
        self.assertEqual(sorted(h[3] for h in controller['heads']), [0, 0, 1, 1])
        self.assertEqual(sorted(h[2] for h in controller['heads'] if h[3] == 1), [45, 225])

    def test_a_parallel_carriageway_is_not_a_crossing_arm(self):
        cross = [way([(-100, -7000), (100, -7000)], name='Peachtree Road'), way([(0, -7100), (0, -6900)], name='Pharr Road')]
        second = way([(-100, -7020), (100, -7020)], name='Peachtree Road')
        arms = s.crossing_arms([*cross, second], 0, -7000, 1, 0)
        self.assertEqual([s.heading(*a) for a in arms], [s.heading(*a) for a in s.crossing_arms(cross, 0, -7000, 1, 0)])

    def test_every_committed_lamp_stands_on_what_is_drawn_under_it(self):
        drawn = s.surfaces()
        lamps = json.loads(s.OUT.read_text())['lamps']
        self.assertEqual([spot for spot in lamps if s.seated(spot, drawn) != spot], [])
        by_place = {tuple(spot[:2]): spot for spot in lamps}
        # 0.94 m past the drawn end of the Lenox deck, over the wall bank: not the survey outline's deck height.
        self.assertEqual(by_place[1984.5, -10939.3][3], -30.59)

    def test_no_post_on_a_median_or_beside_another_road(self):
        dual = [way([(0, -7000 - k), (400, -7000 - k)], oneway=1) for k in (0, 15)]
        kerb = s.kerbside(dual)
        spots = s.lamps(dual, lambda x, z: True, kerb)
        self.assertTrue(spots)
        self.assertTrue(all(z > -7000 or z < -7015 for _, z, _ in spots))
        self.assertFalse(kerb(100, -7007.3, dual[0], 4))
        # The next piece of the same street is not another road.
        ends = [way([(0, -7000), (100, -7000)]), way([(100, -7000), (200, -7000)])]
        self.assertTrue(s.kerbside(ends)(100, -6993.3, ends[0], 4))

    def test_a_deck_lamp_stands_on_the_tread_or_on_a_sidewalk(self):
        try:
            import numpy, scipy, shapely  # noqa: F401  (City Python)
        except ImportError:
            self.skipTest('needs City Python')
        drawn = s.surfaces()
        for x, z, want in ((2015, -10900, -30.93), (2239.64, -10400.3, -20.71)):   # bare deck, sidewalk
            level = next(level for shape, level, _ in drawn if shape.contains(shapely.Point(x, z)))
            self.assertAlmostEqual(level(x, z), want, delta=.03)

    def test_one_head_per_spot_and_the_nearer_controller_keeps_it(self):
        shared = [10.0, 0.0, 0, 0]
        same_way = s.one_head_each([dict(key='c', at=(0, 0), heads=[[0.0, 0.0, 282, 0]]),
                                    dict(key='d', at=(40, 0), heads=[[6.1, 0.0, 291, 0]])])
        self.assertEqual([c['key'] for c in same_way], ['c'])
        kept = s.one_head_each([dict(key='b', at=(30, 0), heads=[shared]),
                                dict(key='a', at=(0, 0), heads=[list(shared), [-10.0, 0.0, 0, 0]])])
        self.assertEqual([(c['key'], len(c['heads'])) for c in kept], [('a', 2)])


if __name__ == '__main__':
    unittest.main()
