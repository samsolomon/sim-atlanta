"""No network and no survey archive. The shipped table runs on made-up ground."""
import json
import re
import unittest
from pathlib import Path

import numpy as np
import shapely as sh
from PIL import Image

import tile_ground
from tile_ground import correct, far_cover, far_ids, far_mesh, seats, slopes
from tile_reserves import reserve

LEFT, TOP = 0, 0


def table(mode, points, reach=8, clear=0):
    return {'runs': [dict(id='run', mode=mode, reach=reach, clear=clear, points=points)]}


def sample(grid, x, z):
    """The drawn surface: two triangles a cell, split from northwest to southeast."""
    i, j = int(x//5), int(z//5)
    u, v = x/5-i, z/5-j
    return (grid[j, i]*(1-max(u, v))+grid[j+1, i+1]*min(u, v)
            + grid[j, i+1]*max(u-v, 0)+grid[j+1, i]*max(v-u, 0))


class GroundTest(unittest.TestCase):
    def test_road_stays_clear_of_a_steep_bank_and_the_bank_survives(self):
        # A skewed road in a cutting. The bank climbs 1 m per metre from the road edge.
        axis = np.array([[60, -20, 270], [110, 220, 272]], float)
        along = np.array([50, 240])/np.hypot(50, 240)
        x, z = np.meshgrid(np.arange(0, 201, 5), np.arange(0, 201, 5))
        off = np.abs((x-60)*along[1]-(z+20)*along[0])
        world = 2700+10*np.maximum(off-7, 0)
        fixed = correct(world, LEFT, TOP, table('set', axis.tolist(), 7.125, 7.125))
        for s in np.arange(30, 215, .7):
            for d in np.linspace(-7.1, 7.1, 37):
                px, pz = 60+along[0]*s+along[1]*d, -20+along[1]*s-along[0]*d
                tread = 2700+20*s/np.hypot(50, 240)
                self.assertLess(sample(np.rint(fixed), px, pz), tread)
        np.testing.assert_array_equal(fixed[off > 14.6], world[off > 14.6])
        # Nodes just outside the road keep part of their height instead of dropping to the tread.
        self.assertGreater((fixed-2720)[(off > 10) & (off < 14)].max(), 20)

    def test_the_lowest_claim_wins(self):
        world = np.full((41, 41), 2700.)
        runs = table('set', [[100, 0, 275], [100, 200, 275]])['runs']+table('set', [[106, 0, 272], [106, 200, 272]])['runs']
        self.assertEqual(correct(world, LEFT, TOP, {'runs': runs})[20, 20], 2718)

    def test_a_cap_only_cuts(self):
        world = np.full((41, 41), 2700.)
        world[:, 20] = 2760
        fixed = correct(world, LEFT, TOP, table('cap', [[100, 0, 275], [100, 200, 275]]))
        self.assertTrue((fixed[:, 20] == 2748).all())
        self.assertTrue((fixed[:, 19] == 2700).all())

    def test_ends_are_square(self):
        world = np.full((41, 41), 2700.)
        fixed = correct(world, LEFT, TOP, table('set', [[100, 50, 273], [100, 150, 273]]))
        changed = np.where((fixed != world).any(1))[0]*5
        self.assertEqual((changed.min(), changed.max()), (50, 150))

    def test_filling_a_gap_is_refused(self):
        with self.assertRaisesRegex(ValueError, 'Ground raised'):
            correct(np.full((41, 41), 2600.), LEFT, TOP, table('set', [[100, 50, 273], [100, 150, 273]]))

    def test_the_shipped_table_leaves_the_approved_views_alone(self):
        shipped = json.loads(tile_ground.TABLE.read_text())
        self.assertEqual({r['mode'] for r in shipped['runs']}, {'set', 'cap', 'fill'})
        self.assertEqual([r['id'] for r in shipped['runs'] if r['mode'] == 'fill'], ['Lenox southwest cover'])
        left, top = -1000, -11300
        world = np.full((961, 901), 3300.)      # above every level, so every claim shows
        fixed = correct(world, left, top, shipped)
        j, i = np.where(fixed != world)
        # Join (-6500), Lindbergh (-7735) and Armour Yard lie south of the first run.
        # Of the squares from there on only those under GA 13, I-85, GA 400 and the ramps may change, and only inside the boxes the table names.
        x, z = left+5*i, top+5*j
        opened = shipped['opened']
        self.assertEqual([(o['squares'], o['bounds']) for o in opened], [
            (['0/42/30'], [3100, 3250, -7725, -7595]), (['0/41/30', '0/41/31', '0/42/30'], [2555, 3410, -8100, -6845])])
        self.assertTrue(all(o['reason'] for o in opened))
        low = z >= -8100
        self.assertTrue(low.any())
        inside = [(x >= west) & (x <= east) & (z >= north) & (z <= south) for west, east, north, south in (o['bounds'] for o in opened)]
        self.assertTrue(np.any(inside, 0)[low].all())
        pinned = re.findall(r"\['(0/\d+/\d+)','[0-9a-f]{64}'", (Path(__file__).parents[2]/'web/src/city/tiles/north-track.ts').read_text())
        self.assertEqual(len(pinned), 2)
        self.assertFalse(set(pinned) & {q for o in opened for q in o['squares']})         # City pins these squares' ground
        self.assertGreater(left+5*i.min(), 1880)     # Lenox Road's west end
        # The audit agrees with the bake about which nodes a run seats and which it leaves alone.
        x, z = np.meshgrid(left+5*np.arange(901), top+5*np.arange(961))
        highest, seated, still = seats(x, z, shipped)
        self.assertTrue((fixed <= highest+1e-6).all())
        np.testing.assert_array_equal(fixed[still], world[still])
        self.assertGreater(seated.sum(), 3000)
        # This plateau stands far above any real bank, so clearing cuts deeper than the audit's 1 m.
        self.assertGreater((fixed-highest)[seated].min(), -15)
        # The walled bank is a track mesh: no run may seat its middle at bed level.
        bank = fixed[(-9600-top)//5, (2935-left)//5-6:(2935-left)//5+3]
        self.assertFalse(((bank > 2738) & (bank < 2765)).any())

    def test_the_bake_applies_the_shipped_table(self):
        # Flat ground at bed height beside a kept junction, at the halo origin the bake uses.
        left, top = 2500, -8700
        grid = np.full((61, 61), 2900, '<i2')
        box = sh.box(2600, -8690, 2620, -8670)
        junction = {part: box for part in ('northAllowance', 'split', 'redBridge')}
        before = grid.copy()
        reserve({'Canterbury Junction': junction}, left, top, grid, Image.new('RGB', (301, 301)))
        expected = np.rint(correct(before.astype('f4'), left, top))
        self.assertTrue((expected != before).any())
        np.testing.assert_array_equal(grid, expected)

    def test_the_far_ground_clears_both_branches(self):
        # Hills on every side: 4 m above the highest bed nearby, falling away with the line.
        shipped = json.loads(tile_ground.TABLE.read_text())
        left, top = -1000, -11300
        x, z = np.meshgrid(left+5*np.arange(901), top+5*np.arange(961))
        bed = np.concatenate([np.array(r['points']) for r in shipped['rails']])
        order = np.argsort(bed[:, 1])
        hills = np.interp(z, bed[order, 1], np.maximum.accumulate(bed[order, 2][::-1])[::-1])*10+40
        ground = np.rint(correct(hills, left, top, shipped)).astype('<i2')
        crossed = shared_covers = 0
        for i in range(37, 43):
            for j in range(26, 32):
                u, v = -30600+800*i, -32100+800*j
                leaf = ground[(v-top)//5:(v-top)//5+161, (u-left)//5:(min(u+800, 3500)-left)//5+1]
                own = far_mesh(leaf, u, v, shipped)
                if own is None:
                    continue
                crossed += 1
                cols = leaf.shape[1]
                ids, faces, heights = own
                self.assertLessEqual(far_cover(ids, faces, heights, cols, u, v, shipped), .01)
                base = np.array(far_ids(cols))
                plain = tile_ground.Delaunay(np.c_[base % cols, base//cols]).simplices
                shared_covers += far_cover(base, plain, leaf.ravel()[base], cols, u, v, shipped) > 0
                # The rim joins the next leaf at any detail, so its nodes and heights stay.
                self.assertTrue(set(base) <= set(ids.tolist()))
                rim = np.isin(ids % cols, (0, cols-1)) | np.isin(ids//cols, (0, 160))
                np.testing.assert_array_equal(heights[rim], leaf.ravel()[ids[rim]])
        self.assertGreaterEqual(crossed, 7)
        self.assertGreaterEqual(shared_covers, 7)

    def test_the_correction_and_the_audit_reach_the_strip_edge(self):
        shipped = json.loads(tile_ground.TABLE.read_text())
        x, z = np.meshgrid(1900+5*np.arange(61), -11300+5*np.arange(20))
        fixed = correct(np.full(x.shape, 3300.), 1900, -11300, shipped)
        highest, seated, _ = seats(x, z, shipped)
        # West road, median and east road, square to the line: every edge node under them sits at its level.
        for lo, hi, level in ((2003, 2017, 280.53), (2018, 2033, 280.49), (2035, 2048, 280.49)):
            under = (x[0] >= lo) & (x[0] <= hi)
            self.assertTrue(seated[0, under].all(), (lo, hi))
            self.assertTrue((highest[0, under] <= level*10-1.9).all(), (lo, hi))
            self.assertTrue((fixed[0, under] <= highest[0, under]+1e-6).all(), (lo, hi))
        self.assertTrue(seated[0, x[0] == 2025].all())
        # Gold leaves through the east edge at a skew. Every node its ballast touches there is seated.
        z = -11300+5*np.arange(961)
        _, seated, _ = seats(np.full(z.shape, 3500), z, shipped)
        for rail in shipped['rails']:
            if rail['points'][-1][0] == 3500:
                self.assertTrue(seated[np.abs(z-rail['points'][-1][1]) < 5].all(), rail['id'])

    def test_far_samples_include_both_ends_of_every_track(self):
        for rail in json.loads(tile_ground.TABLE.read_text())['rails']:
            points = tile_ground.far_points(rail)[0]
            for end in (rail['points'][0], rail['points'][-1]):
                self.assertLess(np.hypot(*(points-end[:2]).T).min(), 1e-6, rail['id'])

    def test_the_far_ground_is_checked_to_the_end_of_every_lenox_cap(self):
        # The caps run 3 m into each bore. Ground between the coarse mesh's nodes can cross them too.
        shipped = json.loads(tile_ground.TABLE.read_text())
        checked = np.concatenate([tile_ground.far_points(r)[0] for r in shipped['rails'] if r['id'].startswith('Gold')])
        mouths = [r for r in shipped['runs'] if r['mode'] == 'cap' and r['id'].startswith('Gold') and r['points'][0][1] < -10000]
        self.assertEqual(len(mouths), 4)
        for run in mouths:
            deep = run['points'][-1 if run['points'][0][0] < 3143 else 0]
            self.assertLess(np.hypot(*(checked-deep[:2]).T).min(), 1e-6, run['id'])

    def test_the_far_ground_keeps_the_hill_over_the_lenox_mouth(self):
        shipped = json.loads(tile_ground.TABLE.read_text())
        shipped['runs'] = [r for r in shipped['runs'] if r['id'].startswith(('Gold', 'Lenox'))]
        u, v = -30600+800*41, -32100+800*27
        x, z = np.meshgrid(u+5*np.arange(161), v+5*np.arange(161))
        leaf = np.rint(correct(np.full(x.shape, 2790.), u, v, shipped)).astype('<i2')
        ids, faces, heights = far_mesh(leaf, u, v, shipped)
        self.assertLessEqual(far_cover(ids, faces, heights, 161, u, v, shipped), .01)
        # Behind the headwall, over both tunnels: within 1 m of the near ground.
        for at in ((2930, -10065), (2925, -10065), (2935, -10065)):
            i, j = (at[0]-u)//5, (at[1]-v)//5
            node = np.where(ids == j*161+i)[0]
            self.assertEqual(len(node), 1, at)
            self.assertGreater(leaf[j, i], 2820, at)
            self.assertLess(abs(int(heights[node[0]])-int(leaf[j, i])), 10, at)

    def test_the_lindbergh_edge_keeps_its_shading(self):
        rng = np.random.default_rng(4)
        before = np.rint(rng.normal(2700, 20, (41, 30)))
        after = before.copy()
        after[19, 5:9] -= 25                      # z -8105, the last corrected row
        new, old, plain = slopes(before, after, -8200, 0), *(np.array(np.gradient(g*.1, 5)) for g in (before, after))
        np.testing.assert_array_equal(new[:, 20:], old[:, 20:])
        np.testing.assert_array_equal(new[:, :20], plain[:, :20])
        self.assertTrue((plain[:, 20] != old[:, 20]).any())
        after[20, 5] -= 1
        with self.assertRaises(ValueError):
            slopes(before, after, -8200, 0)

    def test_only_the_opened_boxes_may_change_south_of_it(self):
        before = np.full((40, 40), 2600.)
        for left, top, allowed in ((3100, -7750, True), (3025, -7750, True), (3135, -7750, True), (2800, -7400, True), (2470, -7000, False), (3140, -7750, True), (3340, -7750, False), (3100, -6900, False)):
            after = before.copy()
            after[20, 15] -= 50
            if allowed:
                new = slopes(before, after, top, left)
                np.testing.assert_array_equal(new, np.array(np.gradient(after*.1, 5)))
            else:
                with self.assertRaises(ValueError):
                    slopes(before, after, top, left)

    def test_a_rebake_drops_an_old_far_mesh(self):
        import tempfile
        from tile_strip import far_files
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder)
            (out/'800.coarse').write_bytes(b'shared')
            far_files(out, '0-41-27', [np.arange(3, dtype='<u2')]*3)
            self.assertEqual(len(list(out.iterdir())), 4)
            far_files(out, '0-41-27', None)
            self.assertEqual([p.name for p in out.iterdir()], ['800.coarse'])

    def test_the_financial_center_court_is_level_at_296_and_moves_nothing_else(self):
        """The lobby glass of web/scripts/tiles/roads/afc-facade.ts starts at 296.3 m, 0.6 m in to 3 m out from the wall."""
        full = json.loads(tile_ground.TABLE.read_text())
        bare = dict(full, runs=[r for r in full['runs'] if r['id'] != 'Financial Center court'])
        self.assertEqual(len(full['runs'])-len(bare['runs']), 1)
        afc = json.loads((Path(__file__).parents[1]/'prototypes/ga400/afc.json').read_text())
        west, east = (np.array(afc['towers'][2]['ring'][k]) for k in (2, 1))
        long = np.hypot(*(east-west))
        along = (east-west)/long
        out = np.array([along[1], -along[0]])
        left, top = 2100, -10450
        x, z = np.meshgrid(np.arange(81), np.arange(61))
        for ground in (2990+x*0, 2940+(x+2*z) % 90):               # flat, and rough from 294 to 303 m
            before = np.rint(correct(ground.astype(float), left, top, bare))
            after = np.rint(correct(ground.astype(float), left, top, full))
            for u in np.linspace(long/6-.9, long-9, 60):
                for d in np.linspace(-.6, 3, 13):
                    at = west+along*u+out*d-(left, top)
                    self.assertAlmostEqual(sample(after, *at)/10, 296, delta=.05)
            j, i = np.nonzero(after != before)
            self.assertTrue(len(j))
            spots = np.c_[left+5*i, top+5*j]-west
            self.assertTrue((np.abs(spots@along-long/2) < long/2+12).all() and (np.abs(spots@out) < 12).all())
        # It stays clear of every road and track, so their levels cannot move.
        run = next(r for r in full['runs'] if r['id'] == 'Financial Center court')
        court = sh.LineString([p[:2] for p in run['points']]).buffer(run['reach']+tile_ground.DIAGONAL)
        for r in bare['runs']:
            self.assertGreater(court.distance(sh.LineString([p[:2] for p in r['points']])), 0, r['id'])

    def test_the_lenox_portal_caps_keep_the_ground_out_of_the_four_mouths(self):
        full = json.loads(tile_ground.TABLE.read_text())
        ends = {'Gold west -10054': -10054, 'Gold west -10336': -10336, 'Gold east -10048': -10048, 'Gold east -10324': -10324}
        caps = [r for r in full['runs'] if r['id'] in ends]
        self.assertEqual({r['id'] for r in caps}, {*ends})
        for r in caps:
            self.assertEqual((r['mode'], r['points'][0][1], r['points'][-1][1]), ('cap', ends[r['id']], ends[r['id']]-(2.8 if r['id'] == 'Gold west -10054' else 3)))
        bare = dict(full, runs=[r for r in full['runs'] if r not in caps])
        left, top = 2850, -10400
        x, z = np.meshgrid(np.arange(120), np.arange(85))
        mouths = np.concatenate([np.array(r['points'])[:, :2] for r in caps])
        for ground, moves in ((2900+x*0, True), (2900+(3*x+z) % 90, True), (2700+x*0, False)):   # above the beds, rough, below
            before = np.rint(correct(ground.astype(float), left, top, bare)) if moves else ground
            after = np.rint(correct(ground.astype(float), left, top, full if moves else dict(full, runs=caps)))
            # A bank node beside a mouth may stand higher than it did, never higher than the ground was.
            self.assertLessEqual((after-np.maximum(before, ground)).max(), 0)
            for r in caps:
                tree = sh.LineString([p[:2] for p in r['points']])
                level = max(p[2] for p in r['points'])*10
                under = [after[b, a] for b, a in np.ndindex(x.shape) if tree.distance(sh.Point(left+5*a, top+5*b)) < 2.5]
                self.assertTrue(all(v <= level for v in under), r['id'])
            j, i = np.nonzero(after != before)
            self.assertEqual(bool(len(j)), moves)
            for a, b in zip(left+5*i, top+5*j):
                self.assertLess(np.hypot(*(mouths-(a, b)).T).min(), 20)

    def test_the_hill_behind_the_southwest_lenox_mouth_comes_back_but_never_over_a_track(self):
        full = json.loads(tile_ground.TABLE.read_text())
        cover, = (r for r in full['runs'] if r['mode'] == 'fill')
        bare = dict(full, runs=[r for r in full['runs'] if r is not cover])
        left, top = 2850, -10120
        x, z = np.meshgrid(left+5*np.arange(40), top+5*np.arange(30))
        dug, hill = np.full(x.shape, 2774.), np.full(x.shape, 2860.)     # the westPortal grade, and a hill above the cover
        before, after = (correct(dug, left, top, t) for t in (bare, full))
        np.testing.assert_array_equal(correct(hill, left, top, full), correct(hill, left, top, bare))     # it only raises
        # A cell a track crosses shares its cut between its corners, so raising one can lower the next.
        gold = sh.MultiLineString([[p[:2] for p in r['points']] for r in full['runs'] if r['id'].startswith('Gold')])
        for j, i in zip(*np.nonzero(after < before)):
            self.assertLess(gold.distance(sh.Point(x[j, i], z[j, i])), 10)
        self.assertGreater((after-before).max(), 50)
        self.assertTrue((after <= seats(x, z, full)[0]+1e-6).all())       # no road or track is buried
        np.testing.assert_array_equal(seats(x, z, full)[1], seats(x, z, bare)[1])
        line = sh.LineString([p[:2] for p in cover['points']])
        away = np.array([[line.distance(sh.Point(a, b)) for a, b in zip(*q)] for q in zip(x, z)])
        self.assertFalse((after != before)[away > cover['reach']].any())
        # Under the drive, 15 m behind the headwall and halfway between the tracks' two sides.
        for u, v in ((-257, 4), (-256, 10), (-255, 16)):
            a = np.radians(58.4)
            px, pz = 3143+u*np.sin(a)+v*np.cos(a), -10205-u*np.cos(a)+v*np.sin(a)
            j, i = round((pz-top)/5), round((px-left)/5)
            self.assertGreater(after[j, i], 2830, (u, v))

    def test_the_drive_behind_the_southwest_lenox_mouth_keeps_its_surveyed_level(self):
        """USGS B3 ground returns on service drive 83179430: 283.58, 283.62 and 283.65 m. The lid beside it is at 283.49."""
        left, top = 2850, -10120
        for dug in (2774., 2790.):
            ground = np.rint(correct(np.full((30, 40), dug), left, top))
            for x, z, level in ((2925.931, -10060.627, 283.58), (2927.45, -10061.93, 283.62), (2931.54, -10058.55, 283.65)):
                at = sample(ground, x-left, z-top)/10
                self.assertGreater(at, 283.49, (x, z))
                self.assertAlmostEqual(at, level, delta=.2)

    def test_a_cap_over_the_fill_counts_before_the_raise_limit(self):
        full = json.loads(tile_ground.TABLE.read_text())
        left, top = 2850, -10120
        world = np.full((30, 40), 2774.)
        j, i = (-10055-top)//5, (2920-left)//5
        world[j, i] = 2769                       # the fill alone would raise this node by more than RAISE
        fixed = correct(world, left, top, full)
        self.assertLess(fixed[j, i], 2777)       # under the west track's cap at 277.6 m
        # Without a cap the limit still stops the bake.
        with self.assertRaisesRegex(ValueError, 'Ground raised'):
            correct(world, left, top, dict(full, runs=[r for r in full['runs'] if r['mode'] == 'fill']))

    def test_ga_13_runs_level_under_i_85(self):
        """Surveyed at 253.2 and 253.6 m on one side and 250.9 and 251.1 m on the other, with a 7 m bank left between."""
        full = json.loads(tile_ground.TABLE.read_text())
        run = next(r for r in full['runs'] if r['id'] == 'GA 13 under I-85')
        bare = dict(full, runs=[r for r in full['runs'] if not r['id'].startswith('GA 13')])
        ways = json.loads((Path(__file__).parents[1]/'prototypes/ga400/axes.json').read_text())
        left, top = 3050, -7800
        x, z = np.meshgrid(np.arange(61), np.arange(61))
        a, b = (np.array(p) for p in run['points'])
        way = (b-a)[:2]/np.hypot(*(b-a)[:2])
        along = (np.stack([left+5*x, top+5*z], -1)-a[:2])@way
        ground = 2532-25*np.clip(along/118, 0, 1)+70*np.exp(-((along-58)/20)**2)
        before, after = (np.rint(correct(ground, left, top, t)) for t in (bare, full))
        for key in ('28686210', '964622427'):
            line, last, high = sh.LineString(ways[key]['pts']), None, 0
            for s in np.arange(0, line.length, 2):
                p = line.interpolate(s)
                if not 5 < (np.array([p.x, p.y])-a[:2])@way < np.hypot(*(b-a)[:2])-5:
                    continue
                level = sample(after, p.x-left, p.y-top)/10
                high = max(high, sample(before, p.x-left, p.y-top)/10-level)
                self.assertTrue(250.3 < level < 253.7, (key, s, level))
                if last is not None:
                    self.assertLess(abs(level-last), .16, (key, s))        # 8% over 2 m
                last = level
            self.assertGreater(high, 5, key)
        area = sh.LineString([a[:2], b[:2]]).buffer(run['reach']+tile_ground.DIAGONAL)
        for r in bare['runs']:
            if r['id'].startswith('I-85 '):        # only cuts, and passes over GA 13 on its bridges
                self.assertEqual(r['mode'], 'cap')
                continue
            self.assertGreater(area.distance(sh.LineString([p[:2] for p in r['points']])), 0, r['id'])

    def test_ga_13_terminal_keeps_ground_under_both_ends(self):
        cols = 101
        ids = tile_ground.ga13_terminal(3000, -8100, cols)
        self.assertEqual(len(ids - set(far_ids(cols))), 9)
        points = np.array([(3000 + 5*(i % cols), -8100 + 5*(i // cols)) for i in ids])
        # Keep a sample on each side of the two axes near the pavement end.
        for x, z in [(3281.56, -7795.66), (3268.32, -7803.47)]:
            near = points[np.hypot(*(points-[x, z]).T) < 7]
            across = (near-[x, z]) @ [0.75, 0.66]
            self.assertLess(across.min(), 0)
            self.assertGreater(across.max(), 0)
            self.assertGreaterEqual(len(near), 3)
        for other in ((2200, -8100, 161), (3000, -7300, cols), (3000, -8900, cols)):
            self.assertFalse(tile_ground.ga13_terminal(*other))

    def test_ga_13_meets_the_old_ground_without_a_step(self):
        """On the real ground, out past both ends of the cut, across the lanes and up the banks."""
        home = Path(__file__).parents[1]/'prototypes/ga400'
        bare = json.loads((home/'ga13-bare.json').read_text())
        ways = json.loads((home/'axes.json').read_text())
        full, left, top, nodes = json.loads(tile_ground.TABLE.read_text()), bare['left'], bare['top'], np.array(bare['nodes'], float)
        without = lambda word: dict(full, runs=[r for r in full['runs'] if not (r['id'].startswith('GA 13') and word in r['id'])])

        def steepest(table, sides):
            """Percent over 2 m along both roads, this far to each side of the middle."""
            grid, worst, seen = np.rint(correct(nodes, left, top, table)), 0, 0
            for key in ('28686210', '964622427'):
                for side in sides:
                    line = sh.LineString(ways[key]['pts'])
                    line = line.offset_curve(side) if side else line
                    level = [sample(grid, p.x-left, p.y-top)/10 for p in (line.interpolate(s) for s in np.arange(0, line.length))
                             if 3092 < p.x < 3218 and -7728 < p.y < -7597]
                    seen += len(level)
                    worst = max(worst, np.abs(np.array(level[2:])-level[:-2]).max()*50)
            self.assertGreater(seen, 200)
            return worst
        self.assertLess(steepest(full, (-6, -4, 0)), 12)
        self.assertGreater(steepest(without(' end'), (0,)), 14)
        # The outer lanes, and then the outer edge where the bank begins.
        self.assertLess(steepest(full, (4,)), 17)
        self.assertLess(steepest(full, (6,)), 30)
        self.assertGreater(steepest(without(' shoulder'), (4,)), 20)
        self.assertGreater(steepest(without(''), (4, 6)), 100)

        def bank(table):
            grid = correct(nodes, left, top, table)[17:39, 10:33]        # the box
            return max(np.abs(np.diff(grid, axis=k)).max() for k in (0, 1))/50
        self.assertLess(bank(full), 1)
        self.assertGreater(bank(without('bank')), 1.3)

    def test_bare_steps_stay_behind_the_strip_switch(self):
        """The cuts leave steps up to 10 m. Their walls (step c) empty the list before the strip can open."""
        flags = (Path(__file__).parents[2]/'web/build-flags.ts').read_text()
        on = re.search(r'__CITY_STRIP__: (true|false)', flags)[1] == 'true'
        self.assertFalse(on and json.loads(tile_ground.TABLE.read_text())['unwalled'])


if __name__ == '__main__':
    unittest.main()
