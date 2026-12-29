"""The packed ramps: at their surveyed levels, joined to both roads, and with nothing standing in their lanes."""
import csv
import json
import sys
import unittest
from pathlib import Path

import numpy as np
from shapely import contains_xy
from shapely.geometry import LineString, Point, Polygon

from test_ga400_i85 import pack
from test_ga400_mainline import heights

HERE = Path(__file__).parent.parent/'prototypes/ga400'
sys.path.append(str(HERE))
import arms  # noqa: E402
import decks  # noqa: E402
import mainline_pack  # noqa: E402
from mainline import JOINED, LIFT, RAMPS, ROADS, mainline, ramps  # noqa: E402

ROAD, CONCRETE, UNDER = (23, 24, 28), (149, 141, 124), (99, 91, 79)
# The ramps that web/scripts/tiles/roads/joins.ts runs alongside their road.
JOINS = {'i85': ('38985087', '637254521'),
         'ga400': ('963910199', '29346974', '9236295', '975651170', '274792331', '274792330')}
FILES = {'ga400': 'mainline.json.gz', 'i85': 'i85.json.gz'}


def walk(pts, step):
    """Along a ramp: metres, plan point, left normal, level."""
    line = LineString([p[:2] for p in pts])
    at = [line.project(Point(p[:2])) for p in pts]
    for s in np.arange(.5, line.length-.5, step):
        p, q = line.interpolate(s), line.interpolate(s+.4)
        way = np.array([q.x-p.x, q.y-p.y])/.4
        yield s, np.array([p.x, p.y]), np.array([-way[1], way[0]]), float(np.interp(s, at, [v[2] for v in pts]))


