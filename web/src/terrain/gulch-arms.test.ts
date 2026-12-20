import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadArterials } from '../city/arterials';
import { BUS_STREETS } from '../city/buses';
import { connectorTrafficRoutes } from '../city/connector-traffic-routes';
import { roadSurface } from '../city/streetcar';
import { createRussellBuilding } from '../city/russell-building';
import { cityRoadHeight } from '../city/road-height';
import { Line, pointInRing, type P2 } from '../vignette/geom';
import { groundAudit, CITY_COLORS } from './ground-audit';
import { turnerGarageId } from '../vignette/world';
import { foundation } from './model';
import { GroundGrid } from './grid';
import { ARENA_PLANE_M, gulchArms, gulchMast, onGarageRoof, underSouthRamp, underSouthWalk } from './gulch-arms';
import {
  gulchHolds,
  gulchInterval,
  gulchJunctions,
  gulchPieces,
  gulchSections,
  mitchellUnderpass,
} from './gulch-sections';
import { slabAt } from './slab';
import { GroundSurface } from './surface';
import { createSurfaceTransport, type BakedTransport } from './transport';
import { roadWidth, type TerrainCity } from './transport-data';

const dir = new URL('../../public/data/scene/downtown/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, dir));
const staged = ['ground.json', 'ground.i16', 'vignette.json'].every((name) => existsSync(new URL(name, dir)));

it('keeps ground scenery and signal poles clear of the upper travel lanes', () => {
  expect(underSouthWalk(-662.5, -33.5)).toBe(true);
  expect(underSouthWalk(-640.5, 32.5)).toBe(false);
  expect(underSouthRamp(-686, 148)).toBe(true);
  expect(underSouthRamp(-684.54, 101.94)).toBe(true);
  expect(underSouthRamp(-655, 39)).toBe(true);
  expect(underSouthRamp(...mitchellUnderpass.at)).toBe(true);
  expect(underSouthRamp(-339, 109)).toBe(true);
  expect(underSouthRamp(-376.04, 156.98)).toBe(true);
  expect(underSouthRamp(-190, 105)).toBe(true);
  expect(gulchMast('-293,40', 1, 0.62)).toEqual([-311, 46.3]);
  expect(underSouthRamp(-640, 11)).toBe(false);
  expect(gulchMast('-802,-17', 1, 0)).toBeUndefined();
  const [x, z] = gulchJunctions.mlkCentennial.at;
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const [a, b] = gulchMast('-647,-71', dx, dz)!;
    expect((b - z) * dx - (a - x) * dz).toBeGreaterThan(10);
    expect((a - x) * dx + (b - z) * dz).toBeLessThan(-10);
  }
});

const terminals: P2[] = [[-287.17, -130.3], [-245.38, -140.47]];

it.skipIf(!staged)('keeps both Ted Turner roof terminals out of the vehicle routes', () => {
  const city: TerrainCity = JSON.parse(read('vignette.json').toString());
  const { corridors } = loadArterials(JSON.parse(read('arterials.json').toString()), city);
  const arterials = corridors.flatMap((c) => c.runs.map((r) => r.road));
  const connector = connectorTrafficRoutes(city).flatMap((lane) => lane.roads);
  expect(arterials.length).toBeGreaterThan(0);
  expect(connector.length).toBeGreaterThan(0);
  for (const [i, [x, z]] of terminals.entries()) {
    // Include interior vertices. D166 passes through the first arrival.
    const owners = city.roads.filter((r) => r.pts.some(([a, b]) => Math.hypot(a - x, b - z) < 0.05));
    expect(owners).toHaveLength(i === 0 ? 2 : 3);
    for (const road of owners) {
      expect(arterials).not.toContain(road);
      expect(connector).not.toContain(road);
      expect(BUS_STREETS.has(road.cls)).toBe(false);
    }
    // A streetcar surface lookup must ignore all of these stacked ways.
    expect(roadSurface(owners, () => 1, () => 0)(x, z)).toBe(0);
  }
});

