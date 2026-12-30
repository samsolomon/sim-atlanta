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
        cls.tri, cls.colour = (np.concatenate(some) for some in list(zip(*load().values()))[:2])

    def test_the_pack_holds_every_street_and_island_without_a_hole(self):
        for s in self.streets:
            seen = 0
            for shapes, up in (([s.road-s.deck.shape.buffer(.3)-sh.union_all(s.islands+s.walks).buffer(.4)], 0), (s.islands+s.walks, decks.KERB)):
                for p in samples(sh.union_all(shapes).buffer(-.3), 2.3):
                    y = heights(self.tri, p.x, p.y)
                    want = float(s.level([[p.x, p.y]])[0])+decks.LIFT+up
                    end = arms.end_at(np.array([[p.x, want-arms.BASE, p.y]]))
                    want -= arms.lowered(end, p.x, p.y, up) if end else 0
                    self.assertTrue(len(y), (s.deck.name, p.x, p.y))
                    # The slope down to the deck is drawn in flat pieces, so allow it a little more.
                    self.assertLess(np.abs(y-want).min(), .15 if p.distance(s.deck.shape) < arms.SETTLE+1 else .09, (s.deck.name, p.x, p.y))
                    seen += 1
            self.assertGreater(seen, 400)

    def test_a_street_comes_down_to_its_paint_where_it_ends(self):
        # The lip was 0.30 to 0.48 m. Asphalt has the paint's colour at the edge and its own 20 m in.
        road = (self.colour == decks.ROAD).all(1) | arms.blend(self.colour)
        for e in arms.ENDS:
            axis, edge, way, along, lip, _ = e
            for o, high in zip(along, lip):
                at = lambda d: ((edge+way*d, o) if axis == 0 else (o, edge+way*d))
                s = min(self.streets, key=lambda s: s.area.distance(sh.Point(at(1))))
                y = heights(self.tri[road], *at(.5))
                self.assertLess(abs(y-(float(s.level([at(.5)])[0])+decks.LIFT-high)).min(), .13, (edge, o))
            near = [c for t, c in zip(self.tri[road], self.colour[road]) if arms.end_at(t-(0, arms.BASE, 0)) is e and arms.inward(e, t[:1])[0] < .05]
            self.assertTrue(near and all(tuple(c) == arms.SOFT for c in near), edge)

    def test_lenox_east_markings_reach_the_asphalt_fade(self):
        # A colour rule alone cannot fix a line clipped away 26 m before the edge.
        end = arms.ENDS[1]
        p = np.array([[2150-d, 291.8-arms.BASE, -10938] for d in (0, 10, 20)])
        road = arms.tones(p, decks.ROAD, True)
        for colour in (decks.YELLOW, decks.WHITE, decks.CONCRETE):
            line = arms.tones(p, colour, True)
            self.assertLessEqual(abs(line[0]-road[0]).max(), 2)  # grey() keeps asphalt codes unique
            self.assertLess(road[1, 0], line[1, 0])
            self.assertLess(line[1, 0], colour[0])
            self.assertEqual(tuple(line[2]), colour)
            pieces = [q for q, c in self.streets[0].paint() if c == colour and arms.end_at(q-(0, arms.BASE, 0)) is end]
            self.assertTrue(pieces and min(arms.inward(end, q).min() for q in pieces) < 5, colour)

    def test_a_cut_beside_a_corner_goes_through_it(self):
        # Both faces of an edge must agree. One was cut 3 cm from its corner, and a 21 m hair of ground showed.
        t = np.array([[0, 0, 0], [20, 0, 0], [9, 0, 12.]])
        for off in (.03, -.03):
            pieces = arms.slit(t, t[:, 0]-9+off)
            self.assertEqual(len(pieces), 2)
            self.assertEqual({tuple(p) for q in pieces for p in q} & {(9, 0, 12)}, {(9, 0, 12)})
            self.assertEqual(sum(tuple(p) == (9, 0, 12) for q in pieces for p in q), 2)

    def test_only_a_street_end_has_the_blended_asphalt(self):
        # Three tools take that colour for road, so nothing else may have it.
        soft = arms.blend(self.colour)
        self.assertGreater(soft.sum(), 50)
        for t in self.tri[soft]-(0, arms.BASE, 0):
            e = arms.end_at(t)
            self.assertTrue(e is not None and arms.inward(e, t).max() <= arms.DOWN+.1, t.mean(0))

    def test_streets_meet_the_decks(self):
        # In the finished pack, after its rounding: both surfaces at every half metre of the edge.
        for s in self.streets:
            gap, ring = [], s.deck.shape.exterior
            near = sh.intersects(sh.polygons(self.tri[:, :, [0, 2]]), ring.buffer(.2))
            tri, colour = self.tri[near], self.colour[near]
            road, deck = (tri[(colour == c).all(1)] for c in (decks.ROAD, s.deck.tread))
            for v in np.arange(.25, ring.length, .5):
                p, q = (np.array(ring.interpolate(v+d).coords[0]) for d in (0, .05))
                n = np.array([(q-p)[1], -(q-p)[0]])/np.hypot(*(q-p))
                n = -n if s.deck.shape.contains(sh.Point(p+n*.1)) else n
                out, back = p+n*.06, p-n*.06
                if s.road.contains(sh.Point(out).buffer(.03)) and s.deck.shape.contains(sh.Point(back)):
                    gap.append((abs(heights(road, *out).max()-heights(deck, *back).max()), *p.round(2)))
            self.assertGreater(len(gap), 100)
            self.assertLess(max(gap)[0], .02, (s.deck.name, max(gap)))

    def test_no_street_shows_through_a_deck(self):
        for s in self.streets:
            inside = s.deck.shape.buffer(-.02)
            for q, colour in s.faces():
                if colour != decks.ROAD:
                    continue
                for part in sh.get_parts(sh.Polygon(q[:, [0, 2]]) & inside):
                    if part.geom_type != 'Polygon' or part.area < .01:
                        continue
                    p = np.array(part.exterior.coords)
                    a = np.c_[q[:, [0, 2]]-q[0, [0, 2]], np.ones(len(q))]
                    y = np.c_[p-q[0, [0, 2]], np.ones(len(p))]@np.linalg.lstsq(a, q[:, 1], rcond=None)[0]
                    self.assertLess((y-s.deck.level(*p.T)-decks.LIFT).max(), 0, (s.deck.name, p.mean(0)))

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

    def test_lenox_road_narrows_to_the_paint_that_carries_on(self):
        s = self.streets[0]
        self.assertEqual(sorted(s.ends), ['678209710', '883734876', '9246897', '946395534'])
        west, _, east, _ = s.area.bounds
        for x in (west+.5, east-.5):
            across = sh.LineString([(x, -10990), (x, -10800)]) & s.road
            self.assertEqual(len(sh.get_parts(across)), 2)
            for part in sh.get_parts(across):
                self.assertLess(part.length, 13)
        for q, _ in s.paint():
            self.assertGreater(q[:, 0].mean(), west+20)
            if q[:, 0].mean() >= east-20:
                # End 10 now carries its markings through the narrowing asphalt.
                self.assertTrue(s.road.buffer(.5).covers(sh.Polygon(q[:, [0, 2]])))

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

    def test_the_pack_holds_every_beam_above_the_road(self):
        # Walk along each row a metre in from its girder and count what the pack has overhead.
        found = []
        for road, some in arms.beams():
            inward = (some[:, 1]-some[:, 0])[:, [0, 2]]
            line = sh.LineString(some[:, 0][:, [0, 2]]+inward/np.hypot(*inward.T)[:, None])
            over = []
            for v in np.arange(-.6, line.length+.6, .1):
                p = np.array(line.interpolate(min(max(v, 0), line.length)).coords[0])
                p += (np.array(line.coords[-1])-line.coords[0])/line.length*(v-min(max(v, 0), line.length))
                r = min(fine, key=lambda r: math.hypot(r['x']-p[0], r['z']-p[1]))
                y = heights(self.tri, *p)
                y = y[(y > r[road+'_y']+3) & (y < some[:, :, 1].max()+.05)]
                if len(y):
                    self.assertGreater(y.max()-arms.TALL-r[road+'_y'], TRUCK, (road, p))
                over.append(len(y) > 0)
            found.append(sum(b and not a for a, b in zip([False, *over], over)))
        self.assertEqual(found, [22, 27, 11, 15])

    def test_the_price_stays_inside_what_was_agreed(self):
        n = sum(len(q)-2 for q, _ in arms.faces())
        beams = sum(len(q)-2 for q, _ in arms.beam_faces())
        self.assertLess(beams, 700)
        self.assertLess(n, 2650)            # 2,609 as packed, with the 72 the rounded openings add to the deck; 2,900 agreed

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
