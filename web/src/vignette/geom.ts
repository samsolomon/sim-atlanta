/** Small geometry toolkit for the vignette: polylines, ribbons and vertex-coloured boxes merged into one mesh. */
import * as THREE from 'three';

export type P2 = [number, number];

/** `?perf&pack=off`: building geometry keeps float colours, normals and style ids (A/B runs). */
export const packOff = (() => {
  const q = new URLSearchParams(globalThis.location?.search ?? '');
  const perf = q.get('perf');
  return perf !== null && perf !== '0' && perf !== 'off' && q.get('pack') === 'off';
})();

/** `?perf&release=off`: builders keep their vertex arrays after geometry() (A/B runs). */
export const releaseOff = (() => {
  const q = new URLSearchParams(globalThis.location?.search ?? '');
  const perf = q.get('perf');
  return perf !== null && perf !== '0' && perf !== 'off' && q.get('release') === 'off';
})();
/** What a released Builder holds: empty, and frozen so a late push throws. */
const RELEASED = Object.freeze([]) as unknown as number[];

/**
 * Building vertex data in bytes (2c; 21 bytes less per vertex): colours as normalized bytes when
 * every channel lies in 0..1, normals as normalized signed bytes, the facade style id as a signed
 * byte when every id is a whole number in range. WebGL widens them back to floats, so the shader
 * program is the same, and BufferAttribute.getX() de-normalizes for code that reads them.
 * Positions stay float (they carry the facade grid and City-wide coordinates). In place.
 */
export function compactAttributes(g: THREE.BufferGeometry) {
  if (packOff) return g;
  const col = g.getAttribute('color'), sty = g.getAttribute('aStyle');
  if (col?.array instanceof Float32Array) {
    const a = col.array;
    let inRange = true;
    for (let i = 0; i < a.length && inRange; i++) if (a[i] < 0 || a[i] > 1) inRange = false;
    if (inRange) {
      const out = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i++) out[i] = Math.round(a[i] * 255);
      g.setAttribute('color', new THREE.BufferAttribute(out, col.itemSize, true));
    }
  }
  compactNormals(g);
  if (sty?.array instanceof Float32Array && (sty.array as Float32Array).every(v => Number.isInteger(v) && v >= -128 && v <= 127))
    g.setAttribute('aStyle', new THREE.BufferAttribute(Int8Array.from(sty.array as Float32Array), 1));
  return g;
}

/** Face normals for an unindexed geometry with float positions, as bytes in one pass (float under
 * `?perf&pack=off`). */
export function setByteFaceNormals(g: THREE.BufferGeometry) {
  if (packOff) g.computeVertexNormals();
  else g.setAttribute('normal', byteFaceNormals(g.getAttribute('position').array as Float32Array));
}

/** computeVertexNormals() then compactNormals() for unindexed triangles, in one pass. The froundings
 * repeat the float attribute's, so the bytes are the same. */
function byteFaceNormals(p: Float32Array) {
  const out = new Int8Array(p.length), f = Math.fround;
  for (let i = 0; i < p.length; i += 9) {
    const cbx = p[i + 6] - p[i + 3], cby = p[i + 7] - p[i + 4], cbz = p[i + 8] - p[i + 5];
    const abx = p[i] - p[i + 3], aby = p[i + 1] - p[i + 4], abz = p[i + 2] - p[i + 5];
    const x = f(cby * abz - cbz * aby), y = f(cbz * abx - cbx * abz), z = f(cbx * aby - cby * abx);
    const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    const nx = Math.round(Math.min(1, Math.max(-1, f(x * s))) * 127);
    const ny = Math.round(Math.min(1, Math.max(-1, f(y * s))) * 127);
    const nz = Math.round(Math.min(1, Math.max(-1, f(z * s))) * 127);
    for (let v = i; v < i + 9; v += 3) { out[v] = nx; out[v + 1] = ny; out[v + 2] = nz; }
  }
  return new THREE.BufferAttribute(out, 3, true);
}

/** computeVertexNormals() for unindexed triangles, bit for bit, without its per-vertex reads through
 * the attribute (they left megabytes of garbage in one build unit). */
