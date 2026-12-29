"""The packed GA 400 roads against the survey levels, the tracks and the square edges."""
import csv
import gzip
import json
import sys
import unittest
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent.parent/'prototypes/ga400'
ROAD, WALL = (23, 24, 28), (149, 141, 124)


def load():
    out = {}
    for key, m in json.loads(gzip.decompress((HERE/'mainline.json.gz').read_bytes())).items():
        i, j = map(int, key.split('/')[1:])
        v = np.array(m['v']).reshape(-1, 9)
        p = v[:, :3]/40+(800*i-30600-300, -100+323.8, 800*j-32100-300)
        out[key] = p[np.array(m['idx']).reshape(-1, 3)], v[np.array(m['idx'])[::3], 6:], v
    return out


def heights(tri, x, z):
    """Every level at which these triangles cover a point."""
    a, b, c = tri[:, 0], tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]
    area = b[:, 0]*c[:, 2]-b[:, 2]*c[:, 0]
    flat = np.abs(area) > 1e-6
    a, b, c, area = a[flat], b[flat], c[flat], area[flat]
    v = ((x-a[:, 0])*c[:, 2]-(z-a[:, 2])*c[:, 0])/area
    w = (b[:, 0]*(z-a[:, 2])-b[:, 2]*(x-a[:, 0]))/area
    on = np.minimum(np.minimum(v, w), 1-v-w) > -1e-6
    return (a[:, 1]+v*b[:, 1]+w*c[:, 1])[on]


