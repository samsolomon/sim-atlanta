import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial,
  Quaternion, Vector3,
} from 'three';
import { Builder, compactAttributes, type P2 } from '../../vignette/geom';

/** Parts shared by the Buckhead mall lab models: decks, lettering, roof boxes, stage and far massing. */
export const rect = (u0: number, v0: number, u1: number, v1: number): P2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export type Ground = (u: number, v: number) => number;

/** Bilinear ground from a grid of heights `step` metres apart, starting at (u0, v0). */
export function groundFrom(grid: number[][], u0: number, v0: number, step = 60): Ground {
  const rows = grid.length, columns = grid[0].length;
  return (u, v) => {
    const x = Math.min(columns - 1.001, Math.max(0, (u - u0) / step)), z = Math.min(rows - 1.001, Math.max(0, (v - v0) / step));
    const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j;
    return (grid[j][i] * (1 - a) + grid[j][i + 1] * a) * (1 - b) + (grid[j + 1][i] * (1 - a) + grid[j + 1][i + 1] * a) * b;
  };
}
/** Walls start below the lowest corner, so a sloping site never shows daylight under them. */
export const lowestGround = (ground: Ground, plan: P2[]) => Math.min(...plan.map(([u, v]) => ground(u, v))) - 1.2;

/** Single-stroke capitals in a 4 x 6 cell, for the building's own name over its north entrance. */
const STROKES: Record<string, number[][]> = {
  L: [[0, 6, 0, 0], [0, 0, 4, 0]], E: [[4, 6, 0, 6], [0, 6, 0, 0], [0, 0, 4, 0], [0, 3, 3, 3]],
  N: [[0, 0, 0, 6], [0, 6, 4, 0], [4, 0, 4, 6]], O: [[0, 0, 4, 0], [4, 0, 4, 6], [4, 6, 0, 6], [0, 6, 0, 0]],
  X: [[0, 0, 4, 6], [0, 6, 4, 0]], S: [[4, 6, 0, 6], [0, 6, 0, 3], [0, 3, 4, 3], [4, 3, 4, 0], [4, 0, 0, 0]],
  Q: [[0, 0, 4, 0], [4, 0, 4, 6], [4, 6, 0, 6], [0, 6, 0, 0], [2.5, 1.8, 4.5, -.4]],
  U: [[0, 6, 0, 0], [0, 0, 4, 0], [4, 0, 4, 6]], A: [[0, 0, 2, 6], [2, 6, 4, 0], [1, 2.5, 3, 2.5]],
  B: [[0, 0, 0, 6], [0, 6, 3, 6], [3, 6, 4, 4.5], [4, 4.5, 3, 3], [3, 3, 0, 3], [3, 3, 4, 1.5], [4, 1.5, 3, 0], [3, 0, 0, 0]],
  R: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 3], [4, 3, 0, 3], [1.5, 3, 4, 0]],
};
export function lettering(body: Builder, text: string, centre: number, y: number, v: number, colour: string,
  /** Maps a point on the flat sign to the world; by default the sign lies on a wall facing -v. */
  place: (along: number, y: number) => number[] = (along, up) => [along, up, v], scale = .34) {
  const advance = 5.6 * scale, width = text.length * advance - 1.6 * scale;
  let cursor = centre + width / 2; // Read from the north, so the text runs from +u to -u.
  for (const ch of text) {
    for (const [x0, y0, x1, y1] of STROKES[ch] ?? []) {
      const a = [cursor - x0 * scale, y + y0 * scale], b = [cursor - x1 * scale, y + y1 * scale];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]), w = scale / 2;
      const nx = -(b[1] - a[1]) / length * w, ny = (b[0] - a[0]) / length * w;
      body.quad(place(a[0] + nx, a[1] + ny), place(b[0] + nx, b[1] + ny), place(b[0] - nx, b[1] - ny),
        place(a[0] - nx, a[1] - ny), colour);
    }
    cursor -= advance;
  }
}

/** Slab edges over dark voids, then the pale parking deck on top. */
export function deck(body: Builder, lights: Builder, ground: Ground, plan: P2[], top: number) {
  const base = lowestGround(ground, plan);
  const [u0, v0] = plan[0], [u1, v1] = plan[2];
  const ring = (lo: number, hi: number, colour: string, out: number, batch = body) => {
    const p = rect(u0 - out, v0 - out, u1 + out, v1 + out);
    for (let i = 0; i < 4; i++) {
      const [a, b] = p[i], [c, d] = p[(i + 1) % 4];
      batch.quad([a, lo, b], [a, hi, b], [c, hi, d], [c, lo, d], colour);
    }
  };
  ring(base, top, '#3d4042', 0);
  for (let y = top - .55; y > base + 1; y -= 3.1) {
    ring(y, y + .9, '#aeaa9e', .12);
    ring(y - .5, y - .15, '#8c9090', .03, lights); // the lit ceiling seen through each open level
  }
  ring(top - .1, top + 1, '#bab6aa', .2);
  body.quad([u0, top, v0], [u0, top, v1], [u1, top, v1], [u1, top, v0], '#9b9890');
  // Worn drive aisles run across the deck between the rows of bays.
  for (let v = v0 + 10; v < v1 - 6; v += 17) {
    body.quad([u0 + 4, top + .03, v], [u0 + 4, top + .03, v + 6], [u1 - 4, top + .03, v + 6], [u1 - 4, top + .03, v], '#87847d');
  }
}

export type Placed = { u: number; y: number; v: number; size: [number, number, number]; colour: string };

/** Every small fitting on a site is one instanced five-sided box. */
export function boxInstances(name: string, list: Placed[]) {
  // BoxGeometry order is +x, -x, +y, -y, +z, -z; the underside is never seen.
  const box = new BoxGeometry(1, 1, 1).toNonIndexed();
  const positions = Array.from(box.getAttribute('position').array);
  positions.splice(3 * 18, 3 * 18);
  box.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  compactAttributes(geometry);
  const mesh = new InstancedMesh(geometry, new MeshLambertMaterial(), list.length);
  const matrix = new Matrix4(), rotation = new Quaternion(), colour = new Color();
  list.forEach((p, i) => {
    matrix.compose(new Vector3(p.u, p.y, p.v), rotation, new Vector3(...p.size));
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, colour.set(p.colour));
  });
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Lab stage only: the sloping site, so walls and deck levels meet ground. Not part of a model. */
export function labStage(ground: Ground, halfU: number, halfV: number) {
  const b = new Builder();
  for (let v = -halfV; v < halfV; v += 30) for (let u = -halfU; u < halfU; u += 30) {
    const at = (x: number, z: number) => [x, ground(x, z) - .05, z];
    b.quad(at(u, v), at(u, v + 30), at(u + 30, v + 30), at(u + 30, v), '#77797a');
  }
  const mesh = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'Lab stage ground';
  mesh.userData.labOnly = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Distant massing: one open-bottomed box per [u0, v0, u1, v1, top, roof]. */
export function massing(ground: Ground, boxes: [number, number, number, number, number, string][], wall: string) {
  const body = new Builder();
  for (const [u0, v0, u1, v1, top, roof] of boxes) {
    const plan = rect(u0, v0, u1, v1), base = lowestGround(ground, plan);
    for (let i = 0; i < 4; i++) {
      const [a, b] = plan[i], [c, d] = plan[(i + 1) % 4];
      body.quad([a, base, b], [a, top, b], [c, top, d], [c, base, d], wall);
    }
    body.quad([u0, top, v0], [u0, top, v1], [u1, top, v1], [u1, top, v0], roof);
  }
  return body;
}
