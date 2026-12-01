import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fixture from '../city/fixtures/lost-deck-downtown.json';
import { clipAtWalls, deckCutWalls, lostDeck, lostDeckGround, lostDeckNodes, lostDeckNodeSet, lostDeckWalls } from './lost-deck';
import spans from '../city/fixtures/undercroft-rail.json';
import { coveredPlans } from '../city/covered-span';

// The deck is switched off in production (lost-deck.ts `lostDeck`); these tests cover it switched on.
const shipped = lostDeck.on;
lostDeck.on = true;

const dir = new URL('../../public/data/scene/downtown/', import.meta.url);
const staged = existsSync(new URL('ground.i16', dir));
const manifest = staged ? JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8')) : null;

describe('lost-deck ground (the precinct round Georgia International Plaza)', () => {
  it.skipIf(!staged)('is made for the staged downtown grid', () => {
    expect((fixture as { gridSha256: string }).gridSha256).toBe(manifest.sha256);
    expect(lostDeckNodes).toBeGreaterThan(4000);
  });

  it.skipIf(!staged)('lifts the plaza, Andrew Young and the arena forecourt to the lidar grades; never lowers', () => {
    const bytes = Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer;
    const before = new Int16Array(bytes.slice(0));
    const after = new Int16Array(lostDeckGround(manifest, bytes));
    const zero = manifest.vertical.sceneZeroNavd88M, b = manifest.bounds;
    const at = (arr: Int16Array, x: number, z: number) => arr[Math.round((z - b.minZ) / 5) * manifest.cols + Math.round((x - b.minX) / 5)] * 0.1 - zero;
    // Lidar (USGS GA 2018 EPT) surface: plaza -1.3, Andrew Young -1.7, forecourt -3.0; DEM 13-22 m lower.
    for (const [x, z, lidar] of [[-625, -380, -1.3], [-625, -451, -1.7], [-520, -345, -3.0]] as const) {
      expect(at(after, x, z)).toBeGreaterThan(lidar - 1.5);
      expect(at(after, x, z)).toBeLessThan(lidar + 1.5);
      expect(at(after, x, z) - at(before, x, z)).toBeGreaterThan(8);
    }
    // The NS freight's open cut and the trench between the GWCC halls keep the measured bed.
    expect(at(after, -566, -275)).toBeCloseTo(at(before, -566, -275), 1);
    expect(at(after, -570, -600)).toBeCloseTo(at(before, -570, -600), 1);
    for (let i = 0; i < after.length; i++) expect(after[i] >= before[i]).toBe(true);
  });

  // The scan's surface includes roofs. Taken as deck, the Russell Federal Building's raised the
  // ground 106 m, up through the courthouse (2026-12-01). The plaza streets stand about 0-3 m on the
  // scene's datum (NAVD88 323.8 m); nothing the fixture raises may pass 8.
  it('raises no node and no wall above the highest deck', () => {
    const { rows, walls } = fixture as unknown as { rows: [number, number, number[]][]; walls: number[][][] };
    expect(Math.max(...rows.flatMap(r => r[2])) / 10 - 323.8).toBeLessThanOrEqual(8);
    expect(Math.max(...walls.flatMap(w => w.map(v => v[2])))).toBeLessThanOrEqual(8);
  });

  it('ships switched off', () => expect(shipped).toBe(false));

  // Off is what ships: nothing of the deck may reach the board, or its walls stand on bare ground.
  it.skipIf(!staged)('leaves the board alone while it is switched off', () => {
    lostDeck.on = false;
    try {
      const bytes = Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer;
      const bare = new Int16Array(bytes.slice(0));
      expect(new Int16Array(lostDeckGround(manifest, bytes))).toEqual(bare);
      expect(lostDeckWalls(manifest)).toEqual({ yields: [], walls: [] });
      expect(lostDeckNodeSet(manifest).size).toBe(0);
      expect(coveredPlans(() => 0)).toEqual([]);
    } finally { lostDeck.on = true; }
  });

  it('is a no-op on another grid', () => {
    const bytes = new Int16Array([1, 2, 3]).buffer;
    expect(new Int16Array(lostDeckGround({ sha256: 'other', stepM: 5, cols: 3, scaleM: 0.1, noData: -32768 } as never, bytes))).toEqual(new Int16Array([1, 2, 3]));
  });

  it('walls a track cut only where the raised deck stands over it', () => {
    const rail = [{ kind: 'ground', cls: 'standard_gauge', pts: [[0, 0], [40, 0]] as [number, number][] }];
    const deep = deckCutWalls(rail, (x, z) => (Math.abs(z) > 5 ? -2 : -10), () => true);
    expect(deep.walls.length).toBeGreaterThan(10);
    // The cut lowers the corridor below the bed; a graded strip keeps the deck flat to each wall top.
    expect(deep.yields.filter(y => !y.grade).every(y => y.floor(0, 0) < -10)).toBe(true);
    expect(deep.yields.filter(y => y.grade).every(y => Math.abs(y.floor(0, 0) + 2) < 0.01)).toBe(true);
    // A track with another beside it gets no wall on that side: the outer track carries it.
    const pair = [rail[0], { kind: 'ground', cls: 'standard_gauge', pts: [[0, 4.3], [40, 4.3]] as [number, number][] }];
    const twin = deckCutWalls(pair, (x, z) => (z > 10 || z < -6 ? -2 : -10), () => true);
    expect(twin.walls.every(w => w.a[1] > 10 || w.a[1] < -6)).toBe(true);
    expect(twin.walls.length).toBeGreaterThan(10);
    expect(deckCutWalls(rail, (x, z) => (Math.abs(z) > 5 ? -2 : -10), () => false).walls).toHaveLength(0);
    expect(deckCutWalls(rail, () => -10, () => true).walls).toHaveLength(0);
  });

  type W = [number, number, number, number, number, number];
  const walls = (fixture as unknown as { walls: W[][] }).walls;

  it('retains the deck with walls where its edge is sheer: over 6 m of drop, a smooth line, the low side known', () => {
    expect(walls.length).toBeGreaterThan(10);
    for (const run of walls) {
      expect(run.length).toBeGreaterThanOrEqual(2);
      for (const [, , top, foot, nx, nz] of run) {
        expect(top - foot).toBeGreaterThan(3); // 6 m at the node; the line's heights are smoothed (and capped beside bridges)
        expect(Math.hypot(nx, nz)).toBeCloseTo(1, 2);
      }
      // A smooth contour (simplified to 0.35 m), not the grid's 5 m staircase: no hairpin (a turn over 120°).
      for (let i = 2; i < run.length; i++) {
        const u = [run[i - 1][0] - run[i - 2][0], run[i - 1][1] - run[i - 2][1]], v = [run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]];
        expect((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)).toBeGreaterThan(-0.5);
      }
    }
  });

  it('leaves each portal opening clear: no wall across the track at a mouth', () => {
    const mouths = (spans as unknown as { pts: [number, number][] }[]).flatMap(sp => [sp.pts[0], sp.pts[sp.pts.length - 1]]);
    for (const run of walls) for (const [x, z] of run)
      for (const [mx, mz] of mouths) expect(Math.hypot(x - mx, z - mz), `wall at ${x},${z}`).toBeGreaterThan(6);
  });

  it.skipIf(!staged)('stands its walls only on the grid it was made for', () => {
    expect(lostDeckWalls(manifest).walls.length).toBeGreaterThan(40);
    expect(lostDeckWalls({ sha256: 'other', stepM: 5 }).walls).toHaveLength(0);
  });

  it('splits the service way off Andrew Young at the wall (it does not drape down it)', () => {
    const way = { cls: 'service', pts: [[-703.64, -450.99], [-751.62, -450.31]] as [number, number][] };
    const pieces = clipAtWalls([way]);
    expect(pieces).toHaveLength(2);
    const gap = [pieces[0].pts[pieces[0].pts.length - 1][0], pieces[1].pts[0][0]];
    expect(Math.min(...gap)).toBeGreaterThan(-730);
    expect(Math.max(...gap)).toBeLessThan(-715);
    expect(clipAtWalls([{ pts: [[0, 0], [10, 0]] as [number, number][] }])).toHaveLength(1);
  });

  // The lidar cannot tell a deck on the ground from a viaduct over the rail gulch, so the raise is
  // bounded by hand (2026-12-01): outside the precinct the ground is bare and the streets stand on
  // piers. Before, it stood in banks and lumps under them.
  it.skipIf(!staged)('leaves the ground bare under the viaducts and the Gulch garage', () => {
    const bytes = Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer;
    const before = new Int16Array(bytes.slice(0));
    const after = new Int16Array(lostDeckGround(manifest, bytes));
    const b = manifest.bounds;
    const node = (x: number, z: number) => Math.round((z - b.minZ) / 5) * manifest.cols + Math.round((x - b.minX) / 5);
    // Martin Luther King Jr. Drive's viaduct, the rail yard, the courthouse, the street south of the
    // arena, the Gulch garage (the coordinator's and Sam's sites).
    for (const [x, z] of [[-715, -55], [-660, -70], [-475, 95], [-455, -50], [-385, 30], [-410, -230], [-330, -255]] as const)
      for (let dx = -10; dx <= 10; dx += 5) for (let dz = -10; dz <= 10; dz += 5) {
        const i = node(x + dx, z + dz);
        expect(after[i], `${x + dx},${z + dz}`).toBe(before[i]);
      }
    // ...and the street over the CSX portal by the Omni stands on the deck.
    const i = node(-290, -355);
    expect((after[i] - before[i]) * manifest.scaleM).toBeGreaterThan(6);
  });

  it('mitres a cut wall round a bend: neighbouring flat-deck strips share their edges (no saw-tooth)', () => {
    // A track bending 20 degrees at x = 40, deck 8 m above the bed on its left.
    const bend = [{ kind: 'ground', cls: 'standard_gauge', pts: [[0, 0], [40, 0], [80, 14.6]] as [number, number][] }];
    const cut = deckCutWalls(bend, (x, z) => { const along = z - (x > 40 ? (x - 40) * 0.364 : 0); return along > 7 ? -2 : -10; }, () => true);
    // The flat rings next to the wall (each strip is a flat ring and a blend ring beyond).
    const strips = cut.yields.filter(y => y.grade && Math.hypot(y.ring[2][0] - y.ring[1][0], y.ring[2][1] - y.ring[1][1]) < 7).map(y => y.ring);
    expect(strips.length).toBeGreaterThan(10);
    // One unbroken stretch on the deck side: each strip starts, near and far, where the previous one
    // ended, through the bend at x = 40 too (square pieces left a wedge and an overlap there).
    for (let i = 1; i < strips.length; i++) {
      const [, prevQ, prevQFar] = strips[i - 1], [nextP, , , nextPFar] = strips[i];
      expect(Math.hypot(prevQ[0] - nextP[0], prevQ[1] - nextP[1]), `near ${i}`).toBeLessThan(1e-6);
      expect(Math.hypot(prevQFar[0] - nextPFar[0], prevQFar[1] - nextPFar[1]), `far ${i}`).toBeLessThan(1e-6);
    }
  });
});
