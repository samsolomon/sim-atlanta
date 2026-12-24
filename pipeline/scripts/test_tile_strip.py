"""No network. Run the packet checks with the explicitly staged strip directory."""
import json
import os
import tempfile
import unittest
from pathlib import Path

from PIL import Image
import shapely as sh

from tile_world import BOARD, coverage
from tile_strip import STRIP, textures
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

    def test_one_metre_stripe_between_height_samples(self):
        with tempfile.TemporaryDirectory() as tmp:
            pic = Image.new('RGB',(801,801),'#76787c')
            # A one-metre lane mark at x=402 never lands on a 5 m vertex.
            for y in range(801):
                pic.putpixel((402,y),(216,189,121))
            textures(pic,Path(tmp),'test')
            for size in (512,800,1152):
                with Image.open(Path(tmp)/f'test-{size}.png') as chart:
                    col = round(402*(size-1)/800)
                    for row in (0,size-1):
                        self.assertGreater(chart.getpixel((col,row))[0],130)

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
        by_part = {(r['site'],r['part']):r for r in records}
        for name,part,owner,grade in [
                ('Buckhead','platform','0/40/26',290.8),
                ('Lenox','platform','0/42/27',None),
                ('Lenox','westPortal','0/41/27',277.4),
                ('Lenox','eastPortal','0/42/27',280.8),
                ('Lindbergh Center','cut','0/40/30',259.7),
                ('Armour Yard','yard','0/40/31',249.6)]:
            rec = by_part[name,part]
            self.assertEqual((rec['owner'],rec['gradeM']),(owner,grade))

        def covers(site,part,*points):
            polygon = sh.geometry.shape(by_part[site,part]['footprint'])
            for point in points:
                self.assertTrue(polygon.covers(sh.Point(point)),(site,part,point))
        covers('Lenox','westPortal',(2919,-10048),(2915,-10054))
        covers('Lenox','eastPortal',(3353,-10327),(3346,-10339))
        covers('Lenox','tunnel',(3143,-10205))
        covers('Lindbergh Center','cut',(2016,-7575),(2027,-7572),(2048,-7722))
        covers('Buckhead','median',(2138,-10586))
        covers('Canterbury Junction','split',(2656,-8659),(2669,-8677))
        self.assertFalse(by_part['Lenox','tunnel']['graded'])
        self.assertFalse(by_part['Canterbury Junction','northAllowance']['graded'])
        owner = next(r for r in index['rows'] if r['key']=='0/41/26')
        self.assertLessEqual(owner['bounds'][1],-11300.63)
