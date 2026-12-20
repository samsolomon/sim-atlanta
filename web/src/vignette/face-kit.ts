import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Face kit for road-vehicle meshes (road-semi.ts, road-pickup.ts). Metres, +z forward, y up.
 * Every face is turned to point away from an interior point: a loose panel names one, and a skin
 * uses the centroid of the rings either side. Hand-built faces then need no per-face winding flags.
 */
export type V = number[];
export type Face = { points: V[]; color: string; smooth?: string };

const sub = (a: V, b: V) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const centroid = (pts: V[]) => [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length);
/** Newell normal, unnormalised; zero for a degenerate face. */
function newell(pts: V[]) {
  const n = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
}

export function faceKit() {
  const faces: Face[] = [];
  function panel(points: V[], color: string, away: V, smooth?: string) {
    const n = newell(points);
    if (Math.hypot(n[0], n[1], n[2]) < 1e-10) return;
    const d = sub(centroid(points), away);
    faces.push({ points: n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0 ? points.slice().reverse() : points, color, smooth });
  }
  function skin(rings: V[][], color: string, closed = true) {
    const c = rings.map(centroid);
    if (closed) {
      panel(rings[0], color, c[1]);
      panel(rings[rings.length - 1], color, c[c.length - 2]);
    }
    for (let i = 1; i < rings.length; i++) {
      const mid = c[i - 1].map((v, j) => (v + c[i][j]) / 2);
      for (let j = 0; j < rings[i].length; j++) {
        const k = (j + 1) % rings[i].length;
        panel([rings[i - 1][j], rings[i - 1][k], rings[i][k], rings[i][j]], color, mid);
      }
    }
  }
  function box(x: number, y: number, z: number, w: number, h: number, l: number, color: string) {
    skin(
      [-1, 1].map((s) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (a * w) / 2, y + (b * h) / 2, z + (s * l) / 2])),
      color,
    );
  }
  function round(x: number, y: number, z: number, axis: 'x' | 'y' | 'z', levels: number[][], color: string, n = 12) {
    skin(
      levels.map(([d, r]) =>
        Array.from({ length: n }, (_, j) => {
          const a = r * Math.cos((j * 2 * Math.PI) / n),
            b = r * Math.sin((j * 2 * Math.PI) / n);
          return axis === 'x' ? [x + d, y + a, z + b] : axis === 'y' ? [x + a, y + d, z + b] : [x + a, y + b, z + d];
        }),
      ),
      color,
    );
  }
  /** A flat lamp facing forward ('z'), backward ('-z') or away from the centre line ('x'). */
  function lamp(x: number, y: number, z: number, w: number, h: number, axis: 'x' | 'z' | '-z', color: string) {
    const pts = axis === 'x'
      ? [[x, y - h / 2, z - w / 2], [x, y - h / 2, z + w / 2], [x, y + h / 2, z + w / 2], [x, y + h / 2, z - w / 2]]
      : [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]];
    panel(pts, color, axis === 'x' ? [0, y, z] : [x, y, axis === 'z' ? z - 1 : z + 1]);
  }
  return { faces, panel, skin, box, round, lamp };
}
export type FaceKit = ReturnType<typeof faceKit>;

/**
 * Pack faces into the vehicle kit's attributes (position, color, aKind), shifted by `dz` along the
 * length. `kindOf` maps a face colour to its kind; paint (kind 0) takes `paint`.
 */
/**
 * `alt`, when given, is the same faces in another colourway (same calls, same order, only colours
 * differ). It becomes `aAlt` (rgb, kind + 10), which vehicleMaterial's traffic shader swaps in for a
 * flagged instance, so two trims share one mesh and one draw.
 */
export function packFaces(faces: Face[], kindOf: (color: string) => number, paint: string, dz = 0, alt?: Face[]) {
  const positions: number[] = [],
    colors: number[] = [],
    kinds: number[] = [],
    alts: number[] = [];
  if (alt && alt.length !== faces.length) throw new Error(`packFaces: ${alt.length} alternate faces for ${faces.length}`);
  // Smooth only explicitly connected panels. Paint, glass and trim can share
  // positions on a hard seam, and ordinary kit faces retain flat normals.
  const smoothNormals = new Map<string, THREE.Vector3>();
  const smoothKey = (group: string, point: V) => `${group}:${point.join(',')}`;
  for (const { points, smooth } of faces) {
    if (!smooth) continue;
    const faceNormal = new THREE.Vector3().fromArray(newell(points)).normalize();
    for (const point of points) {
      const key = smoothKey(smooth, point);
      const sum = smoothNormals.get(key);
      if (sum) sum.add(faceNormal);
      else smoothNormals.set(key, faceNormal.clone());
    }
  }
  for (const normal of smoothNormals.values()) normal.normalize();
  const smoothVertices: [number, THREE.Vector3][] = [];
  const altTint = new THREE.Color();
  const tint = new THREE.Color();
  for (const [f, { points, color, smooth }] of faces.entries()) {
    const kind = kindOf(color);
    tint.set(kind === 0 ? paint : color);
    const altKind = alt ? kindOf(alt[f].color) : 0;
    if (alt) {
      if (alt[f].points.length !== points.length) throw new Error(`packFaces: alternate face ${f} differs in shape`);
      altTint.set(altKind === 0 ? paint : alt[f].color);
    }
    for (let i = 1; i + 1 < points.length; i++)
      for (const p of [points[0], points[i], points[i + 1]]) {
        if (smooth) smoothVertices.push([kinds.length, smoothNormals.get(smoothKey(smooth, p))!]);
        positions.push(p[0], p[1], p[2] + dz);
        colors.push(tint.r, tint.g, tint.b);
        kinds.push(kind);
        if (alt) alts.push(altTint.r, altTint.g, altTint.b, altKind + 10);
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1));
  if (alt) geometry.setAttribute('aAlt', new THREE.Float32BufferAttribute(alts, 4));
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  for (const [index, normal] of smoothVertices) normals.setXYZ(index, normal.x, normal.y, normal.z);
  return mergeVertices(geometry);
}
