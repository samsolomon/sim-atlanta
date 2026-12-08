/**
 * Tile spike (throwaway, docs/scaling-plan-v3.md §6 increment 0): the pack format.
 *
 * A pack is one file: u32 header length, a JSON header, then 4-byte-aligned blobs. Each draw keeps
 * the attribute types City built (Int16 positions stay Int16), so a pack costs what the board did.
 */
import type * as THREE from 'three';

export const LEAF = 800;
/** #435's lattice: today's board edges sit on it. */
export const ANCHOR_X = -1000, ANCHOR_Z = -5700;
/** The root (51.2 km, 64 leaves) and the square (35.2 km, 44 leaves) inside it, 16 leaves in. */
export const ROOT_LEAVES = 64, SQUARE_LEAVES = 44, SQUARE_OFFSET = 16;
export const ROOT_X = ANCHOR_X - 21 * LEAF - SQUARE_OFFSET * LEAF; // −30,600
export const ROOT_Z = ANCHOR_Z - 17 * LEAF - SQUARE_OFFSET * LEAF; // −32,100
export const SQUARE_X0 = ROOT_X + SQUARE_OFFSET * LEAF, SQUARE_Z0 = ROOT_Z + SQUARE_OFFSET * LEAF;
export const SQUARE_SIDE = SQUARE_LEAVES * LEAF;

/** A leaf's lattice index (relative to the root) for a scene point. */
export const leafOf = (x: number, z: number): [number, number] => [Math.floor((x - ROOT_X) / LEAF), Math.floor((z - ROOT_Z) / LEAF)];
export const leafOrigin = (i: number, j: number): [number, number] => [ROOT_X + i * LEAF, ROOT_Z + j * LEAF];

export type ArrayName = 'Float32' | 'Int16' | 'Uint16' | 'Int8' | 'Uint8' | 'Uint32' | 'Int32';
export interface BlobRef { off: number; len: number }
export interface AttrSpec { type: ArrayName; size: number; norm: boolean; blob: BlobRef }
export interface DrawSpec {
  /** Material signature (sig()), looked up in the page's kit. */
  mat: string;
  /** The perf category of the draw's owner. */
  cat: string;
  /** 'ground': the area's painted ground, drawn with the tile's own ground map. */
  role?: 'ground';
  /** Street pack: drawn only within the street range (limbs, furniture, small landscape). */
  street?: boolean;
  /** Local → tile-local matrix (column-major). */
  matrix: number[];
  attrs: Record<string, AttrSpec>;
  index?: { type: ArrayName; blob: BlobRef };
  /** Instanced: base geometry above, per-instance matrices (and colours). */
  inst?: { count: number; matrix: BlobRef; color?: BlobRef };
  tris: number;
  bytes: number;
  /** Facade glow ranges on this draw's vertices (start, end pairs) and their light. */
  glow?: { ranges: number[]; rgb: number[] };
  /** Draws with the area's night light map: the tile's own crop replaces it. */
  lit?: boolean;
  shadow?: boolean;
  receive?: boolean;
  order?: number;
  /** Index ranges (start, count) per quarter of the tile, for handing a quarter to a child. */
  quarters?: number[];
}
export interface PackHeader {
  v: 1;
  /** What the pack holds: a leaf at level 0, or a level k form of one leaf (a chunk). */
  id: string;
  level: number;
  tier: 'low' | 'high';
  draws: DrawSpec[];
  /** The ground map, as an encoded image covering the leaf. */
  map?: { blob: BlobRef; mime: string; px: number };
  /** The night light map crop over the leaf (row 0 at the leaf's north edge). */
  lm?: { blob: BlobRef; mime: string; px: number };
  /** Height range for bounds. */
  y: [number, number];
  /** 0b: a pre-merged tile's per-leaf maps, or a spliced leaf's halves (clip: x0, z0, x1, z1 in the image's leaf), (ground 'map' and light 'lm'), each placed at dx, dz in the tile. */
  maps?: { blob: BlobRef; mime: string; px: number; dx: number; dz: number; kind: 'map' | 'lm'; clip?: [number, number, number, number] }[];
}

