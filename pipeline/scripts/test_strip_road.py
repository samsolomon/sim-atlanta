"""Small fixtures for the optional Buckhead corridor overlay."""
import gzip
import json
import subprocess
import sys
import unittest
from types import SimpleNamespace

import numpy as np

from PIL import Image

from strip_road import CORNERS, ROOT, conflicts, corner_skyline, driven, packet, paint_roofs, strip_old, surface
from tile_finish import FLAT, linear


class RoadOverlayTest(unittest.TestCase):
    def test_seat_packet_keeps_plain_only_squares_and_offsets_shared_layers(self):
        from strip_road import seat_packet
        deck = dict(vertices=[[1], [2], [3]], indices=[0, 1, 2])
        self.assertEqual(seat_packet(None, deck), deck)
        other = dict(vertices=[[4], [5], [6]], indices=[2, 1, 0])
        self.assertEqual(seat_packet(deck, other), dict(
            vertices=deck['vertices'] + other['vertices'], indices=[0, 1, 2, 5, 4, 3]))

    def test_roof_crosses_chart_boundary(self):
        ring = [[u, 7, v] for u, v in [(95, 5), (110, 5), (110, 18), (95, 18)]]
        roofs = [[ring, 0, [0]*3+linear(FLAT[0]), [], 0]]
        for left, scale, x in [(0, 1, 99), (100, 1.6, 0)]:
            image = Image.new('RGB', (int(100*scale), 100))
            paint_roofs(image, roofs, left, 0, scale)
            self.assertEqual(image.getpixel((x, 7)), tuple(bytes.fromhex(FLAT[0])))
            self.assertEqual(image.getpixel((x, 20)), (0, 0, 0))

    def test_a_corner_square_with_thirteen_lamps_keeps_them_all(self):
        u, v = CORNERS[0]
        source = dict(units=[], buildings=[], roofs=[], trees=[], low=0,
                      lamps=[[u+i, 0, v, 0] for i in range(13)])
        count = 13*12
        low = dict(idx=np.arange(count), p=np.zeros(3*count), n=np.zeros(3*count),
                   c=np.zeros(3*count), base=np.zeros(count), style=np.zeros(count))
        sky = corner_skyline(dict(key='0/1/2'), source, low, {k: a[:0] for k, a in low.items()})
        self.assertEqual(len(sky['idx']), count)

    def test_a_lit_road_comes_off_with_the_points_its_split_added(self):
        road = dict(v=[5, 0, 0, 0, 127, 0, 23, 24, 28,  9, 0, 0, 0, 127, 0, 23, 24, 28,
                       9, 0, 4, 0, 127, 0, 23, 24, 28], idx=[0, 2, 1])
        # Two house points, another lit road's point, then GA 400 split once: a fourth point.
        p = np.array([0, 0, 0, 1, 0, 0, 2, 0, 0, 5, 0, 0, 9, 0, 0, 9, 0, 4, 7, 0, 2])
        c = np.r_[np.zeros(9), np.tile([23, 24, 28], 4)]
        mesh = dict(p=p, n=np.tile([0, 127, 0], 7), c=c, style=np.full(7, -1),
                    base=np.r_[1, 1, -32000, [-31500]*4], idx=np.array([3, 5, 6, 6, 5, 4, 0, 1, 2]))
        data = strip_old(mesh, road)
        self.assertEqual(data['idx'].tolist(), [0, 1, 2])
        self.assertEqual((len(data['style']), len(data['p'])), (3, 9))
        with self.assertRaisesRegex(ValueError, 'Wrong near road source'):
            strip_old(dict(mesh, p=np.where(p == 4, 5, p)), road)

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

    def test_the_bake_leaves_ga_400_where_the_overlay_looks_for_it(self):
        # The bake's own order, on the packed roads, over a square that already holds a building.
        script = '''import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {addHighways,addRoad} from './web/scripts/tiles/compact.mjs';
        const roads=Object.fromEntries(['mainline','i85','ga13'].map(n=>[n,JSON.parse(gunzipSync(readFileSync(`pipeline/prototypes/ga400/${n}.json.gz`)))]));
        const house=()=>({p:Uint16Array.from({length:18},(_,i)=>i+1),n:new Int8Array(18).fill(5),c:new Uint8Array(18).fill(9),style:new Int8Array(6).fill(3),base:new Int16Array(6).fill(4),idx:Uint16Array.of(0,1,2,3,4,5)});
        const plain=m=>Object.fromEntries(Object.entries(m).map(([k,a])=>[k,Array.from(a)]));
        const out={};for(const key of new Set([...Object.keys(roads.mainline),...Object.keys(roads.i85)]))
          out[key]={low:plain(addHighways(house(),key,'low',roads)),high:plain(addHighways(house(),key,'high',roads)),house:plain(house()),i85:plain(addRoad(addRoad(house(),roads.ga13[key]),roads.i85[key]))};
        process.stdout.write(JSON.stringify(out));'''
        run = subprocess.run(['node', '--input-type=module', '-e', script], cwd=ROOT, text=True, capture_output=True, timeout=60)
        self.assertEqual(run.returncode, 0, run.stderr)
        old = json.loads(gzip.decompress((ROOT/'pipeline/prototypes/ga400/mainline.json.gz').read_bytes()))
        both = 0
        for key, some in json.loads(run.stdout).items():
            for tier, left in (('low', 'house'), ('high', 'i85')):
                got = strip_old({k: np.array(a) for k, a in some[tier].items()}, old.get(key))
                for k, a in some[left].items():
                    np.testing.assert_array_equal(got[k], a, f'{key} {tier} {k}')
            both += key in old and len(some['i85']['idx']) > len(some['house']['idx'])
        self.assertGreater(both, 0)          # 0/41/30 and its neighbours carry both roads

    def test_the_ground_is_checked_under_the_blended_end_of_a_street(self):
        # Asphalt turns into the paint's colour over a street's last 20 m, and no other face has those colours.
        sys.path.insert(0, str(ROOT/'pipeline/prototypes/ga400'))
        import arms
        cells = json.loads(gzip.decompress((ROOT/'pipeline/prototypes/ga400/mainline.json.gz').read_bytes()))
        ends = set()
        for key, cell in cells.items():
            i, j = map(int, key.split('/')[1:])
            corner = np.array([800*i-30600, 0, 800*j-32100])
            v = np.array(packet(cell)['vertices'])
            tri = v[np.array(packet(cell)['indices']).reshape(-1, 3)]
            soft = tri[arms.blend(tri[:, 0, 6:9]) & (tri[:, 0, 4] > 0)]
            p = soft[:, :, :3]/40
            p[:, :, [0, 2]] -= 300
            seats = {tuple(np.round(t.ravel(), 6)) for t in surface(packet(cell))}
            for t, q in zip(soft, p):
                e = arms.end_at(q+corner-(0, 100, 0))
                self.assertTrue(e is not None and arms.inward(e, q+corner).max() <= arms.DOWN+.1, (key, q.mean(0)))
                s = t[:, :3].astype(float)
                s[:, [0, 2]] = (s[:, [0, 2]]-12000)/200
                s[:, 1] += 8952
                a, b = s[1]-s[0], s[2]-s[0]
                if a[0]*b[2] != a[2]*b[0]:
                    self.assertIn(tuple(np.round(s.ravel(), 6)), seats)
                    ends.add(e[:2])
        self.assertEqual(ends, {e[:2] for e in arms.ENDS})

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
            t = near[driven(near[:, 0]) & (near[:, 0, 4] > 0), :, :3]
            a, b = t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]
            self.assertEqual(len(surface(part)), np.count_nonzero(a[:, 0]*b[:, 2] != a[:, 2]*b[:, 0]))
        self.assertGreater(beams, 500)      # the open beams at Lenox Road stay close only
        self.assertGreater(kept, 20)
