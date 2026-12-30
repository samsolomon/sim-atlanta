"""Local geometry tests, with optional checks against the integrator's actual inputs."""
import copy
import gzip
import json
import os
import unittest
from pathlib import Path

import numpy as np
from shapely import distance, points, union_all
from shapely.geometry import Polygon

from ramp_edge_audit import boundary_audit, ground_audit, north_boundary
from ramp_links import HERE, SIDE, SQUARE, Surface, build, load_profiles, paint_masks, unpack, weld


class RampLinksTest(unittest.TestCase):
    def test_lane_profiles_use_existing_drawn_tread_and_approach_survey(self):
        _, profiles = load_profiles()
        lanes = {row['id']: row['points'] for row in
                 json.loads((HERE/'lane-table.json').read_text())['lanes']}
        for way in ('38985087', '637254521'):
            axis, lane, stations, levels = profiles[way]
            self.assertGreater(axis.length, 100)
            self.assertAlmostEqual(lane.length, stations[-1])
            np.testing.assert_allclose(sorted(levels), sorted(p[2] for p in lanes[f'{way}/0']))
        _, _, s, y = profiles['543459736']
        self.assertGreater(s[0], 230)
        self.assertLess(y[3], y[-1]-.5)

    def test_paint_intervals_leave_the_ground_handoffs(self):
        _, profiles = load_profiles()
        masks = {row['way']: row for row in paint_masks(profiles)}
        self.assertEqual(len({m['feature'] for m in masks.values()}), 2)
        self.assertEqual(masks['38985087']['feature'], masks['543459736']['feature'])
        self.assertEqual(masks['637254521']['feature'], masks['38985088']['feature'])
        nb = Polygon(masks['543459736']['ring'])
        sb = Polygon(masks['38985088']['ring'])
        self.assertFalse(nb.intersects(profiles['543459736'][0].interpolate(233)))
        self.assertTrue(nb.covers(profiles['543459736'][0].interpolate(245)))
        self.assertFalse(sb.intersects(profiles['38985088'][0].interpolate(9)))
        self.assertTrue(sb.covers(profiles['38985088'][0].interpolate(3)))
        for way in ('38985087', '637254521'):
            axis = profiles[way][0]
            for u in np.linspace(.05, .95, 19):
                self.assertTrue(Polygon(masks[way]['ring']).covers(axis.interpolate(u, normalized=True)))

    def test_ga400_north_clip_has_three_complete_tread_spans(self):
        with gzip.open(HERE/'mainline.json.gz', 'rt') as file:
            report = north_boundary(json.load(file))
        self.assertEqual(len(report['spans']), 3)
        self.assertLess(report['tread_past_clip_m'], .05)
        self.assertTrue(all(w > 13 for w in report['widths_m'][:2]))
        self.assertGreater(report['widths_m'][2], 4.9)

    def test_weld_is_open_at_ground_and_meets_the_quantized_host(self):
        # Host starts at x 3150, rising across z. The ramp slants into it.
        host = Surface(np.array([
            [[3150, 260, -7660], [3180, 260, -7660], [3180, 260.2, -7640]],
            [[3150, 260, -7660], [3180, 260.2, -7640], [3150, 260.2, -7640]],
        ]))
        rows = np.array([
            [[3120, 257, -7656], [3120, 257.2, -7650]],
            [[3146, 259.8, -7656], [3153, 260, -7650]],
            [[3157, 260, -7656], [3163, 260, -7650]],
        ])
        packet = {'v': [], 'idx': []}
        counts = weld('sample', rows, host, packet)
        added = Surface(unpack(packet))
        joined = added.shape.intersection(host.shape.boundary)
        self.assertGreater(joined.length, 5.8)
        for z in np.linspace(-7655.5, -7650.5, 11):
            self.assertAlmostEqual(added.level((3150, z)), host.level((3150, z)), delta=.035)
        self.assertLess(added.shape.intersection(host.shape).area, .5)
        self.assertGreater(counts['fascia'], 0)
        vertex = np.array(packet['v']).reshape(-1, 9)
        faces = vertex[np.array(packet['idx']).reshape(-1, 3)]
        sides = faces[(faces[:, 0, 6:] == SIDE).all(axis=1)]
        self.assertFalse(np.any((sides[:, :, 0] == 40*(3120-2700)).all(axis=1)))
        south = sides[(sides[:, :, 2] == 40*(-7656+8400)).all(axis=1)]
        self.assertTrue(len(south))
        self.assertTrue((south[:, :, 5] < 0).all())
        self.assertEqual(counts['tread']+counts['fascia'], len(packet['idx'])//3)

    @unittest.skipUnless(os.getenv('RAMP_LINKS_PLAIN') and os.getenv('RAMP_LINKS_WORLD'),
                         'set RAMP_LINKS_PLAIN and RAMP_LINKS_WORLD for the pack and world audit')
    def test_actual_pack_preserves_host_and_joins_both_links(self):
        from section import Ground

        with gzip.open(Path(os.environ['RAMP_LINKS_PLAIN']), 'rt') as file:
            plain = json.load(file)
        ground = Ground(os.environ['RAMP_LINKS_WORLD'])
        original = copy.deepcopy(plain)
        host = Surface(unpack(plain['squares'][SQUARE]))
        for compact in (False, True):
            result = build(plain, ground, compact)
            self.assertEqual(plain, original)
            self.assertEqual({p['way'] for p in result['cleanByWay']},
                             {'543459736', '38985087', '38985088', '637254521'})
            packet = result['squares'][SQUARE]
            self.assertEqual(len(packet['idx'])//3, 29 if compact else 64)
            mesh = Surface(unpack(packet))
            self.assertEqual(len(mesh.shape.geoms), 2)
            for ramp in mesh.shape.geoms:
                contact = ramp.intersection(host.shape.boundary)
                self.assertGreater(contact.length, 35)
                for section in getattr(contact, 'geoms', [contact]):
                    for t in np.linspace(.05, .95, 12):
                        p = section.interpolate(t, normalized=True).coords[0]
                        self.assertAlmostEqual(mesh.level(p), host.level(p), delta=.06)
            lanes = json.loads((HERE/'lane-table.json').read_text())['lanes']
            paved = union_all([host.shape, mesh.shape])
            for lane in lanes:
                if lane['id'] not in ('38985087/0', '637254521/0'):
                    continue
                dense = []
                vertices = np.array(lane['points'])[:, :2]
                for a, b in zip(vertices, vertices[1:]):
                    dense.extend(np.linspace(a, b, 2+int(np.linalg.norm(b-a)*2)))
                self.assertLessEqual(distance(points(dense), paved).max(), .025, lane['id'])
            audit = ground_audit(packet, ground)
            self.assertGreater(audit['samples'], 6000)
            self.assertLessEqual(audit['worst_ground_over_tread_m'], .025 if compact else .16)
        cuts = [row for row in boundary_audit(plain) if 'step_m' in row]
        self.assertEqual(len(cuts), 3)
        for row in cuts:
            self.assertEqual(row['counts'], [2, 2])
            self.assertLess(row['step_m'], .05)
            self.assertLess(row['shoulder_miss_m'], .2)


if __name__ == '__main__':
    unittest.main()
