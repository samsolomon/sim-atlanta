import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { allowOpenOnApproachFill, APPROACH_FILL_BLIND_SPOT } from './open-exemptions';
import { roadLint, TREAD_COLORS, type LintBoard } from './road-lint';

function deck(x0: number, x1: number, z0: number, z1: number, y: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([[x0, y, z0], [x0, y, z1], [x1, y, z1], [x0, y, z0], [x1, y, z1], [x1, y, z0]].flat(), 3));
  const c = new THREE.Color(TREAD_COLORS.road[0]);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [c.r, c.g, c.b]).flat(), 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  m.name = 'Decks and embedded rails';
  const scene = new THREE.Group();
  scene.add(m);
  return scene;
}
// Terrain 9 m under the deck, so it is elevated and its bare edges read as open.
const board: LintBoard = { id: 'test', bounds: { minX: 400, maxX: 700, minZ: 500, maxZ: 700 }, terrainAt: () => -20, terrain: [] };
const open = (scene: THREE.Object3D, allowOpen?: typeof allowOpenOnApproachFill) => roadLint(scene, [board], { allowOpen }).boards.test.openM;

describe('open-edge exemption for the MLK deck edge on the approach fill', () => {
  it('names exactly three cells, so it cannot grow quietly', () => {
    expect(APPROACH_FILL_BLIND_SPOT).toEqual([[547, 604], [548, 603], [549, 603]]);
  });

  it('removes open edge only at those cells, at the MLK deck height', () => {
    // A deck whose south edge runs along z = 602.6 across the listed cells.
    const at = deck(540, 560, 602.6, 612, -10.46);
    const raw = open(at), exempt = open(at, allowOpenOnApproachFill);
    expect(raw).toBeGreaterThan(40);
    expect(raw - exempt).toBeGreaterThanOrEqual(1);
    expect(raw - exempt).toBeLessThanOrEqual(6); // the 3 cells, 1-2 open sides each
    // The same deck 20 m east, or 3 m higher, is not exempt.
    expect(open(deck(560, 580, 602.6, 612, -10.46), allowOpenOnApproachFill)).toBe(open(deck(560, 580, 602.6, 612, -10.46)));
    expect(open(deck(540, 560, 602.6, 612, -7.4), allowOpenOnApproachFill)).toBe(open(deck(540, 560, 602.6, 612, -7.4)));
  });
});
