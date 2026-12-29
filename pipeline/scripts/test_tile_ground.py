"""No network and no survey archive. The shipped table runs on made-up ground."""
import json
import unittest

import numpy as np
import shapely as sh
from PIL import Image

import tile_ground
from tile_ground import correct, seats
from tile_reserves import reserve

LEFT, TOP = 0, 0


def table(mode, points, reach=8, clear=0):
    return {'runs': [dict(id='run', mode=mode, reach=reach, clear=clear, points=points)]}


def sample(grid, x, z):
    """The drawn surface: two triangles a cell, split from northwest to southeast."""
    i, j = int(x//5), int(z//5)
    u, v = x/5-i, z/5-j
    return (grid[j, i]*(1-max(u, v))+grid[j+1, i+1]*min(u, v)
            + grid[j, i+1]*max(u-v, 0)+grid[j+1, i]*max(v-u, 0))


class GroundTest(unittest.TestCase):
    def test_road_stays_clear_of_a_steep_bank_and_the_bank_survives(self):
        # A skewed road in a cutting. The bank climbs 1 m per metre from the road edge.
        axis = np.array([[60, -20, 270], [110, 220, 272]], float)
        along = np.array([50, 240])/np.hypot(50, 240)
        x, z = np.meshgrid(np.arange(0, 201, 5), np.arange(0, 201, 5))
        off = np.abs((x-60)*along[1]-(z+20)*along[0])
        world = 2700+10*np.maximum(off-7, 0)
        fixed = correct(world, LEFT, TOP, table('set', axis.tolist(), 7.125, 7.125))
        for s in np.arange(30, 215, .7):
            for d in np.linspace(-7.1, 7.1, 37):
                px, pz = 60+along[0]*s+along[1]*d, -20+along[1]*s-along[0]*d
                tread = 2700+20*s/np.hypot(50, 240)
                self.assertLess(sample(np.rint(fixed), px, pz), tread)
        np.testing.assert_array_equal(fixed[off > 14.6], world[off > 14.6])
        # Nodes just outside the road keep part of their height instead of dropping to the tread.
        self.assertGreater((fixed-2720)[(off > 10) & (off < 14)].max(), 20)

    def test_the_lowest_claim_wins(self):
        world = np.full((41, 41), 2700.)
        runs = table('set', [[100, 0, 275], [100, 200, 275]])['runs']+table('set', [[106, 0, 272], [106, 200, 272]])['runs']
        self.assertEqual(correct(world, LEFT, TOP, {'runs': runs})[20, 20], 2718)

    def test_a_cap_only_cuts(self):
        world = np.full((41, 41), 2700.)
        world[:, 20] = 2760
        fixed = correct(world, LEFT, TOP, table('cap', [[100, 0, 275], [100, 200, 275]]))
        self.assertTrue((fixed[:, 20] == 2748).all())
        self.assertTrue((fixed[:, 19] == 2700).all())

    def test_ends_are_square(self):
        world = np.full((41, 41), 2700.)
        fixed = correct(world, LEFT, TOP, table('set', [[100, 50, 273], [100, 150, 273]]))
        changed = np.where((fixed != world).any(1))[0]*5
        self.assertEqual((changed.min(), changed.max()), (50, 150))

    def test_filling_a_gap_is_refused(self):
        with self.assertRaisesRegex(ValueError, 'Ground raised'):
            correct(np.full((41, 41), 2600.), LEFT, TOP, table('set', [[100, 50, 273], [100, 150, 273]]))

    def test_the_shipped_table_leaves_the_approved_views_alone(self):
        shipped = json.loads(tile_ground.TABLE.read_text())
        self.assertEqual({r['mode'] for r in shipped['runs']}, {'set', 'cap'})
        left, top = -1000, -11300
        world = np.full((961, 901), 3300.)      # above every level, so every claim shows
        fixed = correct(world, left, top, shipped)
        j, i = np.where(fixed != world)
        # Join (-6500), Lindbergh (-7735) and Armour Yard lie south of the first run.
        self.assertLess(top+5*j.max(), -8100)
        self.assertGreater(left+5*i.min(), 1900)
        # The audit agrees with the bake about which nodes a run seats and which it leaves alone.
        x, z = np.meshgrid(left+5*np.arange(901), top+5*np.arange(961))
        highest, seated, still = seats(x, z, shipped)
        self.assertTrue((fixed <= highest+1e-6).all())
        np.testing.assert_array_equal(fixed[still], world[still])
        self.assertGreater(seated.sum(), 3000)
        # This plateau stands far above any real bank, so clearing cuts deeper than the audit's 1 m.
        self.assertGreater((fixed-highest)[seated].min(), -15)
        # The walled bank is a track mesh: no run may seat its middle at bed level.
        bank = fixed[(-9600-top)//5, (2935-left)//5-6:(2935-left)//5+3]
        self.assertFalse(((bank > 2738) & (bank < 2765)).any())

    def test_the_bake_applies_the_shipped_table(self):
        # Flat ground at bed height beside a kept junction, at the halo origin the bake uses.
        left, top = 2500, -8700
        grid = np.full((61, 61), 2900, '<i2')
        box = sh.box(2600, -8690, 2620, -8670)
        junction = {part: box for part in ('northAllowance', 'split', 'redBridge')}
        before = grid.copy()
        reserve({'Canterbury Junction': junction}, left, top, grid, Image.new('RGB', (301, 301)))
        expected = np.rint(correct(before.astype('f4'), left, top))
        self.assertTrue((expected != before).any())
        np.testing.assert_array_equal(grid, expected)


if __name__ == '__main__':
    unittest.main()
