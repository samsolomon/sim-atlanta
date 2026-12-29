import io
import json
import tempfile
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import numpy as np
from PIL import Image

import aerial

BOX = (-84.3993, 33.7537, -84.3922, 33.7583)     # about 660 m by 510 m


def server(request, timeout):
    """Keeps its pixels square in degrees: the box grows to the picture's shape, as the real one does."""
    q = {k: v[0] for k, v in parse_qs(urlsplit(request.full_url).query).items()}
    w, s, e, n = map(float, q['bbox'].split(','))
    wide, high = map(int, q['size'].split(','))
    px = max((e - w) / wide, (n - s) / high)
    cx, cy = (w + e) / 2, (s + n) / 2
    if q['f'] == 'json':
        extent = dict(xmin=cx - px * wide / 2, xmax=cx + px * wide / 2, ymin=cy - px * high / 2, ymax=cy + px * high / 2)
        return io.BytesIO(json.dumps({'extent': extent, 'width': wide, 'height': high}).encode())
    out = io.BytesIO()
    Image.fromarray(np.zeros((high, wide), 'u1')).save(out, 'TIFF')
    return io.BytesIO(out.getvalue())


class AerialTest(unittest.TestCase):
    def test_the_size_is_square_in_degrees_and_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            picture = aerial.aerial(BOX, .5, [0], cache=Path(tmp), open_url=server)
            self.assertEqual(picture.shape[::-1], aerial.size_for(BOX, .5))
            self.assertEqual(len(list(Path(tmp).iterdir())), 1)

    def test_an_over_wide_answer_stops_and_is_not_kept(self):
        # The Gulch slab's old request: 1100 x 850 is square in metres, not degrees, and came back 613 m for 510.
        with tempfile.TemporaryDirectory() as tmp:
            real, aerial.size_for = aerial.size_for, lambda box, m: (1100, 850)
            try:
                with self.assertRaisesRegex(ValueError, 'other ground'):
                    aerial.aerial(BOX, .5, [0], cache=Path(tmp), open_url=server)
            finally:
                aerial.size_for = real
            self.assertEqual(list(Path(tmp).iterdir()), [])


if __name__ == '__main__':
    unittest.main()
