"""The packed GA 400 roads against the survey levels, the tracks and the square edges."""
import csv
import gzip
import json
import os
import re
import sys
import unittest
from pathlib import Path

import numpy as np
import shapely as sh

HERE = Path(__file__).parent.parent/'prototypes/ga400'
sys.path.append(str(HERE))
import decks  # noqa: E402
import piers  # noqa: E402
# Where each drawn road begins in the south.
START = {'sb': -7180, 'nb': -7180}
ROAD, WALL, UNDER, PANELS = (23, 24, 28), (149, 141, 124), (99, 91, 79), (27, 27, 26)
GRASS = (-1, -1, -1)     # the tops of the walls, which wear the ground's own paint


def load():
    out = {}
    for key, m in json.loads(gzip.decompress((HERE/'mainline.json.gz').read_bytes())).items():
        i, j = map(int, key.split('/')[1:])
        v = np.array(m['v']).reshape(-1, 9)
        p = v[:, :3]/40+(800*i-30600-300, -100+323.8, 800*j-32100-300)
        tri, colour = [p[np.array(m['idx']).reshape(-1, 3)]], [v[np.array(m['idx'])[::3], 6:]]
        for name, mark in (('bank', GRASS), ('bed', decks.BED)):
            top = np.array(m.get(name, []), float).reshape(-1, 3, 3)/40
            tri.append(top+(800*i-30600-300, -100+323.8, 800*j-32100-300))
            colour.append(np.full((len(top), 3), mark))
        out[key] = np.concatenate(tri), np.concatenate(colour), v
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


def street(tri):
    """Faces of the decks over the road: anything over one of them that reaches its underside."""
    middle, top, out = tri.mean(1), tri[:, :, 1].max(1), np.zeros(len(tri), bool)
    for d in decks.load():
        over = sh.contains_xy(d.shape.buffer(.6), middle[:, 0], middle[:, 2])
        out |= over & (top > d.level(middle[:, 0], middle[:, 2])+decks.LIFT-d.depth-.3)
    return out


