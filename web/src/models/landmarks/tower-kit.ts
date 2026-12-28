import { BufferAttribute, BufferGeometry, BoxGeometry, Group, Mesh } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { compactAttributes, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Shared parts for the Buckhead condominium towers. Each part draws into one tower's shell, so a
 * tower is still two draws (body and lit panes) however many parts it uses. Plans are metres east
 * and south of the tower's centre, wound clockwise seen from above (the building on the left).
 */
export type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;
export type Tower = ReturnType<typeof towerShell>;

export function towerShell(id: string, name: string, plan: P2[], seed: number) {
  const site: VBuilding = { id, h: null, floors: null, rings: [plan] };
  const shell = localLandmarkShell([site], site, name, [0, 0], [1, 0], [], 0, 0)!;
  return { ...shell, random: rng(seed) };
}

/** Finishes a tower and stores its colours and normals as bytes (no visible change, half the size). */
export function finishTower(t: Tower, light: string, intensity: number) {
  const model = t.finish(light, intensity);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

/** An axis-aligned rectangle with its corners cut at 45 degrees. */
export function chamfered(w: number, d: number, c: number, cx = 0, cz = 0): P2[] {
  const x = w / 2, z = d / 2;
  const ring: P2[] = [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]];
  return ring.map(([px, pz]) => [px + cx, pz + cz]);
}

export const edges = (plan: P2[]): [P2, P2][] => plan.map((a, i) => [a, plan[(i + 1) % plan.length]]);

/** The point at fraction `s` along a face, `y` high and `out` metres outside the wall. */
export function faceAt([a, b]: [P2, P2], s: number, y: number, out = 0): number[] {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  return [a[0] + dx * s + dz / length * out, y, a[1] + dz * s - dx / length * out];
}
export const span = ([a, b]: [P2, P2]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** A flat rectangle on a face, between fractions s0..s1 and heights lo..hi. */
export function patch(t: Tower, face: [P2, P2], s0: number, s1: number, lo: number, hi: number, out: number, color: string, lit = false) {
  (lit ? t.lights : t.body).quad(faceAt(face, s0, lo, out), faceAt(face, s0, hi, out), faceAt(face, s1, hi, out), faceAt(face, s1, lo, out), color);
}

/** Tall window strips: `count` columns, each `fill` of its bay wide. */
export function strips(t: Tower, face: [P2, P2], lo: number, hi: number, count: number, fill: number, color: string, out = .05) {
  for (let i = 0; i < count; i++) patch(t, face, (i + (1 - fill) / 2) / count, (i + (1 + fill) / 2) / count, lo, hi, out, color);
}

/** Horizontal floor lines right round a plan, every `step` metres from lo. */
export function bands(t: Tower, plan: P2[], lo: number, hi: number, step: number, thick: number, color: string, out = .12) {
  for (const face of edges(plan)) {
    for (let y = lo; y <= hi - thick / 2; y += step) patch(t, face, 0, 1, y, y + thick, out, color);
  }
}

/**
 * Only the lit panes, placed on the same cells as the strips, in the glass colour, so by day they
 * read as the windows they cover and at night they glow. Unlit panes cost nothing.
 */
export function lit(t: Tower, face: [P2, P2], lo: number, hi: number, cols: number, rows: number, fill: number, color: string, occupancy: number) {
  const floor = (hi - lo) / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (t.random() >= occupancy) continue;
      patch(t, face, (col + (1 - fill) / 2) / cols, (col + (1 + fill) / 2) / cols,
        lo + floor * (row + .28), lo + floor * (row + .84), .08, color, true);
    }
  }
}

/** A run of balcony slabs on part of a face: the slab nose and its top, one per `step`. */
export function balconies(t: Tower, face: [P2, P2], s0: number, s1: number, lo: number, hi: number, step: number, depth: number, color: string, thick = .32) {
  for (let y = lo; y < hi; y += step) {
    patch(t, face, s0, s1, y, y + thick, depth, color);
    t.body.quad(faceAt(face, s0, y + thick, 0), faceAt(face, s1, y + thick, 0), faceAt(face, s1, y + thick, depth), faceAt(face, s0, y + thick, depth), color);
  }
}

/**
 * The part of a wall between `base` and a straight sloping top (`top0` at s = 0, `top1` at s = 1):
 * horizontal floor lines and upright bays, both cut off at the slope.
 */
export function underSlope(t: Tower, face: [P2, P2], base: number, top0: number, top1: number,
  lines: { ys: number[]; thick: number; color: string; out: number },
  bays: { spans: [number, number][]; color: string; out: number }) {
  const top = (s: number) => top0 + (top1 - top0) * s;
  for (const y of lines.ys) {
    const need = y + lines.thick;
    const cross = top1 === top0 ? 0 : Math.max(0, Math.min(1, (need - top0) / (top1 - top0)));
    const s0 = top0 >= need ? 0 : cross, s1 = top1 >= need ? 1 : cross;
    if (s1 - s0 > .02) patch(t, face, s0, s1, y, need, lines.out, lines.color);
  }
  for (const [s0, s1] of bays.spans) {
    if (Math.max(top(s0), top(s1)) <= base) continue;
    t.body.quad(faceAt(face, s0, base, bays.out), faceAt(face, s0, Math.max(base, top(s0)), bays.out),
      faceAt(face, s1, Math.max(base, top(s1)), bays.out), faceAt(face, s1, base, bays.out), bays.color);
  }
}

/** A sloped cap: each edge of `from` at `lo` joins the matching edge of `to` at `hi`. */
export function taper(t: Tower, from: P2[], to: P2[], lo: number, hi: number, wall: string, roof?: string) {
  for (let i = 0; i < from.length; i++) {
    const j = (i + 1) % from.length;
    t.body.quad([from[i][0], lo, from[i][1]], [to[i][0], hi, to[i][1]], [to[j][0], hi, to[j][1]], [from[j][0], lo, from[j][1]], wall);
  }
  if (roof) t.prism(to, hi - .05, hi, roof, roof);
}

let unitBox: BufferGeometry | null = null;
/** The far form every tower shares: one 12-triangle box, scaled and tinted per tower. */
export function farTower(name: string, color: string, width: number, depth: number, height: number) {
  if (!unitBox) {
    const box = new BoxGeometry(1, 1, 1).toNonIndexed();
    box.deleteAttribute('uv');
    box.translate(0, .5, 0);
    box.setAttribute('color', new BufferAttribute(new Float32Array(box.getAttribute('position').count * 3).fill(1), 3));
    unitBox = compactAttributes(box);
  }
  const material = new StaticLandmarkMaterial();
  material.color.set(color);
  const mesh = new Mesh(unitBox, material);
  mesh.scale.set(width, height, depth);
  const group = new Group();
  group.name = `${name} (far)`;
  group.add(mesh);
  return group;
}

/** A plan turned `degrees` clockwise (seen from above) about the tower centre. */
export function turned(plan: P2[], degrees: number): P2[] {
  const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180);
  return plan.map(([x, z]) => [x * c - z * s, x * s + z * c]);
}
export const rectangle = (x0: number, z0: number, x1: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
