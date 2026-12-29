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

    def test_an_approach_carries_on_past_a_short_piece(self):
        stub = way([(0, -7000), (5, -7000)])
        onward = way([(-100, -7000), (0, -7000)])
        side = way([(0, -7100), (0, -7000)])
        # Travelling west, toward the junction at x 0, along the 5 m stub and beyond it.
        road, at, direction = s.approach([stub, onward, side], stub, 0, 1, 14)
        self.assertIs(road, onward)
        self.assertEqual((round(at), direction), (86, 1))

    def test_signals_skip_roads_that_are_not_the_three(self):
        cross = [way([(-100, -7000), (100, -7000)], name='Roxboro Road'),
                 way([(0, -7100), (0, -6900)], name='Pharr Road')]
        self.assertEqual(s.signals(cross, lambda x, z: True, [(0, -7000)]), [])
        cross[0]['name'] = 'Lenox Road'
        [controller] = s.signals(cross, lambda x, z: True, [(0, -7000)])
        self.assertEqual(sorted(h[3] for h in controller['heads']), [0, 0, 1, 1])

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

    def test_one_head_per_spot_and_the_nearer_controller_keeps_it(self):
        shared = [10.0, 0.0, 0, 0]
        kept = s.one_head_each([dict(key='b', at=(30, 0), heads=[shared]),
                                dict(key='a', at=(0, 0), heads=[list(shared), [-10.0, 0.0, 0, 0]])])
        self.assertEqual([(c['key'], len(c['heads'])) for c in kept], [('a', 2)])


if __name__ == '__main__':
    unittest.main()
