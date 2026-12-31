"""Check both index lists and the actual kit join of the permanent Lenox exit."""
import gzip
import json
import os
import sys
import unittest
from tempfile import TemporaryDirectory
from unittest.mock import patch
from pathlib import Path

import numpy as np

from strip_road import PLAIN, bake, digest, packet

sys.path.insert(0, str(PLAIN.parent))
from lenox_west import KEY, build  # noqa: E402


class LenoxWestTest(unittest.TestCase):
    def setUp(self):
        self.leg = json.loads(gzip.decompress(PLAIN.with_name('lenox-west.json.gz').read_bytes()))
        self.cell = self.leg[KEY]
        self.v = np.array(self.cell['v']).reshape(-1, 9)

    def test_replaces_only_the_old_throat_and_meets_the_retained_tread(self):
        self.assertEqual(build(), self.leg)
        source = json.loads(gzip.decompress(PLAIN.with_name('mainline.json.gz').read_bytes()))[KEY]
        v = np.array(source['v']).reshape(-1, 9)
        ids = np.array(source['idx']).reshape(-1, 3)
        cut = v[ids[self.cell['remove']]]
        self.assertEqual(len(cut), 38)
        self.assertEqual(sum(cut[:, 0, 6] == 23), 6)
        kept = v[np.delete(ids, self.cell['remove'], axis=0)]
        tread = self.v[self.v[:, 6] == 23]
        self.assertEqual(tread[:, 2].min(), 12000)
        self.assertEqual(sum(tread[:, 2] == 12000), 2)
        self.assertEqual(set(tread[:, 7]), {37, 165})
        ends = tread[tread[:, 2] > 12000+150*40]
        self.assertEqual(len(ends), 2)
        for q in ends:
            self.assertTrue(np.any(np.all(kept[kept[:, 0, 6] == 23, :, :3] == q[:3], axis=2)))

    def test_bake_keeps_the_permanent_leg_in_both_lists(self):
        # Stop after writing the corridor, before the unrelated terrain pass.
        source = json.loads(gzip.decompress(PLAIN.with_name('mainline.json.gz').read_bytes()))[KEY]
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root/'strip/v1'
            folder.mkdir(parents=True)

            def store(data):
                ref = dict(hash=digest(data), bytes=len(data))
                (folder/(ref['hash']+'.json')).write_bytes(data)
                return ref

            row = dict(key=KEY, coverage=[1400, -11300, 2200, -10500])
            strip = dict(rows=[row], overview=store(b''))
            pin = dict(strip=store(json.dumps(strip).encode()))
            (root/'pin.json').write_text(json.dumps(pin))
            with patch('strip_road.seat_sharp', side_effect=StopIteration), self.assertRaises(StopIteration):
                bake(root, {}, {KEY: source}, root, permanent=self.leg)
            raw, = folder.glob('*.bin')
            data = raw.read_bytes()
        old = packet(source)
        offset = len(old['vertices'])
        ix = np.frombuffer(data, '<u2', offset=18*(offset+len(self.v)))
        split = len(old['indices'])-3*len(self.cell['remove'])+len(self.cell['idx'])
        for run in (ix[:split], ix[split:]):
            np.testing.assert_array_equal(run[-len(self.cell['idx']):], np.array(self.cell['idx'])+offset)

    @unittest.skipUnless(os.getenv('LENOX_OVERLAY'), 'set LENOX_OVERLAY to the road pin folder')
    def test_skirts_reach_both_drawn_grounds(self):
        from i85_feet import Surface
        ground = Surface(Path(os.environ['LENOX_OVERLAY']))
        for kind in ('terrain', 'coarse'):
            for face in self.v.reshape(-1, 4, 9):
                if face[0, 6] == 23:
                    continue
                a, b = face[np.argsort(face[:, 1])[:2], :3]/40+[1100, 223.8, -11600]
                for x, y, z in np.linspace(a, b, 81):
                    self.assertGreaterEqual(ground(x, z, kind)-y, .1, (kind, x, z))
