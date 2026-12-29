"""Buildings on the Financial Center lid. No network and no survey archive."""
import csv
import inspect
import json
import unittest
from pathlib import Path

import numpy as np
import shapely as sh

import tile_strip
from tile_lid import CLEAR, DATUM, LID, TOP, stand

X, Z = (round(v) for v in LID.centroid.coords[0])
GROUND = 288-DATUM
ON = round(TOP-DATUM, 2)
# From well inside the lid to far outside it.
WIDE = sh.box(X, Z-10, X+120, Z+10)


class LidTest(unittest.TestCase):
    def test_a_building_that_rises_above_the_lid_starts_at_it_with_the_same_roof(self):
        out = stand(WIDE, 80, [(WIDE, GROUND, None)])
        on = [p for p in out if p[1] == ON]
        self.assertEqual(len(on), 1)
        self.assertAlmostEqual(on[0][2], 288+80)
        self.assertAlmostEqual(on[0][0].area, WIDE.intersection(LID).area, delta=1)
        self.assertAlmostEqual(sum(p[0].area for p in out), WIDE.area-WIDE.intersection(CLEAR.difference(LID)).area, delta=1)

    def test_a_building_that_ends_below_the_lid_is_left_out_over_the_tunnel(self):
        out = stand(WIDE, 14.8, [(WIDE, GROUND, None)])
        self.assertTrue(out)
        self.assertLess(sum(p[0].intersection(LID).area for p in out), .5)

    def test_beside_the_lid_base_and_roof_stay(self):
        for height in (14.8, 80):
            for level in (None, 370.0):
                beside = [p for p in stand(WIDE, height, [(WIDE, GROUND, level)]) if p[1] != ON]
                self.assertEqual([p[1:] for p in beside], [(GROUND, level)])
                self.assertAlmostEqual(beside[0][0].area, WIDE.difference(CLEAR).area, delta=1)

    def test_a_building_clear_of_the_lid_is_not_touched(self):
        far = sh.box(X+200, Z, X+220, Z+20)
        placed = [(far, GROUND, None), (far, GROUND, 340.0)]
        self.assertIs(stand(far, 80, placed), placed)

    def test_a_tower_cut_for_the_tracks_is_whole_again_on_the_lid(self):
        halves = [(sh.box(X, Z-10, X+8, Z+10), GROUND, None), (sh.box(X+14, Z-10, X+120, Z+10), GROUND+1, None)]
        on = [p for p in stand(WIDE, 80, halves) if p[1] == ON]
        self.assertAlmostEqual(on[0][0].area, WIDE.intersection(LID).area, delta=1)
        self.assertAlmostEqual(on[0][2], 289+80)

    def test_the_outline_holds_both_roads_and_both_tracks_from_mouth_to_mouth(self):
        path = Path(__file__).parent.parent/'prototypes/ga400/median.csv'
        with path.open() as f:
            rows = [{k: float(v) for k, v in r.items() if v and not k.endswith('tier')} for r in csv.DictReader(f)]
        seen = 0
        for r in rows:
            for off, half in (('sb_off', 7.2), ('nb_off', 7.2), ('w_off', 1.6), ('e_off', 1.6)):
                for edge in (-half, half):
                    if off not in r or not 1840 <= r['s'] <= 2055:
                        continue
                    a = r[off]+edge
                    inside = CLEAR.contains(sh.Point(r['x']-r['tz']*a, r['z']+r['tx']*a))
                    if 1855 <= r['s'] <= 2035:
                        self.assertTrue(inside, (r['s'], off))
                        seen += 1
        self.assertGreater(seen, 100)

    def test_every_mouth_and_its_approach_are_clear_from_wall_to_wall(self):
        afc = json.loads((Path(__file__).parent.parent/'prototypes/ga400/afc.json').read_text())
        self.assertTrue(CLEAR.contains(sh.Point(2367.019, -10176.737)))      # five metres inside the south mouth
        seen = 0
        for c in afc['channels']:
            axis = np.array(c['axis'])
            ahead, behind = (2*p-q for p, q in ((axis[0], axis[1]), (axis[-1], axis[-2])))
            line = sh.LineString([*(c['before'] or [ahead]), *axis, *(c['after'] or [behind])])
            start = line.project(sh.Point(axis[0]))
            for mouth in (start, start+sh.LineString(c['axis']).length):
                for s in np.arange(-10, 10.1, 1):
                    p, a, b = (np.array(line.interpolate(mouth+s+d).coords[0]) for d in (0, -.5, .5))
                    v = (b-a)/np.hypot(*(b-a))
                    for across in np.linspace(-c['width']/2, c['width']/2, 7):
                        q = p+across*np.array([v[1], -v[0]])
                        self.assertTrue(CLEAR.contains(sh.Point(q)), (c['id'], s, across))
                        seen += 1
        self.assertGreater(seen, 1000)

    def test_nothing_stands_over_an_open_approach(self):
        # Eight metres outside the north mouth of road 197122533.
        x, z = 2249.69, -10330.30
        hut = sh.box(x-2, z-2, x+2, z+2)
        self.assertTrue(CLEAR.contains(hut))
        self.assertFalse(LID.intersects(hut))
        self.assertEqual(stand(hut, 80, [(hut, GROUND, None)]), [])
        # A building half over the approach keeps the half beside it and gets nothing on the lid's level.
        for q, base, _ in stand(hut.buffer(30), 80, [(hut.buffer(30), GROUND, None)]):
            self.assertLess(q.intersection(CLEAR.difference(LID)).area, .5)
            self.assertLess(q.intersection(LID).area if base != ON else q.difference(LID).area, .5)

    def test_the_lid_follows_the_model_at_the_start_of_each_outer_road(self):
        """9 m out, square to the way the road runs there. Neither road has a mapped piece before its mouth."""
        afc = json.loads((Path(__file__).parent.parent/'prototypes/ga400/afc.json').read_text())
        found = []
        for k, out in ((0, -9), (3, 9)):
            self.assertEqual(afc['channels'][k]['before'], [])
            a, b = (np.array(p) for p in afc['channels'][k]['axis'][:2])
            v = (b-a)/np.hypot(*(b-a))
            corner = a+out*np.array([v[1], -v[0]])
            self.assertLess(min(np.hypot(*(np.array(p)-corner)) for p in LID.exterior.coords), .1, k)
            found.append(corner)
        self.assertLess(np.hypot(*(found[0]-(2246.59, -10318.67))), .1)

    def test_a_building_all_round_the_lid_leaves_it_open(self):
        podium = sh.box(2200, -10380, 2410, -10140)
        out = stand(podium, 14.8, [(podium, GROUND, None)])
        # The bake draws outer rings only, so a hole would be roofed over.
        self.assertFalse(any(len(q.interiors) for q, *_ in out))
        drawn = [sh.Polygon(q.exterior) for q, *_ in out]
        self.assertLess(sum(q.intersection(CLEAR).area for q in drawn), .5)
        self.assertAlmostEqual(sum(q.area for q in drawn), podium.difference(CLEAR).area, delta=5)
        self.assertEqual({p[1:] for p in out}, {(GROUND, None)})

    def test_the_bake_seats_every_building_through_the_rule(self):
        bake = inspect.getsource(tile_strip._bake)
        self.assertEqual(bake.count('in stand(g,'), 1)
        self.assertLess(bake.index('placed.append('), bake.index('in stand(g,'))


if __name__ == '__main__':
    unittest.main()
