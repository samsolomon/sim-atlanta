import { expect, it } from 'vitest';
import { Color, type Mesh, type MeshBasicMaterial, Vector3 } from 'three';
import { GroundGrid } from '../terrain/grid';
import type { VBuilding } from '../vignette/world';
import { createOlympia, olympiaId } from './olympia-building';

// The staged outline (downtown vignette.json) on flat ground at 318.5 m NAVD88.
const site: VBuilding = {
  id: olympiaId, h: 27.5, floors: 2, cls: 'retail', name: 'Olympia Building',
  rings: [[[180.12, -49.8], [214.9, -27.06], [235.0, -58.02], [185.25, -57.84]]],
} as VBuilding;
const grid = new GroundGrid(
  {
    version: 1, rows: 2, cols: 2, stepM: 600,
    bounds: { minX: -100, maxX: 500, minZ: -300, maxZ: 300 },
    encoding: 'signed int16 little-endian',
    vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 300 },
    scaleM: 0.1, offsetM: 0, noData: -32768, sha256: '',
  },
  new Int16Array(4).fill(3185).buffer,
);

it.each(['low', 'high'] as const)('lights the %s billboard and offices through one night-only overlay', tier => {
  const model = createOlympia([site], grid, tier)!;
  const meshes = model.group.children as Mesh[];
  // The batched body, plus the overlay: no lamp mesh, which would cost its own night draw.
  expect(meshes).toHaveLength(2);
  const glow = meshes.find(m => (m.material as MeshBasicMaterial).transparent)!;
  expect(glow).toBeDefined();
  model.setNight(0);
  expect(glow.visible).toBe(false);
  model.setNight(1);
  expect(glow.visible).toBe(true);
  expect((glow.material as MeshBasicMaterial).opacity).toBe(1);
  // A transparent double-sided material draws twice unless it is forced to one pass.
  expect((glow.material as MeshBasicMaterial).forceSinglePass).toBe(true);
  // The sign glows in its own colours: a multicolour ad on Low, the red disc and cream script on High.
  const c = glow.geometry.attributes.color, hues = new Set<number>(), hsl = { h: 0, s: 0, l: 0 };
  const colors = new Set<string>();
  for (let i = 0; i < c.count; i++) {
    const color = new Color(c.getX(i), c.getY(i), c.getZ(i));
    colors.add(color.getHexString());
    color.getHSL(hsl);
    if (hsl.s > 0.4) hues.add(Math.round(hsl.h * 12));
  }
  if (tier === 'low') expect(hues.size).toBeGreaterThanOrEqual(4);
  else {
    expect(colors.has(new Color('#ff3e32').multiplyScalar(0.82).getHexString())).toBe(true);
    expect(colors.has(new Color('#fff0d5').multiplyScalar(1.28).getHexString())).toBe(true);
  }
  // The offices glow too: lit panes add the warm white a lamp mesh would (#f7ecd8 at 0.75) on
  // the stone storey and the glass top floor, above the 4.6 m storefront band (scene y = NAVD88 − 300).
  model.group.updateMatrixWorld(true);
  const warm = new Color('#f7ecd8').multiplyScalar(0.75), p = glow.geometry.attributes.position, v = new Vector3();
  const datum = 318.5 - 300;
  let offices = 0;
  for (let i = 0; i < c.count; i++) {
    if (Math.abs(c.getX(i) - warm.r) + Math.abs(c.getY(i) - warm.g) + Math.abs(c.getZ(i) - warm.b) > 1e-3) continue;
    const y = v.fromBufferAttribute(p, i).applyMatrix4(glow.matrixWorld).y;
    if (y > datum + 5.2 && y < datum + 12) offices++;
  }
  expect(offices).toBeGreaterThan(0);
});
