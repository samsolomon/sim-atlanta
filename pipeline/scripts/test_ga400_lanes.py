"""The lane table for the traffic layer against the road as packed."""
import json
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
                         {9234700, 29346974, 96024372, 543459736, 637254521, 678209709, 975651169, 1016564628})


if __name__ == '__main__':
    unittest.main()