class Mainline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cells = load()
        tri = np.concatenate([c[0] for c in cls.cells.values()])
        colour = np.concatenate([c[1] for c in cls.cells.values()])
        cls.road = tri[(colour == ROAD).all(1)]
        cls.wall = tri[(colour == WALL).all(1)]
        paint = ~((colour == ROAD) | (colour == WALL) | (colour == (99, 91, 79))).all(1)
        cls.paint = tri[paint]
        with (HERE/'median.csv').open() as f:
            cls.rows = [{k: float(v) for k, v in r.items() if v and not k.endswith('tier')} for r in csv.DictReader(f)]

    def test_both_roads_stand_at_the_survey_levels_with_no_holes(self):
        for run in ('sb', 'nb'):
            seen = 0
            for r in self.rows:
                # Beyond station 3050 the northbound chain is still on the ground, to z -7449.
                if run+'_off' not in r or r['z'] > -7990:
                    continue
                for across in (-6, -2, 2, 6):
                    at = r[run+'_off']+across
                    level = heights(self.road, r['x']-r['tz']*at, r['z']+r['tx']*at)
                    self.assertTrue(len(level), (run, r['s'], across))
                    self.assertLess(np.abs(level-r[run+'_y']-.12).max(), .06, (run, r['s'], across))
                    seen += 1
            self.assertGreater(seen, 900)

    def test_the_road_is_there_along_its_whole_length_on_the_ground(self):
        """Walks both mapped roads across every square, so losing any one square leaves a hole."""
        bridges = [np.array(w['pts']) for w in json.loads((HERE/'axes.json').read_text()).values()
                   if w['tags'].get('ref') == 'GA 400' and w['tags'].get('bridge')]
        spans = [a+(b-a)*t for w in bridges for a, b in zip(w, w[1:]) for t in np.linspace(0, 1, 40)]
        with (HERE/'carriageways.csv').open() as f:
            rows = [(r['run'], *(float(r[k]) for k in ('x', 'z', 'tread'))) for r in csv.DictReader(f)]
        points = []
        for run in ('sb', 'nb'):
            line = np.array([r[1:] for r in rows if r[0] == run])
            way = np.gradient(line[:, :2], axis=0)
            way /= np.hypot(*way.T)[:, None]
            for (x, z, y), (u, v) in zip(line, way):
                # The bridges and everything south of them come with their own change.
                if z < -7455 and np.hypot(*(np.array(spans)-(x, z)).T).min() > 12:
                    points += [(x-v*across, z+u*across, y) for across in (-3, 0, 3)]
        self.assertGreater(len(points), 2300)

        def holes(cells):
            road = {k: tri[(colour == ROAD).all(1)] for k, (tri, colour, _) in cells.items()}
            none = np.zeros((0, 3, 3))
            out = 0
            for x, z, y in points:
                level = heights(road.get(f'0/{int((x+30600)//800)}/{int((z+32100)//800)}', none), x, z)
                out += not (len(level) and np.abs(level-y-.12).max() < .1)
            return out
        self.assertEqual(holes(self.cells), 0)
        for key in self.cells:
            self.assertGreater(holes({k: v for k, v in self.cells.items() if k != key}), 0, key)

    def test_both_lane_changes_taper_gradually(self):
        """The width of each road through the lane changes near Sidney Marcus, every 5 m."""
        axes = json.loads((HERE/'axes.json').read_text())
        for way, first in (('123355333', -105), ('493157849', 3)):
            # Southbound narrows before its mapped point, northbound widens up to it.
            line = np.array(axes[way]['pts'])
            step = np.hypot(*np.diff(line, axis=0).T)
            at = np.r_[0, np.cumsum(step)]
            edges = []
            for s in np.arange(first % at[-1], at[-1]-1, 5):
                i = np.searchsorted(at, s)-1
                along = (line[i+1]-line[i])/step[i]
                x, z = line[i]+along*(s-at[i])
                on = [bool(len(heights(self.road, x-along[1]*w, z+along[0]*w))) for w in np.arange(-9, 9.01, .1)]
                edges.append(np.flatnonzero(on)[[0, -1]]*.1-9)
            edges = np.array(edges)
            wide = np.ptp(edges, axis=1)
            self.assertGreater(np.ptp(wide), 2.5, way)
            # A straight 25 m taper moves an edge 0.7 m or more in 5 m.
            self.assertLess(np.abs(np.diff(edges, axis=0)).max(), .45, way)
            self.assertGreater(((wide > wide.min()+.15) & (wide < wide.max()-.15)).sum()*5, 55, way)

    def test_lane_paint_stays_above_the_road(self):
        gaps = []
        for t in self.paint:
            x, y, z = t.mean(0)
            road = heights(self.road, x, z)
            if len(road) and np.cross(t[1]-t[0], t[2]-t[0])[1] > 0:
                gaps.append(y-road.max())
        self.assertGreater(len(gaps), 1500)
        self.assertGreater(min(gaps), .02)

    def test_the_walls_leave_the_tracks_and_the_bank_alone(self):
        s = np.array([[r['s'], r['x'], r['z'], r['tx'], r['tz']] for r in self.rows])
        middle = self.wall.mean(1)
        near = np.hypot(middle[:, None, 0]-s[:, 1], middle[:, None, 2]-s[:, 2])
        k = near.argmin(1)
        station = s[k, 0]
        close = near.min(1) < 40
        across = -(self.wall[:, :, 0]-s[k, 1][:, None])*s[k, 4][:, None]+(self.wall[:, :, 2]-s[k, 2][:, None])*s[k, 3][:, None]
        # Outer guards stand past 20 m on both sides; the tracks' bank fills the middle.
        self.assertFalse(((station > 895) & (station < 1185) & close & (np.abs(across).min(1) < 20)).any())
        checked = 0
        for r in self.rows:
            for rail in ('w_off', 'e_off'):
                if rail in r and r['s'] > 780:
                    here = close & (np.abs(station-r['s']) < 6)
                    if here.any():
                        self.assertGreater(np.abs(across[here]-r[rail]).min(), 1.89, r['s'])
                        checked += 1
        self.assertGreater(checked, 300)

    def test_neighbouring_squares_share_every_edge_point(self):
        for key, (_, _, v) in self.cells.items():
            i, j = map(int, key.split('/')[1:])
            for other, axis in ((f'0/{i+1}/{j}', 0), (f'0/{i}/{j+1}', 2)):
                if other not in self.cells:
                    continue
                w = self.cells[other][2]
                edge = lambda m, at: {tuple(q) for q in np.delete(m[m[:, axis] == at], axis, 1).tolist()}
                self.assertEqual(edge(v, 1100*40), edge(w, 300*40), (key, other))

    def test_the_join_square_carries_no_near_road_and_the_rest_stays_lean(self):
        self.assertNotIn('0/41/31', self.cells)
        size = sorted(len(c[0]) for c in self.cells.values())
        self.assertLess(size[-1]+size[-2], 4700)
        self.assertLess(sum(size), 10600)

    def test_the_corrected_ground_can_be_read_up_to_its_last_node(self):
        sys.path.append(str(HERE))
        from section import Corrected
        ground = object.__new__(Corrected)
        ground.leaves, ground.x, ground.z = np.arange(12.).reshape(4, 3), 100, -50
        self.assertEqual(ground(110, -35), 11)
        self.assertEqual(ground(110, -42.5), 6.5)
        self.assertEqual(ground(102.5, -35), 9.5)


if __name__ == '__main__':
    unittest.main()
