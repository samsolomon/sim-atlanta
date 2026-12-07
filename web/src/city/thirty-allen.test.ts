import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import type { VBuilding } from '../vignette/world';
import { createThirtyAllen, thirtyAllenId } from './thirty-allen';

const ring: [number, number][] = [[298, -1165], [318, -1165], [318, -1145], [298, -1145]];
const parts = [
  '0420aca6-b845-3e4b-9fa0-168d85385534', '0c0440d9-4dd0-3e60-8458-23f131e5af3b',
  '687cff3f-c145-3429-ac50-7a81b6a14465', 'c4956ab1-fe72-33d8-b79f-e217241b6f85',
  'e0002309-e14c-39ae-a943-c323503e0524',
].map(id => ({ id: `overture:${id}`, rings: [ring] }));
const site = { id: thirtyAllenId, h: 60, floors: 15, rings: [ring], parts } as unknown as VBuilding;
const grid = new GroundGrid({
  version: 1, rows: 2, cols: 2, stepM: 100,
  bounds: { minX: 260, maxX: 360, minZ: -1205, maxZ: -1105 },
  encoding: 'signed int16 little-endian',
  vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 323.8 },
  scaleM: 0.1, offsetM: 0, noData: -32768, sha256: '',
}, new Int16Array(4).fill(3050).buffer);

it('replaces the five known parts, and stands aside when the footprint gains another', () => {
  expect(createThirtyAllen([site], grid)?.buildings).toEqual([]);
  const canopy = { id: 'overture:new-canopy', rings: [ring] };
  const refreshed = { ...site, parts: [...parts, canopy] } as unknown as VBuilding;
  expect(createThirtyAllen([refreshed], grid)).toBeNull();
});
