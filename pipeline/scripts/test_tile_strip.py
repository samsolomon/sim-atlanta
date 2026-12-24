"""No network. Run the packet checks with the explicitly staged strip directory."""
import json
import os
import tempfile
import unittest
from pathlib import Path

from tile_world import BOARD, coverage
from tile_strip import STRIP
from tile_strip_audit import audit, checked


class StripTest(unittest.TestCase):
    def test_combined_lattice(self):
        def leaves(bounds):
            return {k:v for k,v in coverage(bounds) if k.startswith('0/')}
        original = leaves(BOARD)
        strip = leaves(STRIP)
        self.assertEqual((len(original),len(strip)),(60,36))
        self.assertFalse(original.keys() & strip.keys())
        self.assertEqual(original | strip, leaves((*STRIP[:3],BOARD[3])))
        self.assertEqual(sum((a-x)*(b-z) for x,z,a,b in strip.values()),21_600_000)
        self.assertEqual(strip['0/42/26'],(3000,-11300,3500,-10500))
        self.assertEqual(strip['0/37/31'],(-1000,-7300,-200,-6500))

    def test_only_listed_verified_bytes(self):
        from tile_release import digest
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root/'strip').mkdir()
            name = digest(b'abc')
            packet = root/'strip'/name
            ref = dict(hash=name,bytes=3)
            packet.write_bytes(b'abc')
            self.assertEqual(checked(root,ref),b'abc')
            packet.write_bytes(b'cba')
            with self.assertRaises(ValueError):
                checked(root,ref)
            with self.assertRaises(ValueError):
                checked(root,dict(hash='../bad',bytes=3))

    @unittest.skipUnless(os.getenv('I285_STRIP') and os.getenv('TILE_INDEX'),'Needs paired local release')
    def test_staged_strip(self):
        folder = Path(os.environ['I285_STRIP'])
        prior = Path(os.environ['TILE_INDEX'])
        self.assertEqual(audit(folder,prior),(60,6))
        index = json.loads(checked(folder,json.loads((folder/'strip.json').read_bytes())))
        records = json.loads(checked(folder,index['reservations']))
        for name,owner,grade in [('Buckhead','0/41/27',292.8),('Lenox','0/42/27',283.5),
                                 ('Lindbergh Center','0/40/30',265.6),('Armour Yard','0/40/31',249.6)]:
            for rec in records:
                if rec['site'] == name and rec['part'] != 'lead':
                    self.assertEqual((rec['owner'],rec['gradeM']),(owner,grade))
        owner = next(r for r in index['rows'] if r['key']=='0/41/26')
        self.assertLessEqual(owner['bounds'][1],-11300.63)
