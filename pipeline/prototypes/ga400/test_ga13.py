"""Focused checks for GA 13. Run python -m unittest discover -s pipeline/prototypes/ga400 -p test_ga13.py."""
import csv
import gzip
import json
import unittest

import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ga13_plain import BRIDGES, HERE, Crossing, build


def triangles(squares):
    parts = []
    for key, data in squares.items():
        _, i, j = map(int, key.split('/'))
        v = np.array(data['v'], float).reshape(-1, 9)
        assert np.all((v[:, [0, 2]] >= 12000) & (v[:, [0, 2]] <= 44000)), key
        v[:, :3] = v[:, :3]/40 + [800*i-30900, 223.8, 800*j-32400]
        parts.append(v[np.array(data['idx']).reshape(-1, 3)])
    return np.concatenate(parts)


def levels(tri, x, z):
    """Heights on nonvertical triangles at a plan point."""
    a, b, c = tri[:, :, :3].transpose(1, 0, 2)
    u, v = b-a, c-a
    det = u[:, 0]*v[:, 2]-u[:, 2]*v[:, 0]
    dx, dz = x-a[:, 0], z-a[:, 2]
    with np.errstate(divide='ignore', invalid='ignore'):
        s = (dx*v[:, 2]-dz*v[:, 0])/det
        t = (dz*u[:, 0]-dx*u[:, 2])/det
        inside = (s >= -1e-6) & (t >= -1e-6) & (s+t <= 1.000001)
    return a[inside, 1]+s[inside]*u[inside, 1]+t[inside]*v[inside, 1]


