"""Small fixtures for the optional Buckhead corridor overlay."""
import gzip
import json
import subprocess
import unittest
from types import SimpleNamespace

import numpy as np

from PIL import Image

from strip_road import ROOT, conflicts, packet, paint_roofs, strip_old, surface
from tile_finish import FLAT, linear


class RoadOverlayTest(unittest.TestCase):
    def test_roof_crosses_chart_boundary(self):
        ring = [[u, 7, v] for u, v in [(95, 5), (110, 5), (110, 18), (95, 18)]]
        roofs = [[ring, 0, [0]*3+linear(FLAT[0]), [], 0]]
        for left, scale, x in [(0, 1, 99), (100, 1.6, 0)]:
            image = Image.new('RGB', (int(100*scale), 100))
            paint_roofs(image, roofs, left, 0, scale)
            self.assertEqual(image.getpixel((x, 7)), tuple(bytes.fromhex(FLAT[0])))
            self.assertEqual(image.getpixel((x, 20)), (0, 0, 0))

    def test_interior_hump(self):
        # All three asphalt vertices clear the ground. A terrain vertex
        # inside the inclined road still breaches the required 5 cm gap.
        mesh = SimpleNamespace(points=np.array([[0., 0], [4., 0], [0., 4], [1., 1]]),
                               simplices=np.array([[0, 1, 3], [1, 2, 3], [2, 0, 3]]))
        tread = np.array([[[0., 10, 0], [4., 14, 0], [0., 10, 4]]])
        y = np.array([8., 12, 8, 10])
        points, _, _, over = conflicts(mesh, y, tread, None)
        self.assertTrue(len(points))
        np.testing.assert_allclose(points, 1)
        np.testing.assert_allclose(over, 1)
        y[3] -= 1
        self.assertFalse(len(conflicts(mesh, y, tread, None)[0]))

    def test_exact_road_prefix_only(self):
        old = {'v': list(range(27)), 'idx': [0, 1, 2]}
        mesh = {'idx': np.array([3, 4, 5, 0, 1, 2]), 'style': np.zeros(6)}
        for key, values in zip('pnc', np.hsplit(np.arange(27).reshape(3, 9), 3)):
            mesh[key] = np.r_[np.zeros(9), values.ravel()]
        result = strip_old(mesh, old)
        np.testing.assert_equal(result['idx'], [0, 1, 2])
        np.testing.assert_equal(result['c'], np.zeros(9))
        for field, index in [('p', -1), ('idx', 0), ('idx', -1)]:
            with self.subTest(field=field, index=index), self.assertRaises(ValueError):
                wrong = {k: a.copy() for k, a in mesh.items()}
                wrong[field][index] += 1
                strip_old(wrong, old)

    def test_pale_decks_are_road_at_both_scales(self):
        # The street decks over GA 400 are pale concrete, not asphalt.
        parts = [packet(p) for p in json.loads(gzip.decompress((ROOT/'pipeline/prototypes/ga400/mainline.json.gz').read_bytes())).values()]
        far = json.loads(subprocess.run(['node', ROOT/'web/scripts/tiles/road-indices.mjs'], input=json.dumps(parts), text=True, capture_output=True, timeout=45, check=True).stdout)
        kept = beams = 0
        for part, ix in zip(parts, far):
            v = np.array(part['vertices'])
            near, thin = (v[np.array(k).reshape(-1, 3)] for k in (part['indices'], ix))
            decks = lambda t: {tuple(map(tuple, f[:, :3])) for f in t[(t[:, 0, 6] == 108) & (t[:, 0, 4] > 0)]}
            self.assertLessEqual(decks(near), decks(thin))
            kept += len(decks(near))
            self.assertFalse((thin[:, 0, 6] == 148).any())
            beams += np.count_nonzero(near[:, 0, 6] == 148)
            # And the ground is checked against them.
            t = near[np.isin(near[:, 0, 6], (23, 108, 92)) & (near[:, 0, 4] > 0), :, :3]
            a, b = t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]
            self.assertEqual(len(surface(part)), np.count_nonzero(a[:, 0]*b[:, 2] != a[:, 2]*b[:, 0]))
        self.assertGreater(beams, 500)      # the open beams at Lenox Road stay close only
        self.assertGreater(kept, 20)
