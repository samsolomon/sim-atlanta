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

    def test_no_road_is_left_out_without_the_real_one_in_its_place(self):
        seen = 0
        for pts in self.table['lines']+self.table['ramps']:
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
        self.assertEqual(self.table['lines'], drawn.lines())
        self.assertEqual(self.table['ramps'], drawn.raised())
        self.assertEqual(self.table['decks'], [d.ring.round(2).tolist() for d in decks.load()])

    def test_a_drawn_bridge_goes_and_its_ends_stay(self):
        pts = np.array(max(self.table['lines'], key=lambda q: sh.LineString(q).length))
        a, b = (2*p-q for p, q in ((pts[0], pts[1]), (pts[-1], pts[-2])))
        out = undrawn([road([a, *pts, b])])
        self.assertTrue(out)
        self.assertLess(sum(sh.LineString(r['pts']).intersection(sh.LineString(pts)).length for r in out), 10)

    def test_a_raised_ramp_goes_and_the_road_beneath_it_stays(self):
        pts = max(self.table['ramps'], key=lambda q: sh.LineString(q).length)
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
        pts = np.array(max(self.table['lines'], key=lambda q: sh.LineString(q).length))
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
        self.assertIn('far = image.copy()', bake)
        self.assertIn('pic = near.crop(', bake)


if __name__ == '__main__':
    unittest.main()
