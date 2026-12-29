"""The near ground images leave out only the raised roads that are really drawn there."""
import inspect
import json
import sys
import unittest
from pathlib import Path

import numpy as np
import shapely as sh

import tile_drawn
import tile_strip
from tile_drawn import undrawn
from test_ga400_i85 import pack
from test_ga400_mainline import heights

ROAD, WALK, PALE = (23, 24, 28), (170, 163, 148), (108, 103, 91)


def road(pts, cls='motorway', sub=None, raised=False):
    return dict(cls=cls, sub=sub, raised=raised, pts=[tuple(p) for p in pts])


class Drawn(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.table = json.loads(Path(tile_drawn.__file__).with_name('tile_drawn.json').read_text())
        tri, colour = [], []
        for name in ('mainline.json.gz', 'i85.json.gz'):
            _, t, c = pack(name)
            tri.append(t)
            colour.append(c)
        tri, colour = np.concatenate(tri), np.concatenate(colour)
        cls.top = tri[((colour == ROAD).all(1) | (colour == WALK).all(1) | (colour == PALE).all(1))]

    def all(self, kind):
        return self.table['ga400'][kind]+self.table['i85'][kind]

    def test_i_85_keeps_its_paint_where_the_mesh_does_not_draw_it(self):
        length = lambda roads: sum(sh.LineString(r['pts']).length for r in roads)
        for kind, sub, raised in (('lines', None, False), ('ramps', 'link', True)):
            i85, ga400 = ([road(p, sub=sub, raised=raised) for p in self.table[k][kind] if sh.LineString(p).length > 60] for k in ('i85', 'ga400'))
            self.assertTrue(i85 and ga400)
            self.assertLess(length(undrawn(i85)), .1*length(i85))
            self.assertGreater(length(undrawn(i85, False)), .9*length(i85))
            self.assertLess(length(undrawn(ga400, False)), .1*length(ga400))
        # The bake puts it back in the two images that go with the Low mesh.
        bake = inspect.getsource(tile_strip._bake)
        self.assertIn('for i85 in (True,False)', bake)
        self.assertIn('((near,(512,800)),(nearest,(1152,)))', bake)
        # High's third and fourth squares have I-85 as well, so they get their own small image without the paint.
        self.assertIn("textures(pic, out, name+'-i85', interior, (512,))", bake)

    def test_no_road_is_left_out_without_the_real_one_in_its_place(self):
        seen = 0
        for pts in self.all('lines')+self.all('ramps'):
            line = sh.LineString(pts)
            for s in np.arange(1, line.length-1, 10):
                p = line.interpolate(s)
                if -6502 < p.y or p.x > 3498:
                    continue
                self.assertTrue(len(heights(self.top, p.x, p.y)), (p.x, p.y))
                seen += 1
        for ring in self.table['decks']:
            p = sh.Polygon(ring).representative_point()
            self.assertTrue(len(heights(self.top, p.x, p.y)), (p.x, p.y))
        self.assertGreater(seen, 450)

    def test_the_table_matches_the_roads(self):
        sys.path.append(str(Path(__file__).parent.parent/'prototypes/ga400'))
        import decks
        import drawn
        for road in ('ga400', 'i85'):
            self.assertEqual(self.table[road], dict(lines=drawn.lines(road), ramps=drawn.raised(road)))
        self.assertEqual(self.table['decks'], [d.ring.round(2).tolist() for d in decks.load()])

    def test_a_drawn_bridge_goes_and_its_ends_stay(self):
        pts = np.array(max(self.all('lines'), key=lambda q: sh.LineString(q).length))
        a, b = (2*p-q for p, q in ((pts[0], pts[1]), (pts[-1], pts[-2])))
        out = undrawn([road([a, *pts, b])])
        self.assertTrue(out)
        self.assertLess(sum(sh.LineString(r['pts']).intersection(sh.LineString(pts)).length for r in out), 10)

    def test_a_raised_ramp_goes_and_the_road_beneath_it_stays(self):
        pts = max(self.all('ramps'), key=lambda q: sh.LineString(q).length)
        self.assertEqual(undrawn([road(pts, sub='link')]), [])
        self.assertEqual(undrawn([road(pts)]), [road(pts)])
        # The road beneath may be a ramp too, on the same line in either order.
        under, over = road(pts, sub='link'), road(pts, sub='link', raised=True)
        self.assertEqual(undrawn([under, over]), [under])
        self.assertEqual(undrawn([over, under]), [under])

    def test_ga_13_keeps_its_paint_where_it_passes_under_i_85(self):
        axes = json.loads((Path(__file__).parent.parent/'prototypes/ga400/axes.json').read_text())
        roads = [road(v['pts']) for k, v in axes.items() if v['tags'].get('ref') == 'GA 13']
        self.assertGreater(len(roads), 3)
        self.assertEqual(undrawn(roads), roads)

    def test_everything_else_stays_as_it_was(self):
        pts = np.array(max(self.all('lines'), key=lambda q: sh.LineString(q).length))
        m = pts[len(pts)//2]
        across = road([m-(60, 60), m+(60, 60)]) if np.abs(np.diff(pts[len(pts)//2-1:len(pts)//2+1], axis=0)@[1, 1]).max() < 20 else road([m-(60, -60), m+(60, -60)])
        others = [road(pts, 'secondary'), road(pts, sub='link'), across, road([(0, 0), (90, 0)]), road([(0, 0), (90, 0)], 'primary', raised=True)]
        self.assertEqual(undrawn(others), others)

    def test_a_street_leaves_only_its_raised_part_on_a_deck(self):
        deck = sh.Polygon(self.table['decks'][1])
        c = deck.centroid
        line = [(c.x-80, c.y-60), (c.x+80, c.y+60)]
        self.assertEqual(undrawn([road(line, 'primary')]), [road(line, 'primary')])
        out = undrawn([road(line, 'primary', raised=True)])
        self.assertGreaterEqual(len(out), 2)
        self.assertLess(sum(sh.LineString(r['pts']).intersection(deck).length for r in out), .1)

    def test_the_far_image_and_the_stand_in_mesh_keep_every_road(self):
        bake = inspect.getsource(tile_strip._bake)
        self.assertIn("(name+'.rgb')).write_bytes(np.asarray(image.crop(", bake)
        self.assertIn('image, nearest = near.copy(), near.copy()', bake)
        self.assertIn('pic = near.crop(', bake)


if __name__ == '__main__':
    unittest.main()
