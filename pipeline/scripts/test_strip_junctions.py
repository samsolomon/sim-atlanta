"""Low junctions reuse the lamp light baked into each source chart."""
import json
import unittest
from io import BytesIO

import numpy as np
from PIL import Image

from strip_pools import SPOTS, alpha, lamp_points
from strip_road import CORNERS, paint_corners


class JunctionPoolsTest(unittest.TestCase):
    def test_the_ground_pools_take_seated_lamps(self):
        lamps = json.loads(SPOTS.read_text())['lamps']
        self.assertIn(4, {len(lamp) for lamp in lamps})
        self.assertEqual(len(lamp_points(None, [])), len(lamps))

    def test_all_junctions_keep_lamp_pools(self):
        # Build the 800 and 500 m leaves around the actual junctions. Only a single
        # triangle is needed per leaf to exercise the chart rewrite.
        lamps = json.loads(SPOTS.read_text())['lamps']
        lights = [(x, z) for x, z, *_ in lamps if any(
            abs(x-u) < 100 and abs(z-v) < 100 for u, v in CORNERS)]
        self.assertEqual(len(lights), 22)
        origins = sorted({(x-dx, z-dz) for x, z in CORNERS
                          for dx in (0, 800) for dz in (0, 800)})
        rows, sources = [], {}
        mesh = {'layout': {'p': ['Uint16Array', 0, 9], 'uv': ['Uint16Array', 18, 6]},
                'body': np.array([0, 0, 0, 40, 0, 0, 0, 0, 40] + [0]*6, '<u2').tobytes()}
        faces = {'layout': {'idx': ['Uint16Array', 0, 3]},
                 'body': np.array([0, 1, 2], '<u2').tobytes()}
        for i, (x, z) in enumerate(origins):
            box = [x, z, min(x+800, 3500), z+800]
            image = Image.new('RGB', (800, 800), 'grey')
            image.putalpha(Image.fromarray(alpha(box, 800, lights)))
            buf = BytesIO()
            image.save(buf, 'PNG')
            sources[i] = buf.getvalue()
            rows.append(dict(key=str(i), coverage=box, paint={'800': {'body': sources[i]}}, coarse=mesh))
        strip = dict(rows=rows, shared={'far800': faces, 'far500': faces})
        sheet = paint_corners(strip, lambda ref: ref['body'], lambda data: data, [])
        seen, slots = set(), set()
        for i, row in enumerate(rows):
            x, z, right, _ = row['coverage']
            scale = 800 / (right-x)
            source = Image.open(BytesIO(sources[i])).getchannel('A')
            for left, top, slot in row['patches']:
                slots.add(slot)
                a, b = round((left-x)*scale), top-z
                expected = source.crop((a, b, a+round(100*scale), b+100)).resize((40, 40), Image.Resampling.LANCZOS)
                actual = sheet.getchannel('A').crop((40*slot, 0, 40*slot+40, 40))
                np.testing.assert_array_equal(actual, expected)
                for u, v in lights:
                    if left <= u < left+100 and top <= v < top+100:
                        self.assertLess(actual.getpixel((int((u-left)*.4), int((v-top)*.4))), 200)
                        seen.add((u, v))
        self.assertEqual(slots, set(range(20)))
        self.assertEqual(seen, set(lights))
