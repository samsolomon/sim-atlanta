import { existsSync, readFileSync } from 'node:fs';
import { InstancedMesh, Line3, Matrix4, Mesh, Raycaster, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { COLONY_TREE, COLONY_TREE_RADIUS, showHoliday } from '../city/holiday-lights';
import { pointInRing, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { GroundGrid } from './grid';
import { createDowntownTerrain } from './model';

const dir = new URL('../../public/data/scene/square-board/midtown-upper/', import.meta.url);
const staged = existsSync(new URL('context.json', dir));

function edgeClearance(ring: P2[], centre: Vector3) {
  const edge = new Line3(), nearest = new Vector3();
  return Math.min(...ring.map(([x, z], i) => {
    const [endX, endZ] = ring[(i + 1) % ring.length];
    edge.start.set(x, 0, z);
    edge.end.set(endX, 0, endZ);
    return edge.closestPointToPoint(centre, true, nearest).distanceTo(centre);
  }));
}

it.skipIf(!staged).each(['high', 'low'] as const)('seats the Colony Square tree on the West Retail Roof on %s', quality => {
  const ctx = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8')),
    Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const city = JSON.parse(readFileSync(new URL('context.json', dir), 'utf8'));
  const area = createDowntownTerrain(grid, city, [], { quality, bottomY: -48 });
  try {
    showHoliday(true);
    area.setSeason(358);
    area.group.updateMatrixWorld(true);

    const [x, z] = COLONY_TREE;
    // Keep the anchor on the strip visible between the towers from the wide review camera.
    expect([x, z]).toEqual([831.84, -3718.51]);
    const ray = new Raycaster(new Vector3(x, 200, z), new Vector3(0, -1, 0));
    const buildings = area.scenery.children.filter(o => o.userData.building && !o.name.startsWith('far-board'));
    const roof = ray.intersectObjects(buildings, false)[0];
    expect(roof.point.y - area.terrainAt(x, z)!).toBeGreaterThan(0.5);

    const tree = area.scenery.getObjectByName('holiday Colony Square tree') as Mesh;
    tree.geometry.computeBoundingBox();
    // The trunk extends 30 cm into its support so it has no visible gap.
    expect(tree.geometry.boundingBox!.min.y + 0.3).toBeCloseTo(roof.point.y, 2);
    expect(tree.geometry.boundingBox!.max.y - roof.point.y).toBeCloseTo(15.9, 1);

    const centre = new Vector3(x, 0, z);
    const retail = (city.buildings as VBuilding[]).find(b => b.id === 'osm:way:1414724129')!;
    const [deck, ...holes] = retail.parts!.find(p => p.id === 'podium')!.rings;
    expect(pointInRing(x, z, deck)).toBe(true);
    expect(holes.some(hole => pointInRing(x, z, hole))).toBe(false);
    const positions = tree.geometry.getAttribute('position');
    // Use the designed skirt circle and include any light vertices that extend beyond it.
    let radius = COLONY_TREE_RADIUS;
    for (let i = 0; i < positions.count; i++) {
      radius = Math.max(radius, Math.hypot(positions.getX(i) - x, positions.getZ(i) - z));
    }
    for (const ring of [deck, ...holes]) expect(edgeClearance(ring, centre) - radius).toBeGreaterThanOrEqual(0.5);

    const matrix = new Matrix4();
    let deckUnits = 0;
    for (const clutter of area.scenery.children) {
      if (!(clutter instanceof InstancedMesh) || !clutter.userData.roofClutter) continue;
      for (let i = 0; i < clutter.count; i++) {
        clutter.getMatrixAt(i, matrix);
        const base = new Vector3(0, -0.5, 0).applyMatrix4(matrix);
        if (Math.abs(base.y - roof.point.y) > 0.01) continue;
        if (pointInRing(base.x, base.z, deck)) deckUnits++;
        const footprint: P2[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => {
          const corner = new Vector3(u, -0.5, v).applyMatrix4(matrix);
          return [corner.x, corner.z];
        });
        expect(pointInRing(x, z, footprint)).toBe(false);
        expect(edgeClearance(footprint, centre) - radius).toBeGreaterThanOrEqual(0.5);
      }
    }
    expect(deckUnits).toBeGreaterThan(0);

    expect(area.holidayNote(x, z)).toBe('Colony Square Christmas tree');
    expect(area.holidayNote(x - 240, z)).toBe('Colony Square Christmas tree');
    expect(area.holidayNote(x + 251, z)).not.toBe('Colony Square Christmas tree');

    showHoliday(false);
    area.setSeason(180);
    expect(area.scenery.getObjectByName(tree.name)).toBeUndefined();
    expect(area.holidayNote(x, z)).toBeNull();
  } finally {
    showHoliday(false);
    area.dispose();
    vi.unstubAllGlobals();
  }
});