it.skipIf(!staged).each(['low', 'high'] as const)(
  'joins the Gulch arms and carries both landings in the %s bake',
  (quality) => {
    const city: TerrainCity = JSON.parse(read('vignette.json').toString());
    const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
    const surface = new GroundSurface(grid, quality);
    const ground = (x: number, z: number) => surface.sampleScene(x, z);
    const zero = grid.manifest.vertical.sceneZeroNavd88M;
    const roads = city.terrainTransport!.roads;
    const arms = gulchArms(roads)!;
    let bake!: BakedTransport;
    const built = createSurfaceTransport(city, grid, ground, undefined, undefined, { record: (data) => (bake = data) });
    for (const key of ['mlkRussell', 'mlkTurner'] as const) {
      const node = gulchJunctions[key];
      const arm = gulchPieces(roads, gulchSections.mlkPlaza)[0].run;
      expect(built.deckAt(...node.at, arm)! + zero).toBeCloseTo(node.height.navd88M, 2);
    }
    built.dispose();
    // The 18 cm centre stripe must span the last quad to Centennial's
    // ground paint. Leave the last quad at the Mangum fork unmarked.
    const { pos } = bake.meshes.find((mesh) => mesh.name === 'Decks and embedded rails')!;
    function paintFaces([x, z]: P2, [endX, endZ]: P2) {
      let faces = 0;
      for (let i = 0; i < pos.length; i += 9) {
        const near = (j: number, a: number, b: number) => Math.hypot(pos[j] - a, pos[j + 2] - b) < 0.1;
        if (!near(i, x, z)) continue;
        if ([i + 3, i + 6].some((j) => near(j, endX, endZ))) faces++;
      }
      return faces;
    }
    expect(paintFaces([-661.5, 41], [-662.75, 54])).toBe(2);
    expect(paintFaces([-786.5, -29.25], [-801.3, -16.55])).toBe(0);
    const t = createSurfaceTransport(city, grid, ground, undefined, undefined, { replay: bake });
    try {
      const height = cityRoadHeight(city, ground, t.deckAt);
      for (const key of ['mlkCentennial', 'arena', 'mlkRussell', 'mlkTurner'] as const) {
        const node = gulchJunctions[key];
        for (const section of Object.values(gulchSections)) {
          if (section.from !== key && section.to !== key) continue;
          const run = gulchPieces(roads, section)[0].run;
          expect(t.deckAt(...node.at, run), String(node.at)).toBeCloseTo(
            (key === 'arena' ? ARENA_PLANE_M : node.height.navd88M) - zero,
            2,
          );
        }
      }
      const spur = gulchInterval(roads, 'service', [-429.88, 29.21], [-468.45, 52.36]).run;
      const rue = gulchPieces(roads, gulchSections.russell)[0].run;
      expect(t.deckAt(-429.88, 29.21, spur)! + zero).toBeCloseTo(321.5, 2);
      const russellSite = createRussellBuilding(city.buildings, grid)!;
      const booth = russellSite.buildings.find((b) => b.id === '32e2508a-aa0e-4429-991e-6ae0112ad6f5')!;
      expect(booth.h! - 0.08).toBeCloseTo(3);
      expect(booth.floorY! + 0.08 + zero).toBeCloseTo(321.5);
      const [[x0, z0], [x1, z1]] = spur.pts;
      const length = Math.hypot(x1 - x0, z1 - z0);
      const dx = (x1 - x0) / length, dz = (z1 - z0) / length;
      const half = roadWidth(spur) / 2;
      expect(half).toBe(2);
      for (let s = 0.5; s <= 8; s += 0.5) {
        for (const d of [-half, 0, half]) {
          expect(t.deckAt(x0 + s * dx + d * dz, z0 + s * dz - d * dx, spur)! + zero).toBeCloseTo(321.5, 3);
        }
      }
      for (const [x, z] of booth.rings[0]) {
        expect(t.deckAt(x, z, spur)).toBeCloseTo(booth.floorY! + 0.08, 3);
        // Distance back along the pad from the end guard to the stop line.
        const back = (x - x0) * dx + (z - z0) * dz;
        const right = (x - x0) * dz - (z - z0) * dx;
        expect(right).toBeGreaterThan(half + 0.59);
        expect(right).toBeLessThan(5.7 - 0.22);
        expect(back).toBeGreaterThan(0.22);
        expect(back).toBeLessThan(5.1);
      }
      for (const r of [spur, rue]) expect(t.deckAt(-468.45, 52.36, r)! + zero).toBeCloseTo(324.1, 2);
      for (const [x, z] of [
        [-553, -81.5],
        [-554, -59.5],
      ])
        expect(t.deckAt(x, z, gulchPieces(roads, gulchSections.mlkRail)[0].run)! + zero).toBeCloseTo(325.1, 2);
      // The lower garage entry shares a coordinate with the upper T.
      const lower = gulchInterval(roads, 'service', [-453.63, -264.22], 'mlkRussell').run;
      expect(arms.owners.has(lower)).toBe(false);
      const [{ run: ted }, { run: marietta }] = gulchPieces(roads, gulchSections.turnerNorth);
      const paths = gulchSections.turnerNorth.walks.map(([a, b]) => gulchInterval(roads, 'footway', a, b).run);
      const crossing = gulchInterval(roads, 'footway', [-209.62, -137.07], [-194.57, -132.27]).run;
      // Every path runs on triangles belonging to the through street,
      // including both lowered aprons and the walk beyond the bridge tag.
      for (const path of [...paths, crossing]) {
        expect(arms.walks.has(path)).toBe(true);
        const line = new Line(path.pts);
        let last: number | undefined;
        const gaps: number[] = [];
        for (let s = 0; s < line.length + 0.5; s += 0.5) {
          const { x, z } = line.at(Math.min(s, line.length));
          const walk = t.deckAt(x, z, path),
            deck = t.deckAt(x, z, ted) ?? t.deckAt(x, z, marietta);
          const y = walk ?? (path.kind === 'ground' ? ground(x, z) : null);
          if (
            y === null ||
            (walk !== null && (deck === null || Math.abs(deck - walk) > 0.05)) ||
            (last !== undefined && Math.abs(y - last) > 0.17)
          )
            gaps.push(s);
          last = y ?? undefined;
        }
        expect.soft(gaps, String(path.pts[0])).toEqual([]);
      }
      const held = gulchHolds.turnerSpur;
      expect(roads.filter(onGarageRoof)).toHaveLength(2);
      const lowerSpur = gulchInterval(roads, held.cls, held.from, held.to).run;
      for (const [x, z, owner, expected] of [
        [-189.93, -204.57, paths[2], 321.854],
        [-180.75, -206.71, ted, quality === 'high' ? 321.866 : 321.88],
        [-189.93, -204.57, lowerSpur, quality === 'high' ? 318.6 : 318.574],
        [-180.75, -206.71, lowerSpur, 314.242],
      ] as const)
        expect(Math.abs(t.deckAt(x, z, owner)! + zero - expected)).toBeLessThan(0.01);
      // Check the supporting roof independently of the fitted driveways.
      // Without this surface the structural lint reports three false drops.
      const garage = city.buildings.find((b) => b.id === turnerGarageId)!;
      const floor = garage.floorY ?? foundation(garage.rings, ground, grid.manifest.stepM / 2);
      expect(floor).not.toBeNull();
      const roofHeight = floor! + garage.h!;
      expect(roofHeight + zero).toBeCloseTo(321.278, 3);
      for (const [x, z] of [
        [-217, -122],
        [-220, -111],
        [-220, -110],
      ]) {
        expect(pointInRing(x, z, garage.rings[0])).toBe(true);
        expect(Math.abs(t.deckAt(x, z, ted)! - roofHeight)).toBeLessThan(0.05);
      }
      for (const [from, to, mouth, walk, roof] of [
        [
          [-287.17, -130.3],
          [-208.63, -107.1],
          [-208.63, -107.1],
          [-219.21, -109.53],
          [-287.17, -130.3],
        ],
        [
          [-205.28, -118.46],
          [-245.38, -140.47],
          [-205.28, -118.46],
          [-216.1, -121.58],
          [-245.38, -140.47],
        ],
      ] as [P2, P2, P2, P2, P2][]) {
        const drive = gulchInterval(roads, 'service', from, to).run;
        expect(onGarageRoof(drive)).toBe(true);
        for (const pin of [mouth, walk]) {
          expect(t.deckAt(...pin, drive)! + zero).toBeCloseTo(321.31, 2);
          expect(t.deckAt(...pin, ted)).toBeCloseTo(t.deckAt(...pin, drive)!, 3);
        }
        expect(t.deckAt(...walk, paths[0])! + zero).toBeCloseTo(321.31, 2);
        expect(Math.abs(t.deckAt(...roof, drive)! - roofHeight)).toBeLessThan(0.05);
        const line = new Line(drive.pts);
        for (const offset of [-1, 0, 1]) {
          const gaps: number[] = [];
          for (let s = 0; s < line.length + 0.5; s += 0.5) {
            const p = line.at(Math.min(s, line.length));
            const y = t.deckAt(p.x - offset * p.dz, p.z + offset * p.dx, drive);
            if (y === null || Math.abs(y - roofHeight) > 0.05) gaps.push(s);
          }
          expect.soft(gaps, String(mouth) + ' offset ' + offset).toEqual([]);
        }
      }
      // The apron is a terminal even though the same plan coordinate also
      // belongs to a lower aisle. Check every owner on the replayed bake.
      for (const [i, [x, z]] of terminals.entries()) {
        const owners = roads.filter((r) => r.pts.some(([a, b]) => Math.hypot(a - x, b - z) < 0.05));
        const upper = owners.filter(onGarageRoof);
        const lower = owners.filter((r) => !onGarageRoof(r));
        expect(upper).toHaveLength(1);
        expect(lower).toHaveLength(i === 0 ? 1 : 2);
        const arrival = t.deckAt(x, z, upper[0])!;
        expect(arrival - roofHeight).toBeCloseTo(0.02, 3);
        for (const aisle of lower) {
          const tread = t.deckAt(x, z, aisle);
          expect(tread).not.toBeNull();
          expect(roofHeight - tread!).toBeCloseTo(i === 0 ? 7.54 : 7.4, 1);
        }
      }
      const south = gulchPieces(roads, gulchSections.centennialSouth)[0].run;
      const bridge = t.deckAt(...mitchellUnderpass.at, south)!;
      expect(bridge + zero).toBeCloseTo(325.6, 1);
      expect(bridge - ground(...mitchellUnderpass.at)!).toBeGreaterThan(6);
      for (const section of [gulchSections.centennialSouth, gulchSections.mlkWest]) {
        const [{ run: deck }, { run: approach }] = gulchPieces(roads, section);
        const join = approach.pts[0];
        expect(t.deckAt(...join, deck)).toBeCloseTo(t.deckAt(...join, approach)!, 3);
        const source = city.roads.find(
          (r) => r.cls === deck.cls && r.pts.some(([x, z]) => Math.hypot(x - join[0], z - join[1]) < 0.02),
        )!;
        const line = new Line(approach.pts);
        const gaps: number[] = [];
        let last = height(...join, source)!;
        for (let s = 0.5; s < line.length; s += 0.5) {
          const p = line.at(s),
            h = height(p.x, p.z, source);
          if (h === null || Math.abs(h - last) > 0.17) gaps.push(s);
          last = h!;
        }
        expect.soft(gaps, source.name ?? deck.cls).toEqual([]);
      }
      // Both sidewalks outlast the centreline landing. The west shoulder
      // stays at road grade even where bare ground falls away toward Chapel.
      const [west, east] = gulchSections.centennialSouth.walks
        .slice(2)
        .map(([a, b]) => gulchInterval(roads, 'footway', a, b).run);
      for (const [run, x, z, y] of [
        [west, -684.54, 101.94, 324],
        [west, -695.53, 138.49, 323],
        [east, -654.54, 71, 324.9],
      ] as const) {
        expect.soft(t.deckAt(x, z, run)! + zero).toBeCloseTo(y, 0);
      }
      // The three streets at Elliott have separate source ways. Sample
      // across the tag changes as well as the shared end vertex.
      const junction: P2 = [-589.75, 30.91];
      const approaches = city.roads.filter(
        (r) =>
          ['secondary', 'residential'].includes(r.cls) &&
          r.pts.some(([x, z]) => x === junction[0] && z === junction[1]),
      );
      expect(approaches).toHaveLength(3);
      for (const road of approaches) expect(height(...junction, road)! + zero).toBeCloseTo(321.6, 1);
      const exit = city.roads.find((r) => r.cls === 'secondary' && r.pts[0][0] === -483.7 && r.pts[0][1] === 99)!;
      const russell = city.roads.find(
        (r) => r.cls === 'secondary' && r.pts[0][0] === -419.63 && r.pts.at(-1)![0] === -483.7,
      )!;
      const plaza = gulchPieces(roads, gulchSections.mlkPlaza)[0].run;
      const turner = gulchPieces(roads, gulchSections.turnerSouth)[0].run;
      const links = [
        spur,
        plaza,
        turner,
        ...[gulchSections.mlkRail, gulchSections.mlkEast, gulchSections.turnerNorth].map(
          (section) => gulchPieces(roads, section)[0].run,
        ),
      ];
      const newRoads = links.map((run) =>
        city.roads.find(
          (r) =>
            r.cls === run.cls &&
            r.pts[0][0] === run.pts[0][0] &&
            r.pts[0][1] === run.pts[0][1] &&
            (run.pts[0][0] !== -419.63 || r.pts.at(-1)![0] === -646.61),
        )!,
      );
      // The upper grade must agree across wheel tracks as well as on
      // the centreline. Include the ground return north of the garage.
      for (const road of [...approaches, exit, russell, ...newRoads]) {
        const line = new Line(road.pts);
        const length = line.length;
        for (const d of newRoads.includes(road) && road.cls !== 'service' ? [-2, 0, 2] : [0]) {
          let prev: number | null = null;
          const steps: number[] = [];
          for (let i = 0; i < length + 0.5; i += 0.5) {
            const p = line.at(Math.min(i, length));
            const y = height(p.x - d * p.dz, p.z + d * p.dx, road);
            if (y === null || (prev !== null && Math.abs(y - prev) > 0.17)) steps.push(i);
            prev = y;
          }
          expect.soft(steps, road.name + ' offset ' + d).toEqual([]);
        }
      }
      // Include surface walks with no bridge tag. Check that the
      // continuous deck reaches both returns and the southern crossing.
      for (const [x, z, owner] of [
        [-420.48, -25.71, plaza],
        [-311.21, 45.35, plaza],
        [-307.71, 47.64, turner],
        [-294.61, 56.45, turner],
      ] as const) {
        const candidates = city.roads.filter((r) => r.cls === 'footway' && r.pts[0][0] === x && r.pts[0][1] === z);
        expect(candidates).toHaveLength(x === -307.71 || x === -294.61 ? 2 : 1);
        for (const road of candidates) {
          const line = new Line(road.pts);
          const gaps: number[] = [];
          let prev: number | null = null;
          for (let i = 0; i < line.length + 0.5; i += 0.5) {
            const p = line.at(Math.min(i, line.length)),
              y = t.deckAt(p.x, p.z, owner);
            if (y === null || (prev !== null && Math.abs(y - prev) > 0.17)) gaps.push(i);
            prev = y;
          }
          expect.soft(gaps, String(road.pts[0])).toEqual([]);
        }
      }
      const mitchell = gulchPieces(roads, gulchSections.mitchellRail);
      const [approach, rail] = mitchell.map((p) => p.run);
      const [northWalk, southWalk] = gulchSections.mitchellRail.walks.map(
        ([a, b]) => gulchInterval(roads, 'footway', a, b).run,
      );
      for (const [run, x, z, y] of [
        [northWalk, -617.23, 9.64, 319.6],
        [approach, -589.75, 30.91, 321.6],
        [rail, -571.53, 42.57, 323.1],
        [rail, -483.7, 99, 323.3],
        [southWalk, -499.77, 99.81, 323.3],
      ] as const) {
        expect.soft(t.deckAt(x, z, run)! + zero).toBeCloseTo(y, 0);
      }
      for (const walk of [northWalk, southWalk]) expect.soft(bake.attached).toContain(roads.indexOf(walk));
      for (const hold of Object.values(gulchHolds)) {
        const { run } = gulchInterval(roads, hold.cls, hold.from, hold.to);
        expect(arms.owners.has(run)).toBe(false);
      }
      // Check both ground ties and the entire north walk, including the
      // 54.6 m west of the bridge tag. The east tie continues on ground.
      for (const run of [west, east, northWalk, southWalk]) {
        const path = new Line(run.pts);
        const breaks: number[] = [];
        let prev: number | null = null;
        for (let s = 0; s <= path.length; s += 0.5) {
          const { x, z } = path.at(s);
          const y = t.deckAt(x, z, run) ?? (run === east && z > 100 ? ground(x, z) : null);
          if (y === null || (prev !== null && Math.abs(prev - y) > 0.17)) breaks.push(s);
          prev = y;
        }
        expect.soft(breaks, String(run.pts[0])).toEqual([]);
      }
      // Guards die into the banks, clear of the tread. At the last row
      // the cap and outside edge meet, with full height one row uphill.
      function highest(x: number, z: number) {
        let hi = -Infinity;
        for (let i = 0; i < pos.length; i += 3)
          if (Math.hypot(pos[i] - x, pos[i + 2] - z) < 0.01) hi = Math.max(hi, pos[i + 1]);
        return hi;
      }
      for (const [x, z] of [
        [-703.1, 157.9],
        [-661.6, 101],
      ])
        expect(highest(x, z) - ground(x, z)!).toBeCloseTo(0.025, 2);
      expect(highest(-701.4, 152) + zero).toBeCloseTo(323.47, 2);
      const missing: string[] = [];
      for (const walk of arms.walks) {
        expect(bake.attached).toContain(roads.indexOf(walk));
        if (walk.kind === 'ground') continue;
        const line = new Line(walk.pts);
        for (let s = 0; s <= line.length; s += 1) {
          const { x, z } = line.at(s);
          if (t.deckAt(x, z, walk) === null && slabAt(x, z) === null) {
            missing.push(walk.pts[0] + ' near ' + [x, z].map(Math.round));
            break;
          }
        }
      }
      expect.soft(missing).toEqual([]);
      // Preserve the north walk beyond the Russell boundary.
      const [a, c] = gulchSections.mlkRail.walks[1] as [P2, P2];
      expect(t.deckAt(-391.36, -34, gulchInterval(roads, 'footway', a, c).run)).not.toBeNull();
      surface.carve(t.cutting);
      const audit = groundAudit(
        t.group,
        [{ id: 'downtown', bounds: { minX: -715, maxX: -165, minZ: -80, maxZ: 175 }, terrainAt: ground, terrain: [] }],
        { colors: CITY_COLORS },
      );
      expect(audit.penetrating, JSON.stringify(audit.worst.slice(0, 3))).toBe(0);
      expect(ground(-629.79, 14.82)! + zero).toBeCloseTo(319.6, 1);
    } finally {
      t.dispose();
      surface.geometry.dispose();
    }
  },
  30000,
);
