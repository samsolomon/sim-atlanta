import json
import unittest
from unittest.mock import patch

from tile_ns_paint import freight_paint


class FreightPaintTest(unittest.TestCase):
    def test_tread_centres_land_on_world_pixels_across_patch_boundaries(self):
        # Both runs straddle pixel 128, the first centre in the second patch.
        left, top = 1200, -7000
        for points, vertical in [
            ([(1328, -6860, 0), (1328, -6884, 0)], True),
            ([(1316, -6872, 0), (1340, -6872, 0)], False),
        ]:
            with self.subTest(vertical=vertical):
                route = json.dumps([dict(points=points, bridges=[])])
                with patch('tile_ns_paint.ROUTE') as source:
                    source.read_text.return_value = route
                    alpha = freight_paint((144, 144), left, top).getchannel('A')
                for along in (127, 128):
                    weights = [alpha.getpixel((k, along) if vertical else (along, k))
                               for k in range(124, 133)]
                    centre = sum(k * w for k, w in enumerate(weights, 124)) / sum(weights)
                    self.assertAlmostEqual(centre, 128, delta=.1)

    def test_lenox_deck_and_both_walks_keep_their_pixels(self):
        from PIL import Image
        from tile_ns_paint import protect_lenox
        roads = [dict(cls=kind, sub=None, raised=True, pts=[(x, -10175), (x, -10070)])
                 for x, kind in [(3078, 'footway'), (3088, 'tertiary'), (3098, 'footway')]]
        # A fully opaque stand-in also tests the spaces between the three lines.
        paint = Image.new('RGBA', (100, 120), 'white')
        protect_lenox(paint, 3040, -10180, roads)
        for x in range(3077, 3100):
            for z in range(-10170, -10075):
                self.assertEqual(paint.getpixel((x - 3040, z + 10180))[3], 0)
        self.assertEqual(paint.getpixel((20, 50))[3], 255)
        with self.assertRaisesRegex(ValueError, 'Recheck'):
            protect_lenox(paint, 3040, -10180, roads[:-1])
