"""No network. Run the packet checks with the explicitly staged strip directory."""
import importlib.util
import io
import json
import math
import os
import struct
import tempfile
import gzip
import hashlib
import unittest
import urllib.parse
import unittest.mock
from pathlib import Path

from PIL import Image
import shapely as sh
import numpy as np

from tile_footprints import beyond_mouth, spans_mouth, SPAN_BASE, restore, UPTOWN, PLAZA, WINGS, ANNEX, plaza_box
from tile_reserves import crossed_bed, reserve, street_returns

from tile_world import BOARD, coverage
from tile_strip import STRIP, paint_station_floor, textures
from tile_strip_audit import I_85, ROAD_SQUARES, same_road, audit, checked, bank_surfaces, lamp_bases, stray_lamps
from tile_skip import skipped
import vignette_trees as vt

# A point inside each shell City draws as part of Lenox Square, scene x, z.
LENOX_SHELLS = {
    'cc35c42c': (2657.4,-10317.0), 'bec4ab76': (2831.7,-10351.5), 'f7d37e9d': (2875.5,-10222.6),
    'd60684a8': (2604.2,-10168.9), '93a4d56c': (2759.4,-10080.5), '58963ae1': (2909.6,-10175.4),
    'c9c4221b': (2568.7,-10421.0),
}

# And as part of the Atlanta Financial Center.
FINANCIAL_CENTER_SHELLS = {
    'f1fa50c0': (2279.9,-10315.2), '2cd79e0a': (2219.1,-10281.7), '84861c9b': (2291.4,-10392.2),
    '313705e2': (2300.9,-10356.4), 'b5dc8d34': (2261.3,-10283.7),
}


class OuterSquareTest(unittest.TestCase):
    """High's third and fourth squares take their road from a mesh of their own. Without it City shows Low's square:
    an unlit road, and I-85 as paint."""
    def run_audit(self, outer):
        # The start of a real pack: past this check the audit asks for the civil reservations, which are not there.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root/'strip').mkdir()
            def put(value):
                body = json.dumps(value).encode()
                name = hashlib.sha256(body).hexdigest()
                (root/'strip'/name).write_bytes(body)
                return dict(hash=name, bytes=len(body))
            original = root/'original'
            original.write_text(json.dumps(dict(nodes={})))
            rows = [dict(key=k, **({'outer': dict(mesh=1)} if k in outer else {})) for k, _ in coverage(STRIP) if k.startswith('0/')]
            index = dict(schema=2, prior='original', mask=list(STRIP), rows=rows, reservations=put([]))
            (root/'strip.json').write_text(json.dumps(put(index)))
            audit(root, original)

    def test_the_audit_refuses_a_pack_without_its_outer_squares(self):
        with self.assertRaisesRegex(ValueError, 'Incomplete civil reservation'):
            self.run_audit(ROAD_SQUARES)
        for wrong in (set(), I_85, *(ROAD_SQUARES-{k} for k in ROAD_SQUARES), ROAD_SQUARES | {'0/40/30'}):
            with self.assertRaisesRegex(ValueError, 'Wrong squares with a road'):
                self.run_audit(wrong)

    def test_the_lists_are_where_the_roads_are_packed(self):
        mainline, i85 = (json.loads(gzip.decompress((Path(__file__).parents[1]/f'prototypes/ga400/{n}.json.gz').read_bytes()))
                         for n in ('mainline', 'i85'))
        self.assertEqual(I_85, set(i85))
        self.assertEqual(ROAD_SQUARES, I_85 | {k for k, road in mainline.items() if road.get('idx')})

    def test_an_outer_square_draws_high_s_road(self):
        def mesh(*road):          # a building vertex, then road vertices at ROAD_BASE + 1000 * light
            return dict(p=np.arange(3*(1+len(road)), dtype='u2'), base=np.array([270, *road], 'i2'))
        same_road('0/41/27', mesh(-32000, -31852), mesh(-32000, -31852))
        for outer in (mesh(1, 1), mesh(-32000, -32000), mesh(-31852)):       # Low's road, unlit, or cut otherwise
            with self.assertRaisesRegex(ValueError, 'differs from High'):
                same_road('0/41/27', outer, mesh(-32000, -31852))


