import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fixture from '../city/fixtures/lost-deck-downtown.json';
import { deckCutWalls, lostDeckGround, lostDeckNodes } from './lost-deck';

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

  it('is a no-op on another grid', () => {
    const bytes = new Int16Array([1, 2, 3]).buffer;
    expect(new Int16Array(lostDeckGround({ sha256: 'other', stepM: 5, cols: 3, scaleM: 0.1, noData: -32768 } as never, bytes))).toEqual(new Int16Array([1, 2, 3]));
  });

  it('walls a track cut only where the raised deck stands over it', () => {
    const rail = [{ kind: 'ground', cls: 'standard_gauge', pts: [[0, 0], [40, 0]] as [number, number][] }];
    const deep = deckCutWalls(rail, (x, z) => (Math.abs(z) > 5 ? -2 : -10), () => true);
    expect(deep.walls.length).toBeGreaterThan(10);
    expect(deep.yields.every(y => y.floor() < -10)).toBe(true);
    expect(deckCutWalls(rail, (x, z) => (Math.abs(z) > 5 ? -2 : -10), () => false).walls).toHaveLength(0);
    expect(deckCutWalls(rail, () => -10, () => true).walls).toHaveLength(0);
  });
});