class Lindbergh(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pack = json.loads(gzip.decompress((HERE/'ga13-plain.json.gz').read_bytes()))
        cls.tri = triangles(cls.pack['squares'])
        cls.top = cls.tri[cls.tri[:, 0, 6] == 23]

    def test_pack_matches_source(self):
        self.assertEqual(self.pack, build())

    def test_both_climbs_and_bridge_levels(self):
        self.assertLessEqual(len(self.tri), 250)
        self.assertTrue((self.top[:, :, 4] > 100).all())
        for run, width in [('nb', 14.), ('sb', 6.9)]:
            line = Crossing(run)
            for s in np.arange(line.lo+1, line.hi-1, 2):
                x, y, z = line.at(s)
                hits = levels(self.top, x, z)
                self.assertTrue(len(hits) and min(abs(hits-y)) < .15, (run, s, hits-y))
            s = (line.start+line.end)/2
            for sign in (-1, 1):
                for delta in (-.25, .25):
                    x, _, z = line.at(s, sign*(width/2+delta)/(line.width*3.55/2+1.675))
                    self.assertEqual(bool(len(levels(self.top, x, z))), delta < 0)
        self.assertTrue(all(Polygon(p).is_valid for p in self.pack['clean']))

    def test_lane_codes_survive_the_square_cut(self):
        vertices = self.top.reshape(-1, 9)
        marks = vertices[:, 7].astype(int)
        self.assertTrue(np.isin(marks & 127, [1, 5, 18, *range(33, 41)]).all())
        for mark in (33, 37, 1):
            self.assertIn(mark, marks)
            self.assertIn(mark+128, marks)
        self.assertTrue(((vertices[:, 8] >= 0) & (vertices[:, 8] <= 255)).all())
        seam = vertices[vertices[:, 0] == 3000]
        # Resetting a panel's dash clock may only change the phase by whole 12 m periods.
        phases = np.column_stack([seam[:, 1:3], seam[:, 7], seam[:, 8] % 24])
        self.assertEqual(len(np.unique(phases, axis=0)), 4)
        self.assertEqual(set((self.top[:, :, 7] >= 128).sum(1)), {1, 2})

    def test_both_runs_reach_the_city_and_sidney_marcus(self):
        mask = unary_union([Polygon(p) for p in self.pack['clean']])
        for run in BRIDGES:
            line = Crossing(run)
            for s in np.arange(.1, line.axis.length, 2):
                x, y, z = line.at(s)
                if z > -6500:
                    continue
                hit = levels(self.top, x, z)
                self.assertTrue(len(hit) and min(abs(hit-y)) < .27, (run, s, hit-y))
                self.assertTrue(mask.covers(Point(x, z)), (run, s))
        self.assertEqual({k: len(p['idx'])//3 for k, p in self.pack['squares'].items()},
                         {'0/40/31': 3, '0/41/31': 71, '0/41/30': 132, '0/42/30': 42})

    def test_south_corner_and_phase(self):
        # A clipped three-lane top straddles two squares. Its centre needs its own
        # code or the yellow line cuts across the inside lane at the corner.
        for pack in (self.pack, build(short=True)):
            parts = pack['squares']
            for key in ('0/40/31', '0/41/31'):
                v = triangles({key: parts[key]}).reshape(-1, 9)
                middle = v[v[:, 7] == 18]
                self.assertTrue(len(middle))
                self.assertTrue(np.allclose(middle[:, :3], [2200, 259.05, -6500]))
                self.assertEqual(set(middle[:, 8] % 24), {1})
            top = triangles(parts)
            for x in np.arange(2161, 2213, .25):
                self.assertTrue(len(levels(top, x, -6500)), x)
        self.assertEqual(len(triangles(build(short=True)['squares'])), 8)

    def test_paint_targets_only_the_connector(self):
        paths = HERE.parents[2]/'web/src/city/tiles/traffic-paths.json'
        masks = {m['feature']: Polygon(m['ring']) for m in self.pack['cleanByWay']}
        self.assertEqual(len(masks), 7)
        checked = 0
        for r in json.loads(paths.read_text())['roads']:
            feature = r['id'].split(':')[0]
            connector = r['kind'] == 'motorway' and r['name'] == 'Buford-Spring Connector'
            self.assertEqual(feature in masks, connector, r['id'])
            if connector:
                self.assertTrue(masks[feature].covers(LineString(r['points'])), r['id'])
                checked += 1
        self.assertEqual(checked, 22)

    def test_no_degenerate_or_reversed_treads(self):
        a, b, c = self.top[:, :, :3].transpose(1, 0, 2)
        self.assertTrue((np.cross(b-a, c-a)[:, 1] > 0).all())

    def test_columns_clear_lindbergh_and_reach_deck(self):
        axes = json.loads((HERE/'axes.json').read_text())
        roads = [LineString(axes[k]['pts']) for k in ('543459724', '182630081')]
        posts = self.tri[self.tri[:, :, 1].min(1) < 248]
        self.assertEqual(len(posts), 9*8)
        for t in posts:
            p = t[:, [0, 2]]
            self.assertGreater(min(r.distance(LineString(p)) for r in roads), 3.55+.5)
            x, z = p.mean(0)
            self.assertLess(abs(levels(self.top, x, z)[0]-t[:, 1].max()-.775), .1)

    def test_for_each_measured_crossing_the_underpass_stays_open(self):
        with (HERE/'register.csv').open() as f:
            rows = [r for r in csv.DictReader(f) if r['upper'] in BRIDGES.values()]
        self.assertEqual(len(rows), 4)
        for r in rows:
            hit = levels(self.tri, float(r['x']), float(r['z']))
            self.assertAlmostEqual(min(hit), float(r['top'])-.8, delta=.1)
            self.assertGreater(min(hit)-float(r['bottom']), 5.5)


class High(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.squares = json.loads(gzip.decompress((HERE/'ga13.json.gz').read_bytes()))
        cls.tri = triangles(cls.squares)
        cls.top = cls.tri[(cls.tri[:, 0, 6:] == (23, 24, 28)).all(1)]
        cls.axes = json.loads((HERE/'axes.json').read_text())

    def test_survey_on_both_carriageways(self):
        self.assertAlmostEqual(self.tri[:, :, 2].max(), -6500, delta=.025)
        checked = 0
        with (HERE/'ga13.csv').open() as f:
            for r in csv.DictReader(f):
                x, z, y = (float(r[k]) for k in ('x', 'z', 'tread'))
                if z > -6500:
                    continue
                # The rounded SB survey endpoint is 2.3 mm beyond the quantized end edge.
                # Probe 1 cm in the direction of travel, less than half a packet step.
                if r['run'] == 'sb' and float(r['s']) == 0:
                    x, z = x-.006, z+.008
                h = levels(self.top, x, z)
                self.assertTrue(len(h) and min(abs(h-y-.12)) < .06, (r, h))
                checked += 1
        self.assertEqual(checked, 345)

    def test_crossings_have_a_soffit_and_clearance(self):
        hits = set()
        underside = self.tri[self.tri[:, 0, 4] < -100]
        with (HERE/'register.csv').open() as f:
            for r in csv.DictReader(f):
                tags = self.axes[r['upper']]['tags']
                if tags.get('ref') != 'GA 13' or not tags.get('bridge'):
                    continue
                hits.add(r['upper'])
                x, z = float(r['x']), float(r['z'])
                top, low = levels(self.top, x, z), levels(underside, x, z)
                self.assertTrue(len(top) and len(low), r)
                self.assertAlmostEqual(min(top)-max(low), .95, delta=.06)
                margin = 3 if self.axes[r['lower']]['tags'].get('highway') == 'cycleway' else 5
                self.assertGreater(min(low)-float(r['bottom']), margin, r)
        self.assertEqual(len(hits), 8)

    def test_supports_clear_track_and_paths_and_meet_lindbergh_decks(self):
        tri = self.tri
        width = np.hypot(np.ptp(tri[:, :, 0], axis=1), np.ptp(tri[:, :, 2], axis=1))
        posts = tri[(tri[:, 0, 6] == 149) & (abs(tri[:, 0, 4]) < 5) &
                    (np.ptp(tri[:, :, 1], axis=1) > 2) & (width < 1.65)]
        self.assertEqual(len(posts), 27*8)
        for key in ('601780185', '166727929', '946485966', '1388534001', '1388539047'):
            axis = LineString(self.axes[key]['pts'])
            clearance = 4 if 'railway' in self.axes[key]['tags'] else 3
            self.assertGreater(min(axis.distance(LineString(q[:, [0, 2]])) for q in posts), clearance, key)
        underside = tri[tri[:, 0, 4] < -100]
        roads = [LineString(self.axes[k]['pts']) for k in ('543459724', '182630081')]
        for run in BRIDGES:
            for x, _, z in Crossing(run).supports():
                near = posts[(abs(posts[:, :, 0]-x).max(1) < .53) & (abs(posts[:, :, 2]-z).max(1) < .53)]
                self.assertEqual(len(near), 8, (x, z))
                soffit, = levels(underside, x, z)
                for q in near:
                    self.assertTrue(0 < max(q[:, 1])-soffit < .25)
                    self.assertGreater(min(r.distance(LineString(q[:, [0, 2]])) for r in roads), 4.05)

    def test_protected_city_ground(self):
        # The two tallest rim samples in the bake are 259 m. The road cutter
        # cannot lower a City vertex and requires another two quantization steps.
        plain = triangles(build()['squares'])
        for top in (self.top, plain[plain[:, 0, 6] == 23]):
            for x in (2180, 2185):
                self.assertGreaterEqual(min(levels(top, x, -6500)), 259.05-1e-6)

    def test_high_size_and_indices(self):
        self.assertLessEqual(len(self.tri), 5200)
        for key, part in self.squares.items():
            self.assertGreaterEqual(min(part['idx']), 0, key)
            self.assertLess(max(part['idx']), len(part['v'])//9, key)