export function setFloatFaceNormals(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position').array as Float32Array, out = new Float32Array(p.length), f = Math.fround;
  for (let i = 0; i < p.length; i += 9) {
    const cbx = p[i + 6] - p[i + 3], cby = p[i + 7] - p[i + 4], cbz = p[i + 8] - p[i + 5];
    const abx = p[i] - p[i + 3], aby = p[i + 1] - p[i + 4], abz = p[i + 2] - p[i + 5];
    const x = f(cby * abz - cbz * aby), y = f(cbz * abx - cbx * abz), z = f(cbx * aby - cby * abx);
    const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    for (let v = i; v < i + 9; v += 3) { out[v] = x * s; out[v + 1] = y * s; out[v + 2] = z * s; }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

/** The normals alone as normalized signed bytes, 9 bytes less per vertex; colours stay float. In
 * place. Flat-shaded materials light from screen derivatives and read these only to offset their
 * shadow lookups. */
export function compactNormals(g: THREE.BufferGeometry) {
  const nor = g.getAttribute('normal');
  if (packOff || !(nor?.array instanceof Float32Array)) return g;
  const a = nor.array, out = new Int8Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = Math.round(Math.min(1, Math.max(-1, a[i])) * 127);
  g.setAttribute('normal', new THREE.BufferAttribute(out, nor.itemSize, true));
  return g;
}

/** A polyline in scene metres with cumulative length, sampled by distance. */
export class Line {
  readonly cum: number[] = [0];
  constructor(readonly pts: P2[]) {
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  get length() {
    return this.cum[this.cum.length - 1];
  }
  /** Fractional vertex index for looking up attributes sampled on this polyline. */
  vertexAt(s: number) {
    const c = this.cum;
    s = Math.min(Math.max(s, 0), this.length);
    let lo = 0;
    let hi = c.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (c[m] <= s) lo = m;
      else hi = m;
    }
    const i = Math.min(lo, this.pts.length - 2);
    return i + (s - c[i]) / (c[i + 1] - c[i] || 1);
  }
  /** Point, unit direction and left normal at distance s (clamped). */
  at(s: number) {
    const vertex = this.vertexAt(s);
    const i = Math.min(Math.floor(vertex), this.pts.length - 2);
    const f = vertex - i;
    const a = this.pts[i];
    const b = this.pts[i + 1];
    const seg = this.cum[i + 1] - this.cum[i] || 1;
    const dx = (b[0] - a[0]) / seg;
    const dz = (b[1] - a[1]) / seg;
    return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, dx, dz, nx: dz, nz: -dx };
  }
  /** Same line shifted sideways by `d` metres (positive = right of travel), resampled every `step`. */
  offset(d: number, step = 3): Line {
    const out: P2[] = [];
    for (let s = 0; s <= this.length + 1e-6; s += step) {
      const p = this.at(s);
      out.push([p.x - p.nx * d, p.z - p.nz * d]);
    }
    const e = this.at(this.length);
    out.push([e.x - e.nx * d, e.z - e.nz * d]);
    return new Line(out);
  }
}

export function segDist(px: number, pz: number, a: P2, b: P2) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.min(1, Math.max(0, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}

export function pointInRing(x: number, z: number, ring: P2[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Deterministic PRNG so the diorama is the same every load. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** A number in [0, 1) fixed by the 1 m cell holding (x, z). The canopy map's crowns sit at cell
 * centres, so a coordinate can drift by under half a metre without changing its tree. */
export function cellRandom(x: number, z: number) {
  let h = 2166136261;
  for (const v of [Math.floor(x), Math.floor(z)]) {
    h = Math.imul(h ^ (v & 0xffff), 16777619);
    h = Math.imul(h ^ (v >>> 16), 16777619);
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Accumulates triangles with per-vertex colour (non-indexed, so flat shading is free).
 *
 * geometry() hands the vertices over: it copies them into the geometry's typed arrays and releases
 * `pos` and `col`. Closures keep many builders alive for as long as City runs, and these number
 * arrays held about 150 MB of heap (#765). So read `pos` and `col`, and finish drawing, before
 * geometry(); `vertices` still counts them afterwards.
 */
export class Builder {
  pos: number[] = [];
  col: number[] = [];
  private releasedVertices = 0;
  private c = new THREE.Color();
  /** Parsed colours by string or hex number. Parsing a CSS string (plus the sRGB conversion) per
   * triangle was ~0.6 s of a phone's City load; the cached floats are the ones set() produces. */
  private static parsed = new Map<string | number, [number, number, number]>();
  private use(color: THREE.ColorRepresentation) {
    if (typeof color !== 'string' && typeof color !== 'number') { this.c.set(color); return; }
    const hit = Builder.parsed.get(color);
    if (hit) { this.c.r = hit[0]; this.c.g = hit[1]; this.c.b = hit[2]; return; }
    this.c.set(color);
    if (Builder.parsed.size < 4096) Builder.parsed.set(color, [this.c.r, this.c.g, this.c.b]);
  }

  tri(a: number[], b: number[], c: number[], color: THREE.ColorRepresentation) {
    this.use(color);
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(this.c.r, this.c.g, this.c.b);
  }
  quad(a: number[], b: number[], c: number[], d: number[], color: THREE.ColorRepresentation) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }
  /** Ribbon along a polyline: y(s, x, z) gives the height; width may vary. */
  ribbon(line: Line, width: number, y: (s: number, x: number, z: number) => number, color: THREE.ColorRepresentation, step = 2, from = 0, to = line.length) {
    let prev: number[][] | null = null;
    for (let s = from; ; s = Math.min(s + step, to)) {
      const p = line.at(s);
      const h = width / 2;
      const L = [p.x + p.nx * h, 0, p.z + p.nz * h];
      const R = [p.x - p.nx * h, 0, p.z - p.nz * h];
      L[1] = y(s, L[0], L[2]);
      R[1] = y(s, R[0], R[2]);
      if (prev) this.quad(prev[0], prev[1], R, L, color);
      prev = [L, R];
      if (s >= to) break;
    }
  }
  /** Vertical wall along a polyline offset `d` to the side, from yBot(s) to yTop(s). */
  wall(line: Line, d: number, yBot: (s: number) => number, yTop: (s: number) => number, color: THREE.ColorRepresentation, step = 3, from = 0, to = line.length) {
    let prev: number[][] | null = null;
    for (let s = from; ; s = Math.min(s + step, to)) {
      const p = line.at(s);
      const x = p.x - p.nx * d;
      const z = p.z - p.nz * d;
      const cur = [
        [x, yBot(s), z],
        [x, yTop(s), z],
      ];
      if (prev) this.quad(prev[0], cur[0], cur[1], prev[1], color);
      prev = cur;
      if (s >= to) break;
    }
  }
  /** Axis-aligned box in local frame, then transformed by `m`. */
  box(w: number, h: number, l: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, m?: THREE.Matrix4) {
    const g = new THREE.BoxGeometry(w, h, l).toNonIndexed();
    g.translate(x, y, z);
    if (m) g.applyMatrix4(m);
    this.addGeometry(g, color);
  }
  addGeometry(g: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
    const gg = g.index ? g.toNonIndexed() : g;
    const p = gg.attributes.position.array;
    this.use(color);
    for (let i = 0; i < p.length; i++) this.pos.push(p[i]);
    for (let i = 0; i < p.length / 3; i++) this.col.push(this.c.r, this.c.g, this.c.b);
  }
  /** Vertices drawn, also after release. */
  get vertices() {
    return this.pos === RELEASED ? this.releasedVertices : this.pos.length / 3;
  }
  /** Drops the vertex arrays; the builder takes no more drawing. */
  release() {
    if (this.pos === RELEASED) return;
    this.releasedVertices = this.pos.length / 3;
    this.pos = this.col = RELEASED;
  }
  /** The drawn triangles as a geometry, once: the builder is released (see above). */
  /** `byteNormals` writes the face normals straight to bytes, as compactNormals would leave them,
   * without making (and dropping) the float array first. */
  geometry({ byteNormals = false } = {}) {
    if (this.pos === RELEASED) throw new Error('Builder.geometry(): the vertices are already released');
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (byteNormals) setByteFaceNormals(g);
    else setFloatFaceNormals(g);
    if (!releaseOff) this.release();
    return g;
  }
}

/**
 * Faceted transverse sections with individually coloured longitudinal panels. Local +z is forward.
 * Both end caps take `capColor` (the second panel's colour by default).
 */
export function loft(b: Builder, rings: number[][][], colors: string[], capRear = true, capFront = true, capColor = colors[1]) {
  const last = rings[rings.length - 1];
  for (let i = 1; i < last.length - 1; i++) {
    if (capFront) b.tri(last[0], last[i], last[i + 1], capColor);
    if (capRear) b.tri(rings[0][0], rings[0][i + 1], rings[0][i], capColor);
  }
  for (let k = 1; k < rings.length; k++) {
    const a = rings[k - 1],
      c = rings[k];
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      b.quad(a[i], a[j], c[j], c[i], colors[i]);
    }
  }
}
