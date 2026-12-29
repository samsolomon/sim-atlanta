/** Structural evidence is provided by the caller. Coordinates and width are scene metres. */
export interface OpenSlot {
  start: readonly [x: number, bedY: number, z: number];
  end: readonly [x: number, bedY: number, z: number];
  halfWidthM: number;
  /** Exact convex mouth strip when its two road sections have different orientations. */
  footprint?: readonly (readonly [number, number])[];
  /** Cut stops at this height above the slot bed inside a covered structure. */
  cutHeightM?: number;
  crossAxis?: readonly [number, number];
}

type Plane = (x: number, y: number, z: number) => number;

export function slotPlanes({ start, end, halfWidthM, crossAxis, footprint, cutHeightM }: OpenSlot) {
  const [x, y, z] = start;
  const dx = end[0] - x, dy = end[1] - y, dz = end[2] - z;
  const length = Math.hypot(dx, dz);
  if (![...start, ...end, halfWidthM].every(Number.isFinite) || !length || halfWidthM <= 0) {
    throw new Error('Invalid open-slot segment');
  }
  const [vx, vz] = crossAxis ?? [dz / length, -dx / length];
  const determinant = dx * vz - dz * vx;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-9 || Math.abs(Math.hypot(vx,vz)-1) > 1e-5)
    throw new Error('Invalid open-slot cross axis');
  const along = (px: number, pz: number) => ((px - x) * vz - (pz - z) * vx) * length / determinant;
  const across = (px: number, pz: number) => (dx * (pz - z) - dz * (px - x)) / determinant;
  const planes: Plane[] = [
    (px, _y, pz) => along(px, pz), (px, _y, pz) => length - along(px, pz),
    (px, _y, pz) => halfWidthM - across(px, pz), (px, _y, pz) => halfWidthM + across(px, pz),
    (px, py, pz) => py - (y + along(px, pz) * dy / length) - 1e-6,
  ];
  if (cutHeightM !== undefined) {
    if (!(cutHeightM > 0 && Number.isFinite(cutHeightM))) throw new Error('Invalid covered slot height');
    planes.push((px, py, pz) => y + along(px, pz) * dy / length + cutHeightM - py);
  }
  if (footprint) {
    if (footprint.length !== 4 || !footprint.every(p => p.every(Number.isFinite)))
      throw new Error('Invalid portal strip footprint');
    const cx = footprint.reduce((sum,p) => sum+p[0],0)/4;
    const cz = footprint.reduce((sum,p) => sum+p[1],0)/4;
    const edges: Plane[] = footprint.map(([px,pz], i) => {
      const q = footprint[(i+1)%4], ex=q[0]-px, ez=q[1]-pz;
      const scale = Math.sign(ex*(cz-pz)-ez*(cx-px))/Math.hypot(ex,ez);
      if (!Number.isFinite(scale) || !scale) throw new Error('Degenerate portal strip');
      return (xx,_yy,zz) => scale*(ex*(zz-pz)-ez*(xx-px));
    });
    return { planes:[...planes.slice(5),...edges,planes[4]], minX:Math.min(...footprint.map(p=>p[0])),
      maxX:Math.max(...footprint.map(p=>p[0])), minZ:Math.min(...footprint.map(p=>p[1])),
      maxZ:Math.max(...footprint.map(p=>p[1])) };
  }
  const wx = halfWidthM * Math.abs(vx), wz = halfWidthM * Math.abs(vz);
  return { planes, minX: Math.min(x, end[0]) - wx, maxX: Math.max(x, end[0]) + wx,
    minZ: Math.min(z, end[2]) - wz, maxZ: Math.max(z, end[2]) + wz };
}

/** Subtract an oriented slot from one convex terrain face. All split vertices stay on
 * the original terrain plane. A slot narrower than a grid cell still has exact ends. */