export const ARRAYS = {
  Float32: Float32Array, Int16: Int16Array, Uint16: Uint16Array, Int8: Int8Array, Uint8: Uint8Array, Uint32: Uint32Array, Int32: Int32Array,
} as const;
export function arrayName(a: ArrayLike<number>): ArrayName {
  for (const [k, C] of Object.entries(ARRAYS)) if (a instanceof C) return k as ArrayName;
  throw new Error('unsupported array ' + Object.prototype.toString.call(a));
}

export class PackWriter {
  private parts: Uint8Array[] = [];
  private size = 0;
  blob(a: ArrayBufferView): BlobRef {
    const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    const off = this.size;
    this.parts.push(u.slice());
    this.size += u.byteLength;
    const pad = (4 - (this.size % 4)) % 4;
    if (pad) { this.parts.push(new Uint8Array(pad)); this.size += pad; }
    return { off, len: u.byteLength };
  }
  finish(header: PackHeader): Uint8Array {
    const json = new TextEncoder().encode(JSON.stringify(header));
    const pad = (4 - ((4 + json.byteLength) % 4)) % 4;
    const out = new Uint8Array(4 + json.byteLength + pad + this.size);
    new DataView(out.buffer).setUint32(0, json.byteLength + pad, true);
    out.set(json, 4);
    out.fill(32, 4 + json.byteLength, 4 + json.byteLength + pad);
    let o = 4 + json.byteLength + pad;
    for (const p of this.parts) { out.set(p, o); o += p.byteLength; }
    return out;
  }
}

export function readPack(buf: ArrayBuffer): { header: PackHeader; body: ArrayBuffer; bodyOff: number } {
  const n = new DataView(buf).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as PackHeader;
  return { header, body: buf, bodyOff: 4 + n };
}

const hash = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(16); };

/**
 * A material's signature: two materials with the same one draw the same (same program, same
 * parameters). The tile runtime looks packs' materials up by it.
 */
export function sig(m: THREE.Material, o: { noMap?: boolean; prog?: string } = {}): string {
  const a = m as THREE.Material & Record<string, unknown> & { color?: THREE.Color; emissive?: THREE.Color; map?: THREE.Texture | null };
  const tex = (t: THREE.Texture | null | undefined) => {
    if (!t) return '';
    const im = t.image as { width?: number; height?: number } | undefined;
    return `${t.name}:${im?.width ?? 0}x${im?.height ?? 0}`;
  };
  return [
    m.type, o.prog ? 'gl:' + o.prog : m.customProgramCacheKey?.() ?? '', o.prog ? '' : m.onBeforeCompile ? hash(m.onBeforeCompile.toString()) : '',
    m.vertexColors ? 'vc' : '', m.side, m.transparent ? 't' : '', m.alphaTest, a.flatShading ? 'f' : '',
    a.color?.getHexString?.() ?? '', a.emissive?.getHexString?.() ?? '', o.noMap ? 'tilemap' : tex(a.map), tex(a.alphaMap as THREE.Texture), tex(a.emissiveMap as THREE.Texture),
    JSON.stringify(a.defines ?? {}), m.name, m.opacity, m.depthWrite ? 1 : 0, m.polygonOffset ? `po${m.polygonOffsetFactor},${m.polygonOffsetUnits}` : '',
    m.colorWrite ? 1 : 0, m.blending, m.clippingPlanes?.length ?? 0,
  ].join('|');
}

/**
 * The signature keyed by the material's compiled GLSL (its #define lines dropped, which vary with
 * the mesh: instancing, lights) instead of its JavaScript source, which minifying changes: the
 * same in dev and production builds. Null until the material has been drawn once.
 */
export function glSig(m: THREE.Material, renderer: THREE.WebGLRenderer, o: { noMap?: boolean } = {}): string | null {
  const p = (renderer.properties.get(m) as { currentProgram?: { program?: WebGLProgram } }).currentProgram;
  if (!p?.program) return null;
  const gl = renderer.getContext();
  const shaders = gl.getAttachedShaders(p.program) ?? [];
  const src = shaders.map(sh => (gl.getShaderSource(sh) ?? '').split('\n').filter(l => !l.startsWith('#define')).join('\n')).join('\n');
  const h = hash(src);
  const dbg = (globalThis as { __glsrc?: Record<string, string> }).__glsrc;
  if (dbg) dbg[h] = src;
  return sig(m, { ...o, prog: h });
}