class Mainline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cells = load()
        tri = np.concatenate([c[0] for c in cls.cells.values()])
        colour = np.concatenate([c[1] for c in cls.cells.values()])
        cls.walls = tri[((colour == WALL) | (colour == PANELS)).all(1)]
        # The street decks have their own tests. From here on only GA 400 itself.
        own = ~street(tri)
        tri, colour = tri[own], colour[own]
        cls.road = tri[(colour == ROAD).all(1)]
        cls.wall = tri[((colour == WALL) | (colour == PANELS)).all(1)]
        cls.under = tri[(colour == UNDER).all(1)]
        paint = ~((colour == ROAD) | (colour == WALL) | (colour == PANELS) | (colour == UNDER) | (colour == GRASS)).all(1)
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

    def test_the_road_is_there_along_its_whole_length(self):
        """Walks both mapped roads across every square, so losing any one square leaves a hole."""
        with (HERE/'carriageways.csv').open() as f:
            rows = [(r['run'], *(float(r[k]) for k in ('x', 'z', 'tread'))) for r in csv.DictReader(f)]
        points = []
        for run in ('sb', 'nb'):
            line = np.array([r[1:] for r in rows if r[0] == run])
            way = np.gradient(line[:, :2], axis=0)
            way /= np.hypot(*way.T)[:, None]
            for (x, z, y), (u, v) in zip(line, way):
                if z < START[run]:
                    points += [(x-v*across, z+u*across, y) for across in (-3, 0, 3)]
        self.assertGreater(len(points), 2300)

        def holes(cells):
            road = {k: tri[(colour == ROAD).all(1)] for k, (tri, colour, _) in cells.items()}
            none = np.zeros((0, 3, 3))
            out = 0
            for x, z, y in points:
                level = heights(road.get(f'0/{int((x+30600)//800)}/{int((z+32100)//800)}', none), x, z)
                out += not (len(level) and np.abs(level-y-.12).min() < .1)       # a street deck may lie above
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

    def test_the_bridges_carry_on_from_the_road_and_keep_their_undersides(self):
        axes = json.loads((HERE/'axes.json').read_text())
        seen = 0
        for v in axes.values():
            if v['tags'].get('ref') != 'GA 400' or v['tags'].get('highway') != 'motorway' or not v['tags'].get('bridge'):
                continue
            for a, b in zip(np.array(v['pts']), np.array(v['pts'])[1:]):
                x, z = ((a+b)/2)[:2]
                road, under = heights(self.road, x, z), heights(self.under, x, z)
                self.assertTrue(len(road), (x, z))
                self.assertTrue(len(under), (x, z))
                self.assertGreater(road.max()-under.min(), .5)
                seen += 1
        self.assertEqual(seen, 17)

    def detached(self, wall):
        """Columns whose top is off the deck or whose foot is off the ground, and how many there are."""
        ground = json.loads((HERE/'piers.json').read_text())['ground']
        found, bad = piers.columns(wall), []
        for (x, z), faces in found.items():
            low, high = faces[:, :, 1].min(), faces[:, :, 1].max()
            area = np.linalg.norm(np.cross(faces[:, 1]-faces[:, 0], faces[:, 2]-faces[:, 0]), axis=1).sum()/2
            self.assertAlmostEqual(area/(high-low), 2*(1.2+1.6), delta=.1, msg=(x, z))
            under = heights(self.under, x, z)
            # The pack keeps 2.5 cm steps, so a top may stop two of them short of the slab.
            if not len(under) or not -.06 < high-under.min() < .5:
                bad.append(('top', x, z))
            at = min(ground, key=lambda g: np.hypot(g[0]-x, g[1]-z))
            self.assertLess(np.hypot(at[0]-x, at[1]-z), .5, 'Run piers.py: no ground level for this column')
            if not low < at[2]:
                bad.append(('foot', x, z))
        return bad, len(found)

    def test_every_column_reaches_a_deck_and_the_ground(self):
        bad, count = self.detached(self.wall)
        self.assertEqual((bad, count), ([], 18))

    def test_a_column_off_the_deck_or_the_ground_is_caught(self):
        for (x, z), faces in piers.columns(self.wall).items():
            foot = min(json.loads((HERE/'piers.json').read_text())['ground'], key=lambda g: np.hypot(g[0]-x, g[1]-z))
            low, high = faces[:, :, 1].min(), faces[:, :, 1].max()
            top, raised = faces.copy(), faces.copy()
            top[:, :, 1][faces[:, :, 1] > high-.05] -= .5
            raised[:, :, 1][faces[:, :, 1] < low+.05] = foot[2]+.1
            if high-foot[2]-.1 > 3:
                self.assertEqual(self.detached(raised)[0], [('foot', *next(iter(piers.columns(raised))))])
            self.assertEqual(self.detached(top)[0], [('top', *next(iter(piers.columns(top))))])

    @unittest.skipUnless(os.environ.get('STRIP_WORLD'), 'needs a baked strip world')
    def test_the_ground_under_the_columns_is_the_bakes(self):
        for x, z, low, high in json.loads((HERE/'piers.json').read_text())['ground']:
            np.testing.assert_allclose(piers.level(os.environ['STRIP_WORLD'], x, z), (low, high), atol=.15, err_msg=str((x, z)))

    @unittest.skipUnless(os.environ.get('STRIP_WORLD'), 'needs a baked strip world')
    def test_each_wall_top_meets_the_drawn_ground_at_its_back(self):
        # It once hung up to 3 m over notches in the 5 m ground between two stations.
        sys.path.append(str(HERE))
        from section import Ground
        ground, seen = Ground(os.environ['STRIP_WORLD']), 0
        for w in json.loads((HERE/'walls.json').read_text())['walls']:
            q = np.array(w['points'])
            if 1850 <= q[0, 0] < 2045:
                continue
            for a, b in zip(q, q[1:]):
                for t in np.arange(0, 1, .2):
                    x, z, y = (a+(b-a)*t)[5:]
                    self.assertLess(y-ground(x, z), .7, (w['run'], a[0], t))
                    seen += 1
        self.assertGreater(seen, 900)

    def test_packing_the_walls_again_gives_the_archives_ground_and_no_marker_colours(self):
        import mainline_pack as pack
        archive = json.loads(gzip.decompress((HERE/'mainline.json.gz').read_bytes()))
        again = pack.split(pack.retaining(json.loads((HERE/'walls.json').read_text())['walls'], decks.load()))
        banks = {k: m['bank'] for k, m in again.items() if 'bank' in m}
        self.assertEqual(sorted(banks), ['0/40/26', '0/40/27', '0/41/27'])
        self.assertEqual(banks, {k: m['bank'] for k, m in archive.items() if 'bank' in m})
        for cells in (again, archive):
            for key, m in cells.items():
                colour = np.array(m['v']).reshape(-1, 9)[:, 6:]
                self.assertTrue(((colour >= 0) & (colour == colour.astype(int))).all(), key)
                self.assertGreater(colour.max(1).min(), 1, key)

    def test_the_walls_colours_are_stored_as_linear_light(self):
        # Screen values written straight in drew the dark panels beige.
        import mainline_pack as pack
        from tile_finish import linear
        self.assertEqual(list(pack.PANELS), linear('5c5c5a'))

    def test_every_view_stays_lean(self):
        size = {k: len(c[0]) for k, c in self.cells.items()}
        # Two near squares on Low, and they always touch. 0/41/31 is the join's.
        pair = max(size[a]+size[b] for a in size for b in size
                   if a < b and max(abs(int(p)-int(q)) for p, q in zip(a.split('/'), b.split('/'))) == 1)
        self.assertLess(size['0/41/31'], 2300)        # the kit adds 48 triangles of guard where the ground under I-85 came down
        self.assertLess(pair, 8650)         # with 2,593 for the streets beside the decks and the open beams
        self.assertLess(sum(size.values()), 20300)

    def test_a_wall_and_its_top_stand_wherever_the_ground_steps_up_to_the_bank(self):
        tri = np.concatenate([c[0] for c in self.cells.values()])
        colour = np.concatenate([c[1] for c in self.cells.values()])
        top = tri[(colour == GRASS).all(1)]
        seen, streets = 0, decks.load()
        for w in json.loads((HERE/'walls.json').read_text())['walls']:
            q = np.array(w['points'])
            if 1850 <= q[0, 0] < 2045:                          # the Financial Center model's own walls
                continue
            for m in (q[1:]+q[:-1])/2:
                # Under a street deck the wall and its top stop at the slab.
                roof = [float(d.level(m[1], m[2]))-.1 for d in streets if d.shape.distance(sh.Point(m[1], m[2])) < 6]
                for t in (.1, .5, .9):
                    x, z, y = m[[1, 2, 4]]+(m[[5, 6, 7]]-m[[1, 2, 4]])*t
                    # Beside a deck the panel runs from the slab back up to the bank.
                    low = min([y, *(float(d.level(x, z))-.1 for d in streets if d.shape.distance(sh.Point(x, z)) < 6)])
                    level = heights(top, x, z)
                    # The panel is two triangles, so its middle bends where the heights change quickly.
                    slack = 1.2 if t == .5 else .5
                    self.assertTrue(((level > low-slack) & (level < y+slack)).any(), (w['run'], m[0], t))
                # Its face runs from under the road to that top.
                n = np.cross(self.walls[:, 1]-self.walls[:, 0], self.walls[:, 2]-self.walls[:, 0])
                flat = np.maximum(np.hypot(n[:, 0], n[:, 2]), 1e-9)
                off = np.abs(((m[[1, 2]]-self.walls[:, 0][:, [0, 2]])*n[:, [0, 2]]).sum(1))/flat
                near = np.hypot(*(self.walls.mean(1)[:, [0, 2]]-m[[1, 2]]).T) < 45
                tall = self.walls[near & (off < .15) & (np.abs(n[:, 1]) < .02*flat)]
                self.assertTrue(len(tall), (w['run'], m[0]))
                self.assertLess(tall[:, :, 1].min(), m[3]-.3)
                self.assertGreater(tall[:, :, 1].max(), min([m[4], *roof])-.3)
                seen += 1
        self.assertGreater(seen, 110)

    def test_walls_end_in_the_ground_or_at_the_financial_center(self):
        walls = json.loads((HERE/'walls.json').read_text())['walls']
        self.assertGreater(len(walls), 7)
        for w in walls:
            q = np.array(w['points'])
            for end in (q, q[::-1]):
                if 1840 < end[0, 0] < 2060:
                    continue
                rise, away = end[:, 4]-end[:, 3], np.abs(end[:, 0]-end[0, 0])
                self.assertLess(rise[0], .15, (w['run'], end[0, 0]))
                # At most 1 in 2.5, over at least 12 m.
                near = away <= 12
                self.assertLess((np.diff(rise[near])/np.diff(away[near])).max(), .45, (w['run'], end[0, 0]))

    def test_the_corrected_ground_can_be_read_up_to_its_last_node(self):
        sys.path.append(str(HERE))
        from section import Corrected
        ground = object.__new__(Corrected)
        ground.leaves, ground.x, ground.z = np.arange(12.).reshape(4, 3), 100, -50
        self.assertEqual(ground(110, -35), 11)
        self.assertEqual(ground(110, -42.5), 6.5)
        self.assertEqual(ground(102.5, -35), 9.5)

    def test_the_strip_stays_shut_until_every_crossing_and_road_end_is_drawn(self):
        gate = json.loads((Path(__file__).parent/'tile_gate.json').read_text())
        self.assertEqual(len(gate['crossings']), 13)
        flags = (Path(__file__).parents[2]/'web/build-flags.ts').read_text()
        left = [c['name'] for c in gate['crossings'] if not c['drawn']]+[e['name'] for e in gate['openEnds']]
        self.assertFalse(re.search(r'__CITY_STRIP__: true', flags) and left, left)
        # GA 400 southbound joins I-85 here. The list follows the packed road: an end leaves it only once road goes on.
        ends = {tuple(e['at']) for e in gate['openEnds']}
        self.assertTrue(len(heights(self.road, 2712.9, -7173.5)))
        self.assertEqual((2712, -7166) in ends, not len(heights(self.road, 2700.4, -7137.8)))
        i85 = next(c for c in gate['crossings'] if c['name'] == 'I-85 under GA 400')
        self.assertFalse(i85['drawn'] and (2712, -7166) in ends)


if __name__ == '__main__':
    unittest.main()