class CivilBuildingTest(unittest.TestCase):
    def decide(self, g, masks, towers=()):
        mask = sh.union_all(list(masks.values()))
        pieces, log = restore({'id': UPTOWN if towers else 'fixture'}, g, mask, mask.buffer(-2), towers, masks)
        self.assertEqual(log['masks'], list(masks))
        if not pieces:
            self.assertGreaterEqual(g.intersection(mask).area, g.area/2)
        return pieces, log

    def test_touching_and_shallow_intersections_keep_the_whole_building(self):
        building = sh.box(0,0,50,80)
        for depth in (0,1.9):
            pieces, log = self.decide(building, {'platform':sh.box(-12,0,depth,80)})
            self.assertEqual(log['action'], 'keep')
            self.assertTrue(pieces[0][0].equals(building))

    def test_split_and_overlapping_reservations_count_once(self):
        building = sh.box(0,0,60,30)
        for width in (8,22,29,30,40,60):
            band = sh.box(10,-10,10+width,40)
            pieces, log = self.decide(building, {'platform':band,'cut':band})
            self.assertEqual(log['overlap'], min(width,50)*30)
            if width < 30:
                self.assertEqual(len(pieces), 2)
                self.assertTrue(sh.union_all([q for q,_ in pieces]).equals(building.difference(band)))
            else:
                self.assertFalse(pieces)

    def test_courtyard_and_civil_opening_are_not_roofed(self):
        shell = sh.box(0,0,60,80).difference(sh.box(20,15,30,25))
        opening = sh.box(40,40,50,60)
        pieces, _ = self.decide(shell, {'hall':opening})
        self.assertTrue(all(not q.interiors for q,_ in pieces))
        self.assertTrue(sh.union_all([q for q,_ in pieces]).equals(shell.difference(opening)))

    def test_towers_over_the_atrium_keep_two_roofs(self):
        pieces, _ = self.decide(sh.box(0,0,80,60), {'wall':sh.box(-5,-5,5,70)},
                                [sh.box(0,0,20,60),sh.box(50,0,80,60)])
        self.assertEqual(sorted(level for _,level in pieces), [283.2,328,328])
        self.assertEqual(sum(q.area for q,_ in pieces), 75*60)

    def test_lenox_roofs_cross_only_covered_track(self):
        tunnel = plaza_box(-120,-10,60,10)
        portal = plaza_box(40,-15,80,15)
        platform = plaza_box(-120,-20,-78,25)
        masks = {'Lenox tunnel':tunnel, 'Lenox eastPortal':portal, 'Lenox platform':platform}
        mask = sh.union_all(list(masks.values()))
        def roofs(key, g):
            pieces, log = restore({'id':key}, g, mask, mask.buffer(-2), [], masks)
            self.assertEqual(log['action'], 'over-tunnel')
            for poly,_ in pieces:
                self.assertLess(poly.intersection(portal.intersection(beyond_mouth()).union(platform)).area, .01)
            return pieces
        core, = roofs(PLAZA, plaza_box(-52,-21,52,21))
        self.assertAlmostEqual(core[0].area, 2416.18, places=2)
        self.assertEqual(core[1], 379.2)
        self.assertTrue(core[0].contains(plaza_box(-12,-8,18,14)))
        west, = roofs(WINGS, plaza_box(-51,-19,-33,19))
        wing = roofs(WINGS, plaza_box(32,-19,51,19))
        self.assertEqual((west[1],*{h for _,h in wing}),(324.2,323.8))
        east = [sh.union_all([q for q,_ in wing])]
        # The wing carries on over the covered approach, to 3 m inside the mouth and no farther.
        inside = plaza_box(41,-14,47,14)
        self.assertTrue(portal.contains(inside))
        self.assertTrue(east[0].contains(inside))
        for x,z in ((3346.2,-10343.1),(3353.1,-10331.7)):
            self.assertGreater(east[0].distance(sh.Point(x,z)), 2.5)
        annex = roofs(ANNEX, plaza_box(-97,-10,-52,30))
        self.assertEqual(sorted(h for _,h in annex), [291,295.6])
        self.assertEqual(annex[0][0].intersection(annex[1][0]).area,0)
        self.assertEqual(restore({'id':'other'},tunnel,mask,mask.buffer(-2),[],masks)[0],[])

    def test_the_lenox_wing_bridges_both_track_openings(self):
        # The real outlines around the northeast mouth, to 0.1 m.
        wing = sh.Polygon([(3336.67,-10315.28),(3353.57,-10326.28),(3332.81,-10358.28),(3315.98,-10347.39)])
        masks = {
            'Lenox tunnel': sh.Polygon([(3336.9,-10305.0),(3358.7,-10318.9),(3340.8,-10347.2),(3305.0,-10325.0),(3305.0,-10305.0)]),
            'Lenox eastPortal': sh.Polygon([(3342.1,-10346.8),(3339.2,-10344.5),(3337.8,-10342.3),(3337.1,-10339.7),(3337.2,-10337.1),(3338.4,-10333.8),(3346.7,-10321.1),(3348.8,-10319.5),(3350.4,-10318.8),(3353.0,-10318.3),(3354.8,-10318.5),(3357.3,-10319.3),(3365.0,-10324.1),(3365.0,-10361.2)])}
        mask = sh.union_all(list(masks.values()))
        pieces, _ = restore({'id':WINGS}, wing, mask, mask.buffer(-2), [], masks)
        bridge, = (q for q,_ in pieces if spans_mouth(WINGS, q))
        stands = sh.union_all([q for q,_ in pieces if not spans_mouth(WINGS, q)])
        # Both tracks, 1.6 m either side, for the first 11 m inside the mouth. Only the bridge crosses them.
        for out, back in (((3346.1,-10338.7),(3336.3,-10332.7)), ((3353.1,-10327.2),(3343.3,-10321.2))):
            track = sh.LineString([out,back]).buffer(1.6, cap_style='flat')
            self.assertGreater(track.intersection(bridge).area, 20)
            self.assertLess(track.intersection(stands).area, .01)

    def test_street_paint_stops_at_the_track_bed(self):
        image = Image.new('RGB',(180,350),(93,95,102))
        paint_station_floor(image,1950,-7810)
        for u in (-115,80,115,125):
            for w in (-25,-12,0,12,25):
                point = (round(80.88+.976*w-.218*u),round(195+.218*w+.976*u))
                self.assertEqual(image.getpixel(point), (169,164,149) if abs(w)<=12 else (93,95,102))

    def test_the_red_line_bed_runs_on_where_the_gold_line_crosses_it(self):
        red = sh.LineString([(2700,-9950),(2880,-9770)]).buffer(6)
        gold = sh.LineString([(2790,-9950),(2790,-9770)]).buffer(9)
        bed = crossed_bed({'Guideway':{'corridor':red.difference(gold)}, 'Canterbury Junction':{'northAllowance':gold}})
        missing = red.intersection(gold)
        self.assertGreater(missing.area, 200)
        self.assertLess(bed.symmetric_difference(missing).area, 2)

    def test_the_bake_paints_the_red_line_bed_where_the_gold_line_crosses_it(self):
        left, top = 2700, -9950
        red = sh.LineString([(2700,-9950),(2880,-9770)]).buffer(6)
        gold = sh.LineString([(2790,-9950),(2790,-9770)]).buffer(9)
        sites = {'Guideway':{'corridor':red.difference(gold)},
                 'Canterbury Junction':{'northAllowance':gold,'split':gold,'redBridge':gold}}
        grid = np.full((37,37),3000,dtype='i2')
        _, _, pixels = reserve(sites,left,top,grid,Image.new('RGB',(181,181),(124,132,92)))
        # Along the Red Line through the crossing, and out to 4 m either side of it.
        for t in range(75,106):
            for side in (-3,0,3):
                self.assertEqual(tuple(pixels[t-side,t+side]), (154,151,138), (t,side))
        # The Gold Line's own ground beside the crossing keeps its colour.
        for z in (40,60,120,140):
            self.assertEqual(tuple(pixels[z,90]), (124,132,92), z)

    def test_lindbergh_street_returns_blend_into_the_unchanged_rim(self):
        world = np.full((71,37),2597,dtype='f4')
        street_returns(world,1950,-7810)
        for x,z in [(2005,-7620),(2055,-7610),(2025,-7710),(2075,-7700)]:
            self.assertTrue(2640 <= world[(z+7810)//5,(x-1950)//5] <= 2665)
        # Street on either side and immediately behind the north hood.
        for z, xs in [(-7750,[2035,2085]),(-7775,[2045,2065,2085])]:
            for x in xs:
                self.assertTrue(2655 <= world[(z+7810)//5,(x-1950)//5] <= 2665)
        np.testing.assert_array_equal(world[:,[0,-1]],2597)
        # The east sidewalk at u=-40 would otherwise reach 266.1 m,
        # higher than the deck and its paved apron.
        self.assertLessEqual(world[(-7650+7810)//5,(2060-1950)//5], 2657)

    def test_every_modelled_landmark_lists_its_shells(self):
        # Written out here, so taking an id off the list fails even without a bake.
        for name, shells in (('Lenox Square',LENOX_SHELLS), ('Atlanta Financial Center',FINANCIAL_CENTER_SHELLS)):
            self.assertCountEqual([i[:8] for i, n in skipped().items() if n == name], shells)

    @unittest.skipUnless(os.getenv('STRIP_WORLD'), 'Needs the local strip bake log')
    def test_baked_footprint_decisions(self):
        world = Path(os.environ['STRIP_WORLD'])
        entries = json.loads((world/'civil-buildings.json').read_bytes())
        # The Financial Center's East Tower shell stood over the track, so it had a decision of its own and was never
        # one of the 8,267 untouched buildings. When the modelled tower replaces it, its decision goes too.
        tower_replaced = 'f1fa50c0-8d3d-4212-b7aa-cbaa597f654a' in skipped()
        self.assertEqual(len(entries), 37 - tower_replaced)
        self.assertEqual(sum(e['action']=='drop' for e in entries), 20)
        for e in entries:
            self.assertTrue(e['masks'])
            self.assertEqual(e['action']=='drop', e['pieces']==0)
            area = e['overlap'] if not e['pieces'] else e['retained']
            self.assertGreaterEqual(area+.01, e['area']/2, e['id'])
        # Verify the emitted cells too. A correct decision log alone
        # cannot catch a later pass omitting one of the restored walls.
        cells = [json.loads(p.read_bytes()) for p in world.glob('0-*-*.json')]
        self.assertEqual(len(cells), 36)
        self.assertEqual(sum(len(c['buildings']) for c in cells),
                         8267 + 1 + sum(e['pieces'] for e in entries) - (len(skipped()) - tower_replaced))
        # A total can hide a listed shell behind another loss, so look where each one stood.
        roofs = [sh.Polygon([(x,z) for x,y,z in ring]) for c in cells for ring,*_ in c['buildings']]
        for i, point in (LENOX_SHELLS | FINANCIAL_CENTER_SHELLS).items():
            self.assertFalse(any(r.covers(sh.Point(point)) for r in roofs), i)
        tower = next(e for e in entries if e['id']==UPTOWN)
        self.assertEqual(tower['owner'], '0/40/30')
        cell = json.loads((world/'0-40-30.json').read_bytes())
        roofs = [ring for ring,base,*_ in cell['buildings'] if ring[0][1] == 4.2 and 60 < 4.2-base < 70]
        self.assertEqual(len(roofs), 2)
        lenox = json.loads((world/'0-42-27.json').read_bytes())
        parts = [e for e in entries if e['action']=='over-tunnel']
        self.assertCountEqual([e['id'] for e in parts], [PLAZA,WINGS,WINGS,ANNEX])
        # Six roofs from five ground footprints and one mechanical room.
        # The tower stands over the approach cut's inner end, so only the cut beyond the mouth is open.
        openings = [sh.geometry.shape(r['footprint']).intersection(beyond_mouth()) if r['part']=='eastPortal'
                    else sh.geometry.shape(r['footprint']) for r in json.loads((world/'reserves.json').read_bytes())
                    if r['site']=='Lenox' and r['part']!='tunnel']
        levels, bridges = {}, []
        for ring,base,*_ in lenox['buildings']:
            poly = sh.Polygon([(x,z) for x,y,z in ring])
            if not plaza_box(-75,-21,53,32).covers(poly.centroid):
                continue
            self.assertLess(poly.intersection(sh.union_all(openings)).area, .1)
            if spans_mouth(WINGS, poly):
                # Baked clear of the trains: over 6 m above both rails at the mouth, 280.96 m.
                self.assertEqual(base, round(SPAN_BASE-323.8,2))
                self.assertGreater(base+323.8-280.96, 6)
                bridges.append(poly)
                continue
            levels[round(ring[0][1]+323.8,1)] = (poly,base)
        self.assertEqual(sorted(levels),[291,295.6,323.8,324.2,379.2,385])
        self.assertEqual(len(bridges),1)
        self.assertEqual(levels[385][1],55.4)
        self.assertTrue(levels[379.2][0].contains(levels[385][0]))
        bases = [p for h,(p,_) in levels.items() if h!=385]
        self.assertAlmostEqual(sum(p.area for p in bases),sh.union_all(bases).area,places=2)


class LandmarkGroundTest(unittest.TestCase):
    @unittest.skipUnless(os.getenv('STRIP_WORLD'), 'Needs the local strip bake terrain')
    def test_phipps_ground_samples_match_the_baked_terrain(self):
        """City seats Phipps's shopfronts on these samples, not on the drawn mesh."""
        here = Path(__file__).resolve().parents[2]
        data = json.loads((here/'web/src/city/tiles/phipps-ground.json').read_bytes())
        raw = (Path(os.environ['STRIP_WORLD'])/'0-41-26.raw').read_bytes()
        grid = np.frombuffer(raw, '<i2', 161*161).reshape(161, 161)*.1
        # The model's frame (PHIPPS_FRAME) in City metres, and its datum.
        lon, lat, datum = -84.3625, 33.853, 294
        x0 = (lon-vt.LON0)*vt.DEG*vt.K
        z0 = -(lat-vt.LAT0)*vt.DEG
        du, dv = np.array([.8241, .5664])/math.hypot(.8241, .5664)
        for j, row in enumerate(data['rows']):
            for i, want in enumerate(row):
                u, v = data['u0']+i*data['step'], data['v0']+j*data['step']
                x, z = x0+u*du-v*dv, z0+u*dv+v*du
                c, r = (x-2200)/5, (z+11300)/5
                m, n = int(c), int(r)
                a, b = c-m, r-n
                got = (grid[n, m]*(1-max(a, b))+grid[n+1, m+1]*min(a, b)
                       + grid[n, m+1]*max(a-b, 0)+grid[n+1, m]*max(b-a, 0))
                self.assertAlmostEqual(got-datum, want, delta=.3, msg=f'u {u} v {v}')

    @unittest.skipUnless(os.getenv('STRIP_WORLD'), 'Needs the local strip bake terrain')
    def test_lenox_parked_cars_stand_on_the_baked_terrain(self):
        """A bake that moves the lots needs web/scripts/tiles/park-lenox.mjs again."""
        here = Path(__file__).resolve().parents[2]
        data = json.loads((here/'web/src/city/tiles/lenox-cars.json').read_bytes())
        grids = {top: np.frombuffer((Path(os.environ['STRIP_WORLD'])/f'0-41-{leaf}.raw').read_bytes(), '<i2', 161*161).reshape(161, 161)*.1
                 for top, leaf in ((-11300, 26), (-10500, 27))}
        # The model's frame (LENOX_FRAME) in City metres, and its datum.
        lon, lat, datum = -84.36256, 33.84636, 289.5
        x0 = (lon-vt.LON0)*vt.DEG*vt.K
        z0 = -(lat-vt.LAT0)*vt.DEG
        du, dv = np.array([.8746, -.4848])/math.hypot(.8746, -.4848)
        lots = 0
        for u, y, v, *_ in (stall for lot in data['low']+data['high'] if lot['row'] for stall in lot['stalls']):
            x, z = x0+(u*du-v*dv)/100, z0+(u*dv+v*du)/100
            top = -11300 if z < -10500 else -10500
            c, r = (x-2200)/5, (z-top)/5
            m, n = int(c), int(r)
            a, b, grid = c-m, r-n, grids[top]
            got = (grid[n, m]*(1-max(a, b))+grid[n+1, m+1]*min(a, b)
                   + grid[n, m+1]*max(a-b, 0)+grid[n+1, m]*max(b-a, 0))
            self.assertAlmostEqual(got-datum, y/100, delta=.3, msg=f'u {u} v {v}')
            lots += 1
        self.assertGreater(lots, 400)

    def test_an_aisle_that_doubles_back_still_yields_its_stalls(self):
        """At the turn the samples 1 m before and after are the same point, so it has no direction."""
        from tile_stalls import stalls
        z, east = -10300, 2606
        aisle = dict(cls='service', sub='parking_aisle', raised=False, pts=[(2580, z), (east, z), (2580, z)])
        found = stalls([aisle], sh.box(2560, z-20, 2620, z+20))
        self.assertGreater(len(found), 8)
        for _, _, dx, dz in found:
            self.assertAlmostEqual(math.hypot(dx, dz), 1, places=2)


class StripTest(unittest.TestCase):
    def test_combined_lattice(self):
        def leaves(bounds):
            return {k:v for k,v in coverage(bounds) if k.startswith('0/')}
        original = leaves(BOARD)
        strip = leaves(STRIP)
        self.assertEqual((len(original),len(strip)),(60,36))
        self.assertFalse(original.keys() & strip.keys())
        self.assertEqual(original | strip, leaves((*STRIP[:3],BOARD[3])))
        self.assertEqual(sum((a-x)*(b-z) for x,z,a,b in strip.values()),21_600_000)
        self.assertEqual(strip['0/42/26'],(3000,-11300,3500,-10500))
        self.assertEqual(strip['0/37/31'],(-1000,-7300,-200,-6500))

    def test_one_metre_stripe_between_height_samples(self):
        with tempfile.TemporaryDirectory() as tmp:
            pic = Image.new('RGB',(801,801),'#76787c')
            # A one-metre lane mark at x=402 never lands on a 5 m vertex.
            for y in range(801):
                pic.putpixel((402,y),(216,189,121))
            textures(pic,Path(tmp),'test')
            for size in (512,800,1152):
                with Image.open(Path(tmp)/f'test-{size}.png') as chart:
                    col = round(402*(size-1)/800)
                    for row in (0,size-1):
                        self.assertGreater(chart.getpixel((col,row))[0],130)

    def test_only_listed_verified_bytes(self):
        from tile_release import digest
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root/'strip').mkdir()
            name = digest(b'abc')
            packet = root/'strip'/name
            ref = dict(hash=name,bytes=3)
            packet.write_bytes(b'abc')
            self.assertEqual(checked(root,ref),b'abc')
            packet.write_bytes(b'cba')
            with self.assertRaises(ValueError):
                checked(root,ref)
            with self.assertRaises(ValueError):
                checked(root,dict(hash='../bad',bytes=3))

    @unittest.skipUnless(os.getenv('I285_STRIP') and os.getenv('TILE_INDEX'),'Needs paired local release')
    def test_staged_strip(self):
        folder = Path(os.environ['I285_STRIP'])
        prior = Path(os.environ['TILE_INDEX'])
        self.assertEqual(audit(folder,prior),(60,6))
        index = json.loads(checked(folder,json.loads((folder/'strip.json').read_bytes())))
        overview = index['overview']
        bundle = checked(folder,overview)
        cursor = overview['crownOffset']
        for row in index['rows']:
            self.assertLessEqual(row['crowns'],2048)
            self.assertLessEqual(row['paint']['192']['bytes'],512 * 1024)
            x,z,right,bottom = row['coverage']
            for i in range(row['crowns']):
                a,b,r,shade = struct.unpack_from('<HHBB',bundle,cursor)
                self.assertTrue(x <= a/10-1000 < right and z <= b/10-11300 < bottom)
                self.assertTrue(0 < r <= 100)
                self.assertEqual(shade,i%4)
                cursor += 6
        self.assertEqual(cursor,len(bundle))
        self.assertEqual(sum(row['crowns'] for row in index['rows']),14201)
        records = json.loads(checked(folder,index['reservations']))
        by_part = {(r['site'],r['part']):r for r in records}
        for name,part,owner,grade in [
                ('Buckhead','platform','0/40/26',291.0),
                ('Lenox','platform','0/42/27',None),
                ('Lenox','westPortal','0/41/27',277.4),
                ('Lenox','eastPortal','0/42/27',280.8),
                ('Lindbergh Center','cut','0/40/30',259.7),
                ('Armour Yard','yard','0/40/31',249.6)]:
            rec = by_part[name,part]
            self.assertEqual((rec['owner'],rec['gradeM']),(owner,grade))

        def covers(site,part,*points):
            polygon = sh.geometry.shape(by_part[site,part]['footprint'])
            for point in points:
                self.assertTrue(polygon.covers(sh.Point(point)),(site,part,point))
        covers('Lenox','westPortal',(2919,-10048),(2915,-10054))
        covers('Lenox','eastPortal',(3353,-10327),(3346,-10339))
        covers('Lenox','tunnel',(3143,-10205))
        covers('Lindbergh Center','cut',(2016,-7575),(2027,-7572),(2048,-7722))
        self.assertGreaterEqual(by_part['Lindbergh Center','cut']['bounds'][1], -7766)
        covers('Lindbergh Center','uptown',(2065,-7775))
        covers('Buckhead','median',(2138,-10586))
        covers('Canterbury Junction','split',(2656,-8659),(2669,-8677))
        self.assertFalse(by_part['Lenox','tunnel']['graded'])
        self.assertFalse(by_part['Canterbury Junction','northAllowance']['graded'])
        owner = next(r for r in index['rows'] if r['key']=='0/41/26')
        self.assertLessEqual(owner['bounds'][1],-11300.63)


class StreetTest(unittest.TestCase):
    def test_mall_paving_is_colour_only_and_goes_on_after_the_heights(self):
        import inspect
        from PIL import Image
        from tile_paving import LOT, forecourts
        left, top = 800, -11320
        image = Image.new('RGB', (2250, 1400), '#b5bd97')
        forecourts(image, left, top)
        at = lambda x, z: '#%02x%02x%02x' % image.getpixel((x-left, z-top))
        # A lot, a drive and a garage apron at each mall, a lot under street trees and the one at 894, -11253. Then lawn.
        for spot in ((2700, -10580), (2540, -10500), (2730, -10350), (2745, -10880), (2850, -11090), (2480, -11020),
                     (2775, -10845), (865, -11260)):
            self.assertEqual(at(*spot), LOT, spot)
        for spot in ((2470, -10170), (2400, -11200), (820, -11260)):
            self.assertNotEqual(at(*spot), LOT, spot)
        malls = json.loads((Path(__file__).with_name('tile_malls.json')).read_text())['malls']
        self.assertTrue(all(sh.Polygon(p[0], p[1:]).is_valid for m in malls for p in m['rings']))
        beds = [sh.Polygon(r).representative_point() for m in malls for p in m['rings'] for r in p[1:] if sh.Polygon(r).area > 60]
        self.assertGreater(len(beds), 10)
        for bed in beds:
            self.assertNotEqual(at(int(bed.x), int(bed.y)), LOT, bed)
        bake = inspect.getsource(__import__('tile_strip')._bake)
        self.assertLess(bake.index('surface.surface('), bake.index('forecourts('))
        self.assertLess(bake.index('forecourts('), bake.index('reserve(civil'))

    def test_mall_paving_reaches_both_ends_of_each_mall(self):
        # Asphalt in the aerial near the north and south ends, where outlines from a stretched picture fall short.
        malls = {m['name']: sh.union_all([sh.Polygon(p[0], p[1:]) for p in m['rings']])
                 for m in json.loads((Path(__file__).with_name('tile_malls.json')).read_text())['malls']}
        for name, points in {'Lenox Square': [(2745, -10680), (2790, -9965)], 'Phipps Plaza': [(2812, -11145), (2745, -10797)]}.items():
            for p in points:
                self.assertTrue(malls[name].contains(sh.Point(p)), (name, p))

    def test_an_aerial_over_other_ground_is_refused(self):
        spec = importlib.util.spec_from_file_location('mall_trace', Path(__file__).parents[1]/'prototypes/mall-paving/trace.py')
        trace = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(trace)
        box, asked = (2380, -10680, 3080, -9980), []

        def server(grow):
            """Answers like the image server, over ground `grow` times as tall as asked."""
            def answer(request, timeout):
                q = {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(request.full_url).query).items()}
                asked.append(q)
                if q['f'] == 'json':
                    a, b, c, d = map(float, q['bbox'].split(','))
                    more = (d-b)*(grow-1)/2
                    return io.BytesIO(json.dumps({'extent': dict(xmin=a, ymin=b-more, xmax=c, ymax=d+more)}).encode())
                out = io.BytesIO()
                Image.new('RGB', tuple(map(int, q['size'].split(',')))).save(out, 'PNG')
                return io.BytesIO(out.getvalue())
            return unittest.mock.patch.object(trace.urllib.request, 'urlopen', answer)
        with server(1):
            picture, (wide, high) = trace.aerial(box, '3,0,1')
        self.assertEqual(picture.shape[:2], (round(700*high), round(700*wide)))
        # Square pixels in degrees, or the server sends other ground.
        a, b, c, d = map(float, asked[0]['bbox'].split(','))
        w, h = map(int, asked[0]['size'].split(','))
        self.assertAlmostEqual((c-a)/w/((d-b)/h), 1, 3)
        # As it first happened: 700 m asked for, 842 m sent.
        with server(842/700), self.assertRaisesRegex(ValueError, 'other ground'):
            trace.aerial(box, '3,0,1')

    def test_inferred_aisle_extents_avoid_footprints_cuts_and_upper_decks(self):
        from tile_paving import parking
        roads = [dict(cls='service', sub='parking_aisle', raised=high, pts=[(x,-10100),(x,-10000)])
                 for high,x in [(False,2600),(True,2630)]]
        land = [dict(kind='commercial',rings=[list(sh.box(2500,-10200,2700,-9900).exterior.coords)])]
        lots = parking(roads,land,[(None,sh.box(2598,-10090,2602,-10080))],
                       sh.box(2598,-10060,2602,-10050),[(2600,-10030,5,4)])
        self.assertTrue(lots.contains(sh.Point(2606,-10040)))
        for point in [(2600,-10085),(2600,-10055),(2600,-10030),(2630,-10010),(2612,-10010)]:
            self.assertFalse(lots.contains(sh.Point(*point)))

    def test_city_colours_paths_and_antialiased_verge(self):
        from tile_paving import streets,road_width
        roads = [dict(cls=cls,sub=None,raised=False,pts=[(2,y),(62,y+3)])
                 for cls,y in [('residential',10),('footway',30),('primary',50)]]
        image = Image.new('RGB',(65,65),'#b5bd97')
        grade,ink = streets(image,roads,sh.Polygon(),0,0)
        image.paste(ink,mask=ink.getchannel('A'))
        self.assertEqual(road_width(dict(cls='motorway',sub='link')),6.5)
        self.assertEqual(image.getpixel((32,12)),(93,95,102))
        self.assertEqual(image.getpixel((32,16)),(217,211,199))
        self.assertTrue(grade[12,32])
        self.assertFalse(grade[32,32])
        self.assertGreater(image.getpixel((32,52))[0],93)
        self.assertTrue(any(0 < ink.getpixel((x,y))[3] < 255 for x in range(65) for y in range(65)))

    def test_centre_lines_stop_at_junctions_and_crosswalks(self):
        from tile_paving import streets
        def road(pts,cls='primary',sub=None):
            return dict(cls=cls,sub=sub,raised=False,pts=pts)
        main = road([(0,40),(40,40),(100,40)])
        cross = road([(40,0),(40,80)],'secondary')
        walk = road([(70,30),(70,50)],'footway','crosswalk')
        def draw(roads):
            return streets(Image.new('RGB',(101,81)),roads,sh.Polygon(),0,0)
        grade,ink = draw([main,cross,walk])
        yellow = lambda x,y: ink.getpixel((x,y))[0] > 150 and ink.getpixel((x,y))[2] < 160
        self.assertTrue(yellow(15,40) and yellow(55,40) and yellow(85,40) and yellow(40,10))
        # The box reaches each kerb; the crosswalk keeps its own paint.
        self.assertFalse(yellow(40,40) or yellow(44,40) or yellow(40,45) or yellow(70,40))
        # One street split in two is not a junction, and paint never moves the grade.
        parts = [road([(0,40),(40,40)]),road([(40,40),(100,40)])]
        self.assertTrue(draw(parts)[1].getpixel((40,40))[0] > 150)
        self.assertTrue(grade[40,40])

    def test_hiding_a_road_does_not_change_the_surveyed_grade(self):
        from tile_paving import streets
        roads = [dict(cls='primary', sub=None, pts=[(0, 20), (40, 20)], raised=False)]
        image = Image.new('RGB', (41, 41))
        grade, ink = streets(image.copy(), roads, sh.Polygon(), 0, 0)
        kept, hidden = streets(image.copy(), [], sh.Polygon(), 0, 0, grade_roads=roads)
        self.assertTrue(grade.any())
        np.testing.assert_array_equal(kept, grade)
        self.assertNotEqual(ink.tobytes(), hidden.tobytes())

    def test_partial_ramp_and_crosswalk_order(self):
        from tile_paving import intervals, streets
        props = dict(level_rules=[dict(value=1,between=[.25,.75])],subclass=None)
        props['class']='primary'
        parts = list(intervals(props,sh.LineString([(0,20),(40,20)])))
        self.assertEqual([r['raised'] for r in parts],[False,True,False])
        self.assertEqual(parts[1]['pts'],[(10,20),(30,20)])
        cross=dict(cls='footway',sub='crosswalk',raised=False,pts=[(15,0),(15,40)])
        def draw(roads):
            return streets(Image.new('RGB',(41,41)),roads,sh.Polygon(),0,0)[1]
        self.assertEqual(draw([cross,*parts]).tobytes(),draw([*parts,cross]).tobytes())

    def test_a_crossing_with_a_jog_in_the_median_is_drawn_straight(self):
        from tile_paving import direct
        way=lambda sub,*pts: dict(cls='footway',sub=sub,raised=False,pts=list(pts))
        jog=[(12,-21),(12,-25),(24,-25),(24,-31),(24,-37)]
        self.assertEqual(direct(way('crosswalk',*jog)),[(12,-21),(24,-37)])
        self.assertEqual(direct(way('sidewalk',*jog)),jog)
        corner=[(12,-21),(12,-25),(24,-25)]             # one turn is a corner, not a jog
        self.assertEqual(direct(way('crosswalk',*corner)),corner)

    def test_archive_sample_cannot_bleed_into_display_filter(self):
        with tempfile.TemporaryDirectory() as tmp:
            clean = Image.new('RGB',(801,801),'#5d5f66')
            archive = clean.copy()
            archive.paste('#76787c',(0,800,801,801))
            textures(archive,Path(tmp),'edge',clean)
            for size in (512,800,1152):
                with Image.open(Path(tmp)/f'edge-{size}.png') as pic:
                    self.assertEqual(pic.getpixel((size//2,size-1)),(118,120,124))
                    self.assertEqual(pic.getpixel((size//2,size-2)),(93,95,102))

    def test_large_flat_roofs_only_change_the_roof_palette(self):
        from tile_finish import finish, FLAT, PITCH
        for k in range(20):
            props={'id':str(k),'class':'commercial'}
            small,style,roof=finish(props,6.4,flat_area=9999)
            large,next_style,light=finish(props,6.4,flat_area=10000)
            self.assertIn(roof[1:],PITCH)
            self.assertIn(light[1:],FLAT[:6])
            self.assertEqual((small[:3],style),(large[:3],next_style))
            self.assertEqual(finish(props,6.4),finish(props,6.4,flat_area=9999))

    def test_stable_finishes_and_roof_setback(self):
        from tile_finish import finish, unit
        props={'id':'tower','class':'office'}
        self.assertEqual(finish(props,50),finish(props,50))
        self.assertIn(finish(props,50)[1],(1,2))
        self.assertEqual(finish(dict(props,**{'class':'parking'}),12)[1],-1)
        self.assertIsNone(unit(sh.box(0,0,5,60),20))
        self.assertIsNotNone(unit(sh.box(0,0,7,7),20))

    def test_bay_ticks_and_cross_street_lamp_exclusion(self):
        from tile_finish import fixtures
        from tile_paving import streets
        road=dict(cls='residential',sub=None,raised=False,pts=[(0,20),(40,20)])
        cross=dict(road,pts=[(16,0),(16,40)])
        far=sh.box(300,300,310,310)
        self.assertEqual(len(list(fixtures([road],far,far,[],[]))),1)
        self.assertFalse(any(x==16 for x,_,_ in fixtures([road,cross],far,far,[],[])))
        # A main street has its own runtime lamps: nothing baked along it or at its corner.
        main=dict(road,cls='primary')
        self.assertEqual(list(fixtures([main],far,far,[],[])),[])
        self.assertEqual(list(fixtures([road,main],far,far,[],[])),[])
        lot=sh.box(0,0,40,40)
        aisle=dict(road,cls='service',sub='parking_aisle')
        _,ink=streets(Image.new('RGB',(41,41)),[aisle],lot,0,0)
        self.assertTrue(any(ink.getpixel((x,25))[3] for x in range(40)))
        crossing=dict(aisle,sub=None,pts=[(13,0),(13,40)])
        _,ink=streets(Image.new('RGB',(41,41)),[aisle,crossing],lot,0,0)
        self.assertEqual(ink.getpixel((13,25)),(93,95,102,255))

    def test_small_tier_lights_reach_a_second_street_and_a_lot(self):
        from tile_finish import spread
        points=[[i*24,0,z,z==600] for z in (0,600) for i in range(24)]
        result=spread(points)
        self.assertEqual(len(result),32)
        self.assertEqual({p[2] for p in result[:2]},{0,600})
        self.assertTrue(result[0][3])


class Lamps(unittest.TestCase):
    def test_a_lamp_under_a_bank_or_above_its_ground_is_stray(self):
        drawn = [(sh.box(0, 0, 10, 10), lambda x, z: 9.0, False), (sh.box(20, 0, 30, 10), lambda x, z: 9.0, True)]
        ground = lambda x, z: 1.0
        # On the bank, on open ground, on a deck, and on the ground under that deck.
        self.assertEqual(stray_lamps([(5, 9, 5), (50, 1, 5), (25, 9, 5), (25, 1, 5)], ground, drawn), [])
        # Buried in the cut under the bank, as 24 GA 400 lamps were, and floating over open ground.
        self.assertEqual([lamp[:3] for lamp in stray_lamps([(5, 1, 5), (50, 3, 5)], ground, drawn)],
                         [(5.0, 5.0, 1.0), (50.0, 5.0, 3.0)])

    def test_a_pack_without_its_bank_fails_the_lamp_on_it(self):
        ground = lambda x, z: 1.0
        bank = [(0, 9, 0), (10, 9, 0), (0, 9, 10)]
        self.assertEqual(stray_lamps([(2, 9, 2)], ground, bank_surfaces(bank)), [])
        self.assertEqual(len(stray_lamps([(2, 9, 2)], ground, bank_surfaces([]))), 1)

    def test_a_baked_post_is_read_back_from_its_mesh(self):
        # Six post corners, two of them .2 m into the ground, then the warm cap, in square (100, 200).
        p = np.array([[u, 3992, 2000] for u in (11994, 12006)] + [[12000, 4300, 2000]]*8)
        c = np.array([[32, 35, 37]]*6 + [[201, 155, 86]]*4)
        mesh = dict(p=p.ravel(), c=c.ravel(), style=np.array([-1]*6 + [-3]*4))
        [(x, y, z)] = lamp_bases(mesh, 100, 200)
        self.assertEqual((round(x, 2), round(y, 2), round(z, 2)), (100, 0, -50))