class Ramps(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.axes = json.loads((HERE/'axes.json').read_text())
        cls.ramps = {road: ramps(road) for road in RAMPS if RAMPS[road]}
        cls.face = {}
        for road, name in FILES.items():
            _, tri, colour = pack(name)
            cls.face[road] = {c: tri[(colour == c).all(1)] for c in (ROAD, CONCRETE, UNDER)}

    def test_no_road_that_touches_ga_400_or_i_85_ends_above_or_below_it(self):
        """Every mapped ramp that meets either road in the strip is drawn, and meets it level."""
        ours = {k for keys in RAMPS.values() for k in keys} | {more for more, _ in JOINED.values()}
        seen = []
        for road, name in FILES.items():
            ways, order = mainline(road)
            lines = [LineString(ways[k]['pts']) for keys in order.values() for k in keys]
            for key, v in self.axes.items():
                if v['tags'].get('highway') != 'motorway_link':
                    continue
                for x, z in (v['pts'][0][:2], v['pts'][-1][:2]):
                    if not (-1000 < x < 3499 and -11300 < z < -6501) or min(q.distance(Point(x, z)) for q in lines) > .05:
                        continue
                    self.assertIn(key, ours, 'a painted ramp meets the raised road')
                    pts = self.ramps[road][key][0]
                    end = min((pts[0], pts[-1]), key=lambda p: np.hypot(p[0]-x, p[1]-z))
                    self.assertLess(np.hypot(end[0]-x, end[1]-z), .1, key)
                    # A point on a seam between two pieces may fall in the hairline between them.
                    here = next((h for q in (0, .05, -.05) if len(h := heights(self.face[road][ROAD], x+q, z+q))), [])
                    self.assertTrue(len(here), key)
                    self.assertLess(np.abs(here-end[2]-LIFT).max(), .06, key)
                    seen.append(key)
        self.assertEqual(len(seen), 8, seen)

    def test_where_two_ramps_meet_they_are_level(self):
        ends = {}
        for some in self.ramps.values():
            for key, (pts, *_) in some.items():
                for p in (pts[0], pts[-1]):
                    ends.setdefault(tuple(np.round(p[:2], 1)), []).append((p[2], key))
        shared = [v for v in ends.values() if len(v) > 1]
        self.assertGreater(len(shared), 12)
        for v in shared:
            self.assertLess(max(v)[0]-min(v)[0], .06, v)

    def test_the_lenox_road_ramps_meet_the_streets_of_the_deck(self):
        # arms.py draws the turn lanes. 187141950 changes over at the edge of its area, the others at a mapped end.
        street, seen = arms.load()[0], set()
        for key, (pts, *_) in self.ramps['ga400'].items():
            for p in (pts[0], pts[-1]):
                if key in arms.RAMPS | arms.CHANGES and street.road.distance(Point(p[:2])) < .5:
                    self.assertLess(abs(float(street.level([p[:2]])[0])-p[2]), .12, key)
                    seen.add(key)
        self.assertEqual(seen, {'678209709', '885011445', '963910198', '187141950'})

    def test_every_ramp_is_drawn_at_its_level_with_a_clear_lane(self):
        seen = 0
        for road, some in self.ramps.items():
            face = self.face[road]
            for key, (pts, *_) in some.items():
                for s, p, side, level in walk(pts, 3):
                    if p[0] > 3498:
                        continue
                    # A ramp that joins.ts reshapes is rounded where the map turns at a point: a car's width there.
                    wide = .9 if key in JOINS[road] else 1.4
                    for across in (-wide, 0, wide):
                        x, z = p+side*across
                        # The pack keeps points on a 2.5 cm grid, which can leave a hairline where two pieces meet.
                        y = next((h for q in (0, .025, -.025) if len(h := heights(face[ROAD], *(p+side*(across+q))))), np.array([]))-level-LIFT
                        # 17 cm: where 46868871 and 369529883 part, each keeps its own survey level.
                        # At Lenox Road the last 25 m tilt to the banked streets.
                        banked = p[1] < -10760 and min(s, LineString([q[:2] for q in pts]).length-s) < mainline_pack.BANKED
                        self.assertTrue((np.abs(y) < (.35 if banked else .17)).any(), (key, round(s), across))
                        over = heights(face[CONCRETE], x, z)-level-LIFT
                        self.assertFalse(((over > .1) & (over < 4.5)).any(), (key, round(s), across))
                        seen += 1
        self.assertGreater(seen, 4500)

    def test_no_guard_stands_in_the_lanes_of_a_main_road(self):
        guards, streets = np.concatenate([self.face[road][CONCRETE] for road in self.face]), decks.load()
        seen = 0
        for road in ('i85', 'ga400'):
            ways, order = mainline(road)
            with (HERE/ROADS[road][1]).open() as f:
                rows = list(csv.DictReader(f))
            for run, keys in order.items():
                level = np.array([[float(r[k]) for k in ('x', 'z', 'tread')] for r in rows if r['run'] == run])
                for key in keys:
                    line = LineString([p[:2] for p in ways[key]['pts']])
                    half = int(ways[key]['tags']['lanes'])*3.55/2-1.6
                    for s in np.arange(1, line.length-1, 3):
                        a, b = (np.array(line.interpolate(s+o).coords[0]) for o in (-1, 1))
                        side = np.array([-(b-a)[1], (b-a)[0]])/np.hypot(*(b-a))
                        tread = level[np.hypot(*(level[:, :2]-(a+b)/2).T).argmin(), 2]+LIFT
                        for across in np.arange(-half, half+.01, .7):
                            x, z = (a+b)/2+side*across
                            over = heights(guards, x, z)-tread
                            if any(d.shape.distance(Point(x, z)) < 1 for d in streets):
                                continue                    # a street deck's own guard
                            self.assertFalse(((over > .2) & (over < 2.5)).any(), (road, key, x, z))
                            seen += 1
        self.assertGreater(seen, 5000)

    def test_the_pavement_eases_past_every_join(self):
        """Neither edge of the pavement steps in or out, and no wedge is left open, where a ramp leaves or meets a road."""
        faces = np.concatenate([self.face[road][ROAD] for road in self.face])
        for road, keys in JOINS.items():
            ways, order = mainline(road)
            lines = [np.array([p[:2] for p in ways[k]['pts']]) for run in order.values() for k in run if k not in keys]
            for key in keys:
                pts = np.array(self.ramps[road][key][0] if key in self.ramps[road] else ways[key]['pts'])
                # The ramp ends at a point of the road, or where the road passes from one way to the next.
                ends = [(min(float(np.hypot(*(q-p[:2]).T).min()) for q in lines), i) for i, p in ((0, pts[0]), (-1, pts[-1]))]
                gap, end = min(ends)
                self.assertLess(gap, .1, key)
                line = LineString((pts if end == 0 else pts[::-1])[:, :2])
                level = pts[end, 2]+LIFT
                before, parted = None, 0
                for s in np.arange(-14, 70, 2.):
                    a, b = (np.array(line.interpolate(max(v, 0)).coords[0]) for v in (max(s, 0), max(s, 0)+4))
                    way = (b-a)/np.hypot(*(b-a))
                    if s < 0:
                        a = a+way*s
                    side = np.array([-way[1], way[0]])
                    there = [bool((np.abs(heights(faces, *(a+side*v))-level) < 4).any()) for v in np.arange(-26, 26.1, .2)]
                    run = np.arange(-26, 26.1, .2)[there]
                    # The stretch of pavement the ramp lies on.
                    parts = np.split(run, np.flatnonzero(np.diff(run) > .5)+1)
                    mine = min(parts, key=lambda q: abs(q-0).min())
                    edges = mine[0], mine[-1]
                    if before is not None:
                        moved = sorted((abs(edges[k]-before[k]), abs(edges[k])) for k in (0, 1))
                        # Once, the road beside the ramp drops out of the stretch, and that edge becomes the ramp's own.
                        if moved[1][0] > 8 and moved[1][1] < 3:
                            parted += 1
                            moved.pop()
                        self.assertLess(moved[-1][0], 1, (key, s, before, edges))
                    before = edges
                self.assertLessEqual(parted, 1, key)

    def test_the_levels_follow_the_survey(self):
        """Except beside its road, where a ramp takes the road's level."""
        rows = {}
        for name in ('ramps.csv', 'i85-ramps.csv'):
            with (HERE/name).open() as f:
                for r in csv.DictReader(f):
                    rows.setdefault(r['way'], []).append([float(r[k]) for k in ('x', 'z', 'tread')])
        far = []
        for road, some in self.ramps.items():
            ways, order = mainline(road)
            lines = [LineString(ways[k]['pts']) for keys in order.values() for k in keys]
            for key, (pts, *_) in some.items():
                line = LineString([p[:2] for p in pts])
                at = [line.project(Point(p[:2])) for p in pts]
                for x, z, y in rows[key]:
                    p = Point(x, z)
                    if line.distance(p) < .1 and min(q.distance(p) for q in lines) > 18 and min(line.project(p), line.length-line.project(p)) > 25:
                        far.append(abs(np.interp(line.project(p), at, [q[2] for q in pts])-y))
        self.assertGreater(len(far), 450)
        self.assertLess(max(far), .08)

    def test_a_climb_to_a_bridge_ends_in_a_wall(self):
        """The road stands up to 7 m over the ground there, so its sides and end must not hang in the air."""
        tall = 0
        for road, some in self.ramps.items():
            bridges = {tuple(np.round(p[:2], 1)) for pts, bridge, _ in some.values() if bridge for p in (pts[0], pts[-1])}
            q = self.face[road][CONCRETE]
            n = np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0])
            wall = q[(np.abs(n[:, 1]) < .02*np.linalg.norm(n, axis=1))]
            for pts, bridge, _ in some.values():
                for p in (pts[0], pts[-1]):
                    if bridge or tuple(np.round(p[:2], 1)) not in bridges:
                        continue
                    near = wall[np.hypot(*(wall.mean(1)[:, [0, 2]]-p[:2]).T) < 6]
                    drop = p[2]-near[:, :, 1].min() if len(near) else 0
                    tall += drop > 1.5
        self.assertGreaterEqual(tall, 5)

    def width(self, p, at):
        """How wide the packed road is across a ramp, `at` metres from the end p starts from, and how high its kerbs stand."""
        line = LineString(p[:, :2])
        a, b = (np.array(line.interpolate(at+v).coords[0]) for v in (0, .5))
        d = (b-a)/np.hypot(*(b-a))
        n = np.array([-d[1], d[0]])
        y = np.interp(at, np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))], p[:, 2])
        steps = np.arange(-12, 12.01, .1)
        spots = a+n*steps[:, None]
        on = np.zeros(len(steps), bool)
        flat = self.every[:, :, [0, 2]]
        for t in self.every[(flat.min(1) < a+13).all(1) & (flat.max(1) > a-13).all(1) & (np.abs(self.every[:, :, 1]-y).min(1) < 1.5)]:
            on |= contains_xy(Polygon(t[:, [0, 2]]).buffer(.02), *spots.T)
        k = len(steps)//2
        left = next((i for i in range(k, -1, -1) if not on[i]), 0)
        right = next((i for i in range(k, len(steps)) if not on[i]), len(steps))
        return (right-left-1)*.1

    def test_ramps_meet_paint_and_narrower_ramps_without_a_step(self):
        tri, colour = (np.concatenate([pack(f)[k] for f in ('mainline.json.gz', 'i85.json.gz')]) for k in (1, 2))
        self.every = tri[(colour == mainline_pack.ROAD).all(1)]
        links = {**ramps('ga400'), **ramps('i85')}
        for key, end in mainline_pack.loose_ends():
            p = np.array([q[:3] for q in links[key][0]])
            self.assertAlmostEqual(self.width(p if end == 0 else p[::-1], .6), mainline_pack.PAINTED, delta=.35, msg=key)
        # wide ramp, its end at the joint, the ramp it leads into and that one's end there
        for wide, a, slim, b in (('963910198', -1, '963910199', 0), ('885011444', 0, '29346974', -1), ('187141950', -1, '884708288', 0),
                                 ('1016564628', 0, '9236295', -1), ('975651169', -1, '975651170', 0)):
            one, two = (np.array([q[:3] for q in links[k][0]])[::1 if e == 0 else -1] for k, e in ((wide, a), (slim, b)))
            self.assertLess(abs(self.width(one, .6)-self.width(two, .6)), .5, wide)

    def test_ramps_meet_the_banked_streets_at_lenox_without_a_ledge(self):
        tri, colour = pack('mainline.json.gz')[1:]
        road = tri[(colour == mainline_pack.ROAD).all(1)]
        # The off-ramp's end across its width: one edge once stood 33 cm below the street.
        worst = 0
        for off in (-5, -2.5, 0, 2.5, 5):
            a, b = heights(road, 1967.7+off, -10962.4), heights(road, 1967.7+off, -10960.1)
            self.assertTrue(len(a) and len(b), off)
            worst = max(worst, abs(a.max()-b.max()))
        self.assertLess(worst, .16)

    def test_no_dent_where_a_ramp_joins_ga_400(self):
        tri, colour = pack('mainline.json.gz')[1:]
        every = tri[(colour == mainline_pack.ROAD).all(1)]
        # Once a tear in the shoulder: 14 m without it, and a hole beside the join.
        for x, z in ((2922.9, -8083.6), (2925.7, -8079.3), (2926.3, -8082.7)):
            near = every[(every[:, :, [0, 2]].min(1) < (x+1, z+1)).all(1) & (every[:, :, [0, 2]].max(1) > (x-1, z-1)).all(1)]
            self.assertTrue(any(contains_xy(Polygon(t[:, [0, 2]]).buffer(.01), x, z) for t in near), (x, z))


if __name__ == '__main__':
    unittest.main()
