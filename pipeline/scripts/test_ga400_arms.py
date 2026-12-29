"""The streets beside the Lenox Road and Peachtree Road decks, and the open beams. No survey archive."""
import csv
import json
import math
import sys
import unittest
from pathlib import Path

import numpy as np
import shapely as sh

sys.path.append(str(Path(__file__).parent.parent/'prototypes/ga400'))
import arms  # noqa: E402
import decks  # noqa: E402
import mainline_pack  # noqa: E402
from test_ga400_decks import TRAIN, fine  # noqa: E402
from test_ga400_mainline import heights, load  # noqa: E402

TRUCK = 5.28
samples = lambda shape, step: [p for p in (sh.Point(x, z) for x in np.arange(shape.bounds[0], shape.bounds[2], step)
                                           for z in np.arange(shape.bounds[1], shape.bounds[3], step)) if shape.contains(p)]


class Arms(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.streets = arms.load()
        cls.tri = np.concatenate([c[0] for c in load().values()])

    def test_the_pack_holds_every_street_and_island_without_a_hole(self):
        for s in self.streets:
            seen = 0
            for shapes, up in (([s.road-s.deck.shape.buffer(.3)-sh.union_all(s.islands+s.walks).buffer(.4)], 0), (s.islands+s.walks, decks.KERB)):
                for p in samples(sh.union_all(shapes).buffer(-.3), 2.3):
                    y = heights(self.tri, p.x, p.y)
                    want = float(s.level([[p.x, p.y]])[0])+decks.LIFT+up
                    self.assertTrue(len(y), (s.deck.name, p.x, p.y))
                    self.assertLess(np.abs(y-want).min(), .09, (s.deck.name, p.x, p.y))
                    seen += 1
            self.assertGreater(seen, 400)

    def test_streets_meet_the_decks(self):
        for s, worst in zip(self.streets, (.26, .02)):
            gap = []
            ring = s.deck.shape.exterior
            for v in np.arange(0, ring.length, 1):
                p = ring.interpolate(v)
                if s.road.distance(p) < .3:
                    gap.append(abs(float(s.level([[p.x, p.y]])[0])-float(s.deck.level(p.x, p.y))))
            self.assertGreater(len(gap), 60)
            # Lenox Road's deck is one flat piece. The real one dips at its two northern tips.
            self.assertLess(max(gap), worst)
            self.assertLess(np.percentile(gap, 85), .08)

    def test_streets_meet_the_ramps_where_they_change_over(self):
        s = self.streets[0]
        with (arms.HERE/'ramps.csv').open() as f:
            rows = [r for r in csv.DictReader(f) if r['way'] in arms.RAMPS]
        seen = 0
        for r in rows:
            p = sh.Point(float(r['x']), float(r['z']))
            if s.road.distance(p) < .5 and s.deck.shape.distance(p) > 10:
                self.assertLess(abs(float(s.level([[p.x, p.y]])[0])-float(r['tread'])), .12, r)
                seen += 1
        self.assertGreaterEqual(seen, 3)

    def test_nothing_but_beams_lies_over_the_open_cut(self):
        cut = decks.load_cut().buffer(-.5)
        self.assertGreater(cut.area, 5000)
        for s in self.streets:
            for shape in (s.road-s.deck.shape, *s.islands, *s.walks):
                self.assertLess(shape.intersection(cut).area, 1.5, s.deck.name)

    def test_no_wall_top_stands_above_a_street(self):
        walls = json.loads((arms.HERE/'walls.json').read_text())['walls']
        tops = [q for q, colour in mainline_pack.retaining(walls, decks.load()) if colour == mainline_pack.GRASS]
        seen = 0
        for s in self.streets:
            cover = s.cover()
            for q in tops:
                for i, j in ((0, 2), (1, 3), (0, 1), (1, 2), (2, 3), (3, 0)):
                    for p in q[i]+(q[j]-q[i])*np.linspace(0, 1, 7)[:, None]:
                        if cover.contains(sh.Point(p[0], p[2])):
                            self.assertLess(p[1]+mainline_pack.DATUM, float(s.level([[p[0], p[2]]])[0])+decks.LIFT-.04, (p[0], p[2]))
                            seen += 1
        self.assertGreater(seen, 200)

    def test_streets_have_no_slits(self):
        for s in self.streets:
            for part in sh.get_parts(s.road):
                for hole in part.interiors:
                    self.assertGreater(sh.Polygon(hole).buffer(-.5).area, 1, (s.deck.name, hole.centroid))

    def test_paint_lies_on_the_street(self):
        for s in self.streets:
            for q, colour in s.paint():
                c = q.mean(0)
                self.assertTrue(s.road.buffer(.3).contains(sh.Point(c[0], c[2])))
                off = q[:, 1]-s.level(q[:, [0, 2]])-decks.LIFT
                self.assertGreater(off.min(), -.01)
                self.assertLess(off.max(), .13)

    def test_beams_clear_the_trains_and_the_traffic(self):
        count = 0
        for road, some in arms.beams():
            for inner, outer in some:
                r = min(fine, key=lambda r: math.hypot(r['x']-inner[0], r['z']-inner[2]))
                offs = [-(p[0]-r['x'])*r['tz']+(p[2]-r['z'])*r['tx'] for p in (inner, outer)]
                for off, bed in (('w_off', 'w_bed'), ('e_off', 'e_bed')):
                    # Over a train or well to its side.
                    beside = min(abs(o-r[off]) for o in offs)-arms.THICK > 1.89+.6 and (offs[0]-r[off])*(offs[1]-r[off]) > 0
                    self.assertTrue(beside or min(inner[1], outer[1])-arms.TALL-r[bed] > TRAIN+.5, (road, inner))
                self.assertGreater(min(inner[1], outer[1])-arms.TALL-.15-r[road+'_y'], TRUCK)
                # The posts under the inner ends stand off the lanes.
                self.assertGreater(abs(offs[0]-r[road+'_off'])-arms.POST/2, 7.125, (road, offs[0], r[road+'_off']))
                count += 1
        self.assertEqual(count, sum(b[3] for b in arms.BEAMS))

    def test_the_price_stays_inside_what_was_agreed(self):
        n = sum(len(q)-2 for q, _ in arms.faces())
        beams = sum(len(q)-2 for q, _ in arms.beam_faces())
        self.assertLess(beams, 700)
        self.assertLess(n, 2450)            # 2,401 as packed, with the 72 the rounded openings add to the deck

    def test_faces_look_up_or_sideways(self):
        for q, _ in (f for s in self.streets for f in s.faces()):
            self.assertGreater(np.cross(q[1]-q[0], q[2]-q[0])[1], -1e-6)

    def test_ground_table_holds_the_streets_down(self):
        runs = {r['id'] for r in json.loads((Path(__file__).parent/'tile_ground.json').read_text())['runs']}
        names = {n for n, *_ in arms.cuts()}
        self.assertGreater(len(names), 60)
        self.assertLessEqual(names, runs)

    def test_trees_stand_on_the_median(self):
        found = json.loads((Path(__file__).parent/'tile_ground.json').read_text())['trees']
        self.assertEqual(found, arms.trees())
        self.assertEqual(len(found), 5)
        for x, z, _, radius in found:
            self.assertTrue(all((v*2).is_integer() for v in (x, z, radius)))      # strip-bake.mjs
            self.assertTrue(any(p.contains(sh.Point(x, z)) for p in self.streets[0].islands))


if __name__ == '__main__':
    unittest.main()
