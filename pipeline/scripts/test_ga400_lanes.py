"""The lane table for the traffic layer against the road as packed."""
import hashlib
import json
import math
import sys
import unittest
from pathlib import Path

import numpy as np
import shapely as sh

HERE = Path(__file__).parents[1]/'prototypes/ga400'
sys.path.insert(0, str(HERE))
import lane_table  # noqa: E402
from test_ga400_i85 import pack  # noqa: E402

ENDS = {'edge', 'junction', 'paint'}


class Lanes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.lanes = {v['id']: v for v in json.loads((HERE/'lane-table.json').read_text())['lanes']}
        cls.points = {k: np.array(v['points']) for k, v in cls.lanes.items()}

    def test_every_lane_lies_on_the_drawn_road(self):
        treads, worst, off = lane_table.Treads(), 0, 0
        count = 0
        for p in self.points.values():
            line = sh.LineString(p[:, :2])
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
            for at in np.arange(1, line.length, 10):
                q, y = line.interpolate(at), np.interp(at, s, p[:, 2])
                seen = treads.at(q.x, q.y, y)
                count += 1
                if seen is None:
                    off += 1
                else:
                    worst = max(worst, abs(seen-y))
        self.assertLess(worst, .15)
        self.assertLess(off/count, .005)       # joints between two pieces of road

    def test_lanes_follow_the_painted_lines(self):
        dash = []
        for name in ('mainline.json.gz', 'i85.json.gz'):
            _, tri, colour = pack(name)
            t = tri[(colour == (218, 210, 190)).all(1)]
            n = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0])
            size = np.ptp(t[:, :, [0, 2]], axis=1)
            dash.append(t[(np.hypot(*size.T) < 3.6) & (np.abs(n[:, 1]) > 0)].mean(1))
        dash = np.concatenate(dash)
        lines = [sh.LineString(p[:, :2]) for k, p in self.points.items() if self.lanes[k]['kind'] == 'main']
        tree = sh.STRtree(lines)
        spots = sh.points(dash[:, [0, 2]])
        near = tree.query_nearest(spots, max_distance=3, return_distance=True, all_matches=False)[1]
        self.assertGreater(len(near), 1000)
        # Dashes stand between lanes, half a lane from the middle of each.
        self.assertGreater((np.abs(near-lane_table.decks.LANE/2) < .45).mean(), .9)

    def test_lanes_join(self):
        for k, v in self.lanes.items():
            for n in v['next']:
                a, b = self.points[k][-1], self.points[n][0]
                self.assertLess(np.hypot(*(a-b)[:2]), lane_table.REACH_STREET, (k, n))
                self.assertLess(abs(a[2]-b[2]), .3, (k, n))

    def test_the_table_is_of_the_packed_road(self):
        table = json.loads((HERE/'lane-table.json').read_text())
        self.assertEqual(table['lenoxWestSha256'], hashlib.sha256((HERE/'lenox-west.json.gz').read_bytes()).hexdigest())
        for name, sha in table['packs'].items():
            self.assertEqual(hashlib.sha256((HERE/f'{name}.json.gz').read_bytes()).hexdigest(), sha, name)
        self.assertEqual({(self.lanes[c[0]]['road'], self.lanes[c[-1]]['road']) for c in table['through']},
                         {('GA 400', 'I-85'), ('I-85', 'GA 400'), ('I-85', 'I-85')})
        ends = {(c[0], c[-1]) for c in table['through']}
        # The four the freeway cars take.
        self.assertLessEqual({('369529892/4', '90113474/1'), ('678209707/1', '38982156/4'), ('369529892/1', '1416316128/1'), ('119686441/1', '38982156/1')}, ends)
        for chain in table['through']:
            for a, b in zip(chain, chain[1:]):
                self.assertIn(b, self.lanes[a]['next'])
        for v in table['lanes']:
            for end in ('starts', 'stops'):
                self.assertEqual(v.get(end) == 'edge', end+'Heading' in v, v['id'])

    def test_reviewed_lane_snapshot(self):
        # The traffic owner checks a table once. A later one that only names a newer road pack must hold the same 351 lanes.
        lanes = json.loads((HERE/'lane-table.json').read_text())['lanes']
        self.assertEqual(len(lanes), 351)
        self.assertEqual(hashlib.sha256(json.dumps(lanes, sort_keys=True, separators=(',', ':')).encode()).hexdigest(),
                         '753d9b3b8d970c93ec106da10ec8de1457bdcff8a99d86b096684e9c3e95a521')

    def test_low_mask(self):
        mask = {v['id']: v for v in json.loads((HERE/'low-i85-mask.json').read_text())['lanes']}
        self.assertEqual(set(mask), {k for k, v in self.lanes.items() if v['road'] == 'I-85' and v['kind'] == 'main'})
        for k, v in mask.items():
            line = sh.LineString(self.points[k][:, :2])
            for x, z, y in v['groundY']:
                self.assertIsNotNone(y, k)
                self.assertLess(line.distance(sh.Point(x, z)), .05, k)
            for cut in v['cuts']:
                self.assertTrue(0 <= cut['fromM'] <= cut['toM'] <= line.length+.1, k)
        under = [c for v in mask.values() for c in v['cuts'] if c['kind'] == 'under']
        self.assertTrue(under and all(c['clear'] for c in under))       # every flyover clears a truck on the paint
        self.assertTrue({'Piedmont Road Northeast', 'Lindbergh Drive Northeast', 'Buford-Spring Connector'} <= {c['road'] for v in mask.values() for c in v['cuts'] if c['kind'] == 'crosses'})

    def test_the_ramp_beside_lenox_road_carries_on_from_the_deck(self):
        lanes = self.lanes
        for k in '01':
            street, ramp = lanes['265005028/'+k], lanes['187141950/'+k]
            self.assertEqual(street['next'], [ramp['id']])
            self.assertNotIn('stops', street)
            self.assertNotIn('starts', ramp)
            self.assertLess(np.linalg.norm(np.subtract(street['points'][-1], ramp['points'][0])), .3)
        self.assertEqual(lanes['215904111/0']['into']['lane'], '187141950/1')

    def test_lenox_west_feeds_both_middle_lanes_from_the_north_rim(self):
        for k in (0, 1):
            leg = self.lanes[f'29347048/{k}']
            ramp = self.lanes[f'678209709/{k+1}']
            self.assertEqual(leg['starts'], 'edge')
            self.assertEqual(leg['points'][0][1], -11300)
            self.assertGreater(leg['startsHeading'][1], .95)
            self.assertEqual(leg['next'], [ramp['id']])
            self.assertNotIn('starts', ramp)
            self.assertLess(math.dist(leg['points'][-1], ramp['points'][0]), .3)
        for outer, middle in ((0, 1), (3, 2)):
            opening = self.lanes[f'678209709/{outer}']['from']
            self.assertEqual(opening['lane'], f'678209709/{middle}')
            self.assertAlmostEqual(opening['atM'], 24.5, delta=.3)
        # Southbound, the driver's left is east.
        self.assertGreater(self.points['29347048/0'][0, 0], self.points['29347048/1'][0, 0])

    def test_no_end_is_unexplained(self):
        fed = {n for v in self.lanes.values() for n in v['next']}
        for k, v in self.lanes.items():
            self.assertTrue(v['next'] or 'into' in v or v.get('stops') in ENDS, k)
            self.assertTrue(k in fed or 'from' in v or v.get('starts') in ENDS, k)
            for end in ('into', 'from'):
                if end in v:
                    self.assertIn(v[end]['lane'], self.lanes)
        # Where the drawn road goes on as ground paint.
        self.assertEqual({v['way'] for v in self.lanes.values() if 'paint' in (v.get('stops'), v.get('starts'))},
                         {9234700, 96024372, 543459736, 637254521, 975651169, 1016564628})


if __name__ == '__main__':
    unittest.main()
