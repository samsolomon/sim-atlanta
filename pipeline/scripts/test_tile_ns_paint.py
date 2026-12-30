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
