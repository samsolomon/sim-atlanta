import unittest

import numpy as np

import strip_pools as s

BOX = (0, 0, 800, 800)


class StripPools(unittest.TestCase):
    def test_a_lamp_lights_its_own_ground_and_no_further(self):
        a = s.alpha(BOX, 800, [(400, 400)])
        k = 800 / 801
        self.assertLess(a[int(400 * k), int(400 * k)], 170)
        self.assertEqual(a[int(400 * k), int(415 * k)], 255)
        self.assertEqual(a[0, 0], 255)

    def test_coarse_sheets_keep_the_light_and_seams_meet(self):
        fine, coarse = (s.light(BOX, n, [(403, 397)]) for n in (1152, 192))
        area = lambda m: (m ** 2.2).sum() * (801 / len(m)) ** 2
        self.assertAlmostEqual(area(coarse) / area(fine), 1, delta=.05)
        lamp = [(800, 400)]
        west = s.light((0, 0, 800, 800), 800, lamp)[400, -1]
        east = s.light((800, 0, 1600, 800), 800, lamp)[400, 0]
        self.assertAlmostEqual(float(west), float(east), delta=.02)
        for n in (192, 1152):
            np.testing.assert_array_equal(s.alpha((0, 0, 800, 800), n, lamp)[:, -1],
                                          s.alpha((800, 0, 1600, 800), n, lamp)[:, 0])

    def test_two_lamps_add_but_never_past_full(self):
        one, two = (s.light(BOX, 800, [(400, 400)] * n) for n in (1, 2))
        self.assertGreaterEqual(two.max(), one.max())
        self.assertLessEqual(two.max(), 1)
        np.testing.assert_array_equal(one, s.light(BOX, 800, [(400, 400)]))


if __name__ == '__main__':
    unittest.main()