export function subtractSlot(face: number[], planes: Plane[], positions: number[],
  add: (x: number, y: number, z: number) => number): number[][] {
  let inside = face;
  const kept: number[][] = [];
  for (const plane of planes) {
    const distances = inside.map(i => plane(positions[3*i], positions[3*i+1], positions[3*i+2]));
    if (distances.every(d => d <= 0)) return [face];
    if (distances.every(d => d >= 0)) continue;
    const positive: number[] = [], negative: number[] = [];
    for (let i = 0; i < inside.length; i++) {
      const j = (i + 1) % inside.length;
      const a = inside[i], b = inside[j], da = distances[i], db = distances[j];
      if (da >= 0) positive.push(a);
      if (da <= 0) negative.push(a);
      if (da * db < 0) {
        const t = da / (da - db);
        const mix = (axis: number) => positions[3*a+axis] + t * (positions[3*b+axis] - positions[3*a+axis]);
        const cut = add(mix(0), mix(1), mix(2));
        positive.push(cut);
        negative.push(cut);
      }
    }
    if (negative.length >= 3) kept.push(negative);
    inside = positive;
  }
  return kept;
}

/** One tessellation owns its scratch across yields. Faces are only borrowed
 * until the current triangle has been emitted into the index buffer. */
export class ClipScratch {
  distances = new Float64Array(32);
  // Callers consume the split immediately, copying references to the pieces
  // before splitting the next polygon.
  readonly result: { inside: number[] | null; outside: number[][] } = { inside: null, outside: [] };
  private readonly faces: number[][] = [];
  private used = 0;
  reset() { this.used = 0; }
  face() {
    const face = this.faces[this.used++] ??= [];
    // Truncating to zero discards the backing store in V8. These are short rings.
    while (face.length) face.pop();
    return face;
  }
}

/** Split one convex terrain face by a convex region: the part inside every plane
 * (distance >= 0) and the pieces outside, sharing their cut vertices. Split
 * vertices stay on the face's own plane. */
export function splitConvex(face: number[], planes: Plane[], positions: number[],
  add: (x: number, y: number, z: number) => number, scratch = new ClipScratch()): { inside: number[] | null; outside: number[][] } {
  let inside = face;
  const { outside } = scratch.result;
  while (outside.length) outside.pop();
  // A clip can grow the polygon by one corner per plane. Keep the common case
  // in the caller's scratch, with room for arbitrary polygons on overflow.
  let distances = scratch.distances;
  for (let k = 0; k < planes.length; k++) {
    const plane = planes[k];
    if (distances.length < inside.length) distances = scratch.distances = new Float64Array(inside.length + planes.length);
    let negativeOnly = true, positiveOnly = true;
    for (let j = 0; j < inside.length; j++) {
      const i = 3 * inside[j];
      const d = distances[j] = plane(positions[i], positions[i+1], positions[i+2]);
      negativeOnly &&= d <= 0;
      positiveOnly &&= d >= 0;
    }
    if (negativeOnly) {
      while (outside.length) outside.pop();
      outside.push(face);
      scratch.result.inside = null;
      return scratch.result;
    }
    if (positiveOnly) continue;
    const positive = scratch.face(), negative = scratch.face();
    for (let i = 0; i < inside.length; i++) {
      const j = (i + 1) % inside.length;
      const a = inside[i], b = inside[j], da = distances[i], db = distances[j];
      if (da >= 0) positive.push(a);
      if (da <= 0) negative.push(a);
      if (da * db < 0) {
        const t = da / (da - db);
        const u = 3*a, v = 3*b;
        const cut = add(positions[u] + t * (positions[v] - positions[u]),
          positions[u+1] + t * (positions[v+1] - positions[u+1]),
          positions[u+2] + t * (positions[v+2] - positions[u+2]));
        positive.push(cut);
        negative.push(cut);
      }
    }
    if (negative.length >= 3) outside.push(negative);
    inside = positive;
  }
  scratch.result.inside = inside.length >= 3 ? inside : null;
  return scratch.result;
}
