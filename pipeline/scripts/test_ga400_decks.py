"""The street decks over GA 400: room below, columns out of the way, joined to the road pack. No survey archive."""
import gzip
import json
import sys
import unittest
from pathlib import Path

import numpy as np
import shapely as sh

sys.path.append(str(Path(__file__).parent.parent/'prototypes/ga400'))
import decks  # noqa: E402
from test_ga400_mainline import heights, load  # noqa: E402

TRAIN = 4.25     # a CQ400's roof above its bed: 0.58 m of track and a 3.65 m car
rows = decks.median()
fine = [{k: a[k]+(b[k]-a[k])*t for k in a if k in b} for a, b in zip(rows, rows[1:]) for t in np.arange(0, 1, .1)]


def under(deck, off, level):
    for r in fine:
        if off in r and level in r:
            x, z = r['x']-r['tz']*r[off], r['z']+r['tx']*r[off]
            if deck.shape.contains(sh.Point(x, z)):
                yield float(deck.level(x, z))+decks.LIFT-deck.depth-r[level]


class Decks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.decks = decks.load()
        cells = load()
        cls.tri = np.concatenate([c[0] for c in cells.values()])

    def test_every_deck_clears_both_roads_and_both_trains(self):
        for d in self.decks:
            for off, level, least in (('sb_off', 'sb_y', 5.28), ('nb_off', 'nb_y', 5.28),
                                      ('w_off', 'w_bed', TRAIN+.9), ('e_off', 'e_bed', TRAIN+.9)):
                gap = list(under(d, off, level))
                self.assertTrue(gap, (d.name, off))
                self.assertGreater(min(gap), least, (d.name, off))

    def test_columns_stand_between_road_and_track_and_reach_the_deck(self):
        for d in self.decks[:2]:
            stand = list(decks.columns(d))
            self.assertGreaterEqual(len(stand), 6, d.name)
            for x, z, _, foot in stand:
                r = min(fine, key=lambda r: np.hypot(r['x']-x, r['z']-z))
                across = -(x-r['x'])*r['tz']+(z-r['z'])*r['tx']
                half = decks.ACROSS/2
                for off, room in (('sb_off', 7.2), ('nb_off', 7.2), ('w_off', 1.89), ('e_off', 1.89)):
                    self.assertGreater(abs(across-r[off])-half, room+.2, (d.name, off))
                self.assertLess(foot, min(r['sb_y'], r['nb_y']))

    def test_the_pack_holds_each_deck_at_its_surveyed_level_with_nothing_above_the_tread(self):
        for d in self.decks:
            inner, seen = d.shape.buffer(-1), 0
            x0, z0, x1, z1 = d.shape.bounds
            for x in np.arange(x0, x1, 2.3):
                for z in np.arange(z0, z1, 2.3):
                    if inner.contains(sh.Point(x, z)):
                        level = heights(self.tri, x, z)
                        raised = max([h for area, h, _ in d.raised if area.buffer(.1).contains(sh.Point(x, z))], default=0)
                        self.assertLess(level.max()-float(d.level(x, z))-decks.LIFT, raised+.06, (d.name, x, z))
                        # Well inside a sidewalk or bed the pack holds its top, not the bare tread below.
                        least = max([h for area, h, _ in d.raised if area.buffer(-.1).contains(sh.Point(x, z))], default=0)
                        self.assertGreater(level.max()-float(d.level(x, z))-decks.LIFT, least-.04, (d.name, x, z))
                        seen += 1
            self.assertGreater(seen, 15, d.name)

    def test_lane_lines_lie_on_the_road_with_yellow_on_the_drivers_left(self):
        axes = json.loads((decks.HERE/'axes.json').read_text())
        for d in self.decks[:2]:
            lines = list(decks.stripes(d))
            road = d.shape.difference(sh.union_all([sh.Polygon(r) for r in d.walks]))
            self.assertGreater(len(lines), 25, d.name)
            for shape, _ in lines:
                self.assertTrue(road.contains(shape), d.name)
            for k in d.lines:
                way = np.array(axes[k]['pts'])[:, :2]
                a, b = way[len(way)//2-1], way[len(way)//2]
                t, half = (b-a)/np.hypot(*(b-a)), int(axes[k]['tags']['lanes'])*decks.LANE/2
                for side, colour in ((-1, decks.WHITE), (1, decks.YELLOW)):
                    # Driver's left, with z south, is (tz, -tx).
                    edge = sh.Point((a+b)/2+np.array([t[1], -t[0]])*side*half)
                    found = {c for s, c in lines if s.distance(edge) < .3}
                    self.assertLessEqual(found, {colour}, (d.name, k))

    def test_the_garden_bridge_keeps_its_winding_path_open_between_the_beds(self):
        d = self.decks[2]
        beds = d.raised[0][0]
        way = sh.LineString(np.array(json.loads((decks.HERE/'axes.json').read_text())['40793599']['pts'])[:, :2])
        self.assertLess(beds.intersection(way.buffer(1.2)).area, .5)
        self.assertGreater(beds.area, .35*d.shape.area)

    def test_the_pack_carries_the_whole_garden_and_the_lawn_that_paints_it(self):
        beds, area = self.decks[2].raised[0][0], 0
        for key, m in json.loads(gzip.decompress((decks.HERE/'mainline.json.gz').read_bytes())).items():
            self.assertEqual('bed' in m, 'lawn' in m, key)
            if 'bed' in m:
                self.assertEqual(m['lawn'], list(decks.LAWN), key)
                t = np.array(m['bed'], float).reshape(-1, 3, 3)[:, :, [0, 2]]/40
                a, b = t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]
                area += np.abs(a[:, 0]*b[:, 1]-a[:, 1]*b[:, 0]).sum()/2
        self.assertAlmostEqual(area, beds.area, delta=beds.area*.02)

    def test_guards_meet_at_every_corner(self):
        for d in self.decks:
            tops = [{tuple(p) for p in q.round(3)} for q, col in decks.faces(d) if col == decks.CONCRETE and len(q) == 4
                    and np.ptp(q[:, 1]-d.level(q[:, 0], q[:, 2])) < 1e-6]
            guards = [k for k in range(len(d.ring)) if k not in d.open]
            self.assertEqual(len(tops), len(guards), d.name)
            for (i, a), (j, b) in zip(zip(guards, tops), zip(guards[1:]+guards[:1], tops[1:]+tops[:1])):
                if (i+1) % len(d.ring) == j:
                    self.assertEqual(len(a & b), 2, (d.name, j))

    def test_guards_are_solid_at_their_open_ends(self):
        for d in self.decks:
            count = len(d.ring)
            walls = [q for q, col in decks.faces(d) if col == decks.CONCRETE and len(q) == 4]
            for k in range(count):
                for corner, other in ((k, k-1), ((k+1) % count, k+1)):
                    if k in d.open or other % count not in d.open:
                        continue
                    p = d.ring[corner]
                    away = p-d.ring[(k+1) % count if corner == k else k]
                    ends = [q for q in walls if np.hypot(*(q[:, [0, 2]]-p).T).max() < 1.2]
                    self.assertEqual(len(ends), 1, (d.name, k))
                    n = np.cross(ends[0][1]-ends[0][0], ends[0][2]-ends[0][0])
                    self.assertGreater(n[0]*away[0]+n[2]*away[1], 0, (d.name, k))

    def test_faces_point_outwards(self):
        for d in self.decks:
            volume = 0
            for q, col in decks.faces(d):
                if col == decks.CONCRETE or (q[:, 1]-d.level(q[:, 0], q[:, 2])).min() > decks.LIFT+.01:      # guards, lines, walks, beds
                    continue
                for k in range(2, len(q)):
                    a, b, c = (p-(d.origin[0], 280, d.origin[1]) for p in q[[0, k-1, k]])
                    volume += a@np.cross(b, c)/6
            self.assertAlmostEqual(volume, d.shape.area*d.depth, delta=d.shape.area*.02, msg=d.name)


if __name__ == '__main__':
    unittest.main()
