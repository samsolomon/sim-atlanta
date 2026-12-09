/**
 * Tile spike (throwaway): decode packs and merge draws by material, so a tile costs a few draws
 * (docs/scaling-plan-v3.md §3.1 caps). Pure: runs in Node (the bake) and in the Worker.
 *
 * Merged positions are Int16, normalised, quantised to the draw's box with one uniform scale
 * (so normals need no correction); normals are Int16 (0b: Int8 shifted facade window grids, which the
 * shader places by dot(world position, a tangent from the normal): one Int8 step is ~0.45°, metres of
 * phase at city distances; NORM8=1 in the bake restores Int8). Other attributes keep their type when every
 * part agrees, else become Float32. Draws with facade glow ranges or instances aren't merged.
 */
import { ARRAYS, PackWriter, type ArrayName, type DrawSpec, type PackHeader, readPack } from './pack';

type TA = Float32Array | Int16Array | Uint16Array | Int8Array | Uint8Array | Uint32Array | Int32Array;
export interface Decoded { spec: DrawSpec; attrs: Record<string, TA>; index?: TA; inst?: { matrix: Float32Array; color?: Float32Array } }
export interface DecodedPack { header: PackHeader; draws: Decoded[]; map?: Uint8Array; lm?: Uint8Array; maps?: { bytes: Uint8Array; mime: string; px: number; dx: number; dz: number; kind: 'map' | 'lm'; clip?: [number, number, number, number] }[] }

const view = (buf: ArrayBuffer, base: number, type: ArrayName, off: number, len: number): TA => {
  const C = ARRAYS[type];
  const start = base + off;
  // Blobs are 4-aligned in the body; the body itself starts 4-aligned.
  return new C(buf, start, len / C.BYTES_PER_ELEMENT) as TA;
};

export function decode(buf: ArrayBuffer): DecodedPack {
  const { header, bodyOff } = readPack(buf);
  const draws = header.draws.map(spec => {
    const attrs: Record<string, TA> = {};
    for (const [k, a] of Object.entries(spec.attrs)) attrs[k] = view(buf, bodyOff, a.type, a.blob.off, a.blob.len);
    const index = spec.index ? view(buf, bodyOff, spec.index.type, spec.index.blob.off, spec.index.blob.len) : undefined;
    const inst = spec.inst ? { matrix: view(buf, bodyOff, 'Float32', spec.inst.matrix.off, spec.inst.matrix.len) as Float32Array, color: spec.inst.color ? view(buf, bodyOff, 'Float32', spec.inst.color.off, spec.inst.color.len) as Float32Array : undefined } : undefined;
    return { spec, attrs, index, inst };
  });
  const u8 = (b?: { blob: { off: number; len: number } }) => b ? new Uint8Array(buf, bodyOff + b.blob.off, b.blob.len) : undefined;
  return { header, draws, map: u8(header.map), lm: u8(header.lm), maps: header.maps?.map(m => ({ bytes: u8(m)!, mime: m.mime, px: m.px, dx: m.dx, dz: m.dz, kind: m.kind, clip: m.clip })) };
}

/** 0b: merged normals as Int8 (increment 0) or Int16 (default). */
const NORM8 = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.NORM8 === '1';
const DIV: Partial<Record<ArrayName, number>> = { Int16: 32767, Uint16: 65535, Int8: 127, Uint8: 255, Int32: 2147483647, Uint32: 4294967295 };
const decodeVal = (v: number, type: ArrayName, norm: boolean) => norm && DIV[type] ? Math.max(v / DIV[type]!, -1) : v;

/** 4x4 column-major helpers. */
const mul = (a: number[], b: number[]) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const translate = (x: number, y: number, z: number) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
function normalMat(m: number[]) {
  // (M⁻¹)ᵀ of the upper 3x3 = cofactor matrix / det. Rows of M: [a d g], [b e h], [c f i].
  const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
  const C00 = e * i - h * f, C01 = -(b * i - h * c), C02 = b * f - e * c;
  const C10 = -(d * i - g * f), C11 = a * i - g * c, C12 = -(a * f - d * c);
  const C20 = d * h - g * e, C21 = -(a * h - g * b), C22 = a * e - d * b;
  const det = a * C00 + d * C01 + g * C02 || 1;
  return [C00 / det, C01 / det, C02 / det, C10 / det, C11 / det, C12 / det, C20 / det, C21 / det, C22 / det];
}

export interface Part { pack: DecodedPack; dx: number; dz: number; quarter: number; dropStreet?: boolean }
export interface MergedDraw { spec: DrawSpec; attrs: Record<string, TA>; index?: TA; inst?: { matrix: Float32Array; color?: Float32Array }; quarters: number[] }

/**
 * Merge parts (each a decoded pack placed at dx, dz in the target tile's frame, in quarter q) into
 * a few draws per material. `shuffle` orders triangles randomly within each quarter, so a growing
 * draw range dissolves the tile in.
 */
export function mergeParts(parts: Part[], shuffle = true, seed = 1, side = 800, mergeInst = false): MergedDraw[] {
  const groups = new Map<string, { q: number; d: Decoded; m: number[]; dx: number; dz: number }[]>();
  const instGroups = new Map<string, { d: Decoded; list: { m: number[]; d: Decoded }[] }>();
  const out: MergedDraw[] = [];
  for (const p of parts) for (const d of p.pack.draws) {
    if (p.dropStreet && d.spec.street) continue;
    const m = mul(translate(p.dx, 0, p.dz), d.spec.matrix);
    if (mergeInst && d.inst && !d.spec.glow) {
      // 0b: instances of one base geometry merge across leaves: the leaf's placement goes into each
      // instance matrix, and the base geometry is kept once.
      const a = d.attrs.position;
      const key = [d.spec.mat, d.spec.role ?? '', d.spec.street ? 's' : '', d.spec.shadow ? 'c' : '', d.spec.receive ? 'r' : '', d.spec.order ?? 0, Object.keys(d.attrs).sort().join(','), a.length, d.index?.length ?? 0, Array.from(a.subarray(0, 24)).join(','), d.inst.color ? 'col' : ''].join('#');
      let g = instGroups.get(key);
      if (!g) instGroups.set(key, g = { d, list: [] });
      g.list.push({ m, d });
      continue;
    }
    if (d.inst || d.spec.glow || !d.index) {
      // Passthrough: its own draw, moved.
      out.push({ spec: { ...d.spec, matrix: m }, attrs: d.attrs, index: d.index, inst: d.inst, quarters: [] });
      continue;
    }
    const names = Object.keys(d.attrs).sort().map(k => k === 'position' || k === 'normal' ? k : `${k}:${d.spec.attrs[k].type}:${d.spec.attrs[k].size}:${d.spec.attrs[k].norm}`).join(',');
    const key = [d.spec.mat, d.spec.role ?? '', d.spec.street ? 's' : '', d.spec.lit ? 'l' : '', d.spec.shadow ? 'c' : '', d.spec.receive ? 'r' : '', d.spec.order ?? 0, names].join('#');
    (groups.get(key) ?? groups.set(key, []).get(key)!).push({ q: p.quarter, d, m, dx: p.dx, dz: p.dz });
  }
  for (const { d: base, list } of instGroups.values()) {
    let n = 0; for (const { d } of list) n += d.spec.inst!.count;
    const matrix = new Float32Array(n * 16), color = base.inst!.color ? new Float32Array(n * 3) : undefined;
    let o = 0;
    for (const { m, d } of list) {
      const im = d.inst!.matrix;
      for (let k = 0; k < d.spec.inst!.count; k++) {
        const w = mul(m, Array.from(im.subarray(k * 16, k * 16 + 16)));
        for (let c = 0; c < 16; c++) matrix[(o + k) * 16 + c] = w[c];
        if (color) color.set(d.inst!.color!.subarray(k * 3, k * 3 + 3), (o + k) * 3);
      }
      o += d.spec.inst!.count;
    }
    const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    out.push({ spec: { ...base.spec, matrix: ident, inst: { ...base.spec.inst!, count: n } }, attrs: base.attrs, index: base.index, inst: { matrix, color }, quarters: [] });
  }
  let rnd = seed >>> 0 || 1;
  const rand = () => { rnd ^= rnd << 13; rnd ^= rnd >>> 17; rnd ^= rnd << 5; return (rnd >>> 0) / 4294967296; };
  for (const list of groups.values()) {
    list.sort((a, b) => a.q - b.q);
    // World (tile-frame) positions, and the box.
    let nv = 0, ni = 0;
    for (const { d } of list) { nv += d.attrs.position.length / d.spec.attrs.position.size; ni += d.index!.length; }
    const P = new Float32Array(nv * 3);
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    let v0 = 0;
    for (const { d, m } of list) {
      const a = d.attrs.position, s = d.spec.attrs.position;
      const n = a.length / s.size;
      for (let i = 0; i < n; i++) {
        const x = decodeVal(a[i * s.size], s.type, s.norm), y = decodeVal(a[i * s.size + 1], s.type, s.norm), z = s.size > 2 ? decodeVal(a[i * s.size + 2], s.type, s.norm) : 0;
        const wx = m[0] * x + m[4] * y + m[8] * z + m[12], wy = m[1] * x + m[5] * y + m[9] * z + m[13], wz = m[2] * x + m[6] * y + m[10] * z + m[14];
        const o = (v0 + i) * 3; P[o] = wx; P[o + 1] = wy; P[o + 2] = wz;
        if (wx < lo[0]) lo[0] = wx; if (wy < lo[1]) lo[1] = wy; if (wz < lo[2]) lo[2] = wz;
        if (wx > hi[0]) hi[0] = wx; if (wy > hi[1]) hi[1] = wy; if (wz > hi[2]) hi[2] = wz;
      }
      v0 += n;
    }
    const c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2);
    const h = Math.max(1e-3, ...[0, 1, 2].map(k => (hi[k] - lo[k]) / 2)) * 1.0001;
    const pos = new Int16Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) pos[i] = Math.round((P[i] - c[i % 3]) / h * 32767);
    const attrs: Record<string, TA> = { position: pos };
    const first = list[0].d;
    const specAttrs: DrawSpec['attrs'] = { position: { type: 'Int16', size: 3, norm: true, blob: { off: 0, len: 0 } } };
    for (const name of Object.keys(first.attrs)) {
      if (name === 'position') continue;
      if (name === 'normal') {
        const nr = NORM8 ? new Int8Array(nv * 3) : new Int16Array(nv * 3);
        const q = NORM8 ? 127 : 32767;
        let o = 0;
        for (const { d, m } of list) {
          const a = d.attrs.normal, s = d.spec.attrs.normal, N = normalMat(m);
          const n = a.length / s.size;
          for (let i = 0; i < n; i++) {
            const x = decodeVal(a[i * s.size], s.type, s.norm), y = decodeVal(a[i * s.size + 1], s.type, s.norm), z = decodeVal(a[i * s.size + 2], s.type, s.norm);
            let nx = N[0] * x + N[1] * y + N[2] * z, ny = N[3] * x + N[4] * y + N[5] * z, nz = N[6] * x + N[7] * y + N[8] * z;
            // A zero normal (some of today's draws carry them) would light as NaN and bloom the frame white.
            const l = Math.hypot(nx, ny, nz); if (l < 1e-6) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
            nr[o++] = Math.round(nx * q); nr[o++] = Math.round(ny * q); nr[o++] = Math.round(nz * q);
          }
        }
        attrs.normal = nr;
        specAttrs.normal = { type: NORM8 ? 'Int8' : 'Int16', size: 3, norm: true, blob: { off: 0, len: 0 } };
        continue;
      }
      const s0 = first.spec.attrs[name];
      if (name === 'uv' && first.spec.role === 'ground') {
        // Leaf uv (u = x/800, v = 1 − z/800 in the leaf) to the tile's map.
        const uv = new Float32Array(nv * 2);
        let o = 0;
        for (const { d, dx, dz } of list) {
          const a = d.attrs.uv, s = d.spec.attrs.uv;
          for (let i = 0; i < a.length / s.size; i++) {
            const u = decodeVal(a[i * s.size], s.type, s.norm), v = decodeVal(a[i * s.size + 1], s.type, s.norm);
            uv[o++] = (dx + u * 800) / side; uv[o++] = 1 - (dz + (1 - v) * 800) / side;
          }
        }
        attrs.uv = uv;
        specAttrs.uv = { type: 'Float32', size: 2, norm: false, blob: { off: 0, len: 0 } };
        continue;
      }
      const C = ARRAYS[s0.type];
      const arr = new C(nv * s0.size) as TA;
      let o = 0;
      for (const { d } of list) { arr.set(d.attrs[name] as never, o); o += d.attrs[name].length; }
      attrs[name] = arr;
      specAttrs[name] = { ...s0, blob: { off: 0, len: 0 } };
    }
    // Index, with quarters and a shuffle per quarter.
    const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const quarters = [0, 0, 0, 0, 0, 0, 0, 0];
    let io = 0; v0 = 0;
    let qStart = 0, q = list[0].q;
    const flushQuarter = (qq: number, start: number, end: number) => {
      quarters[qq * 2] = start; quarters[qq * 2 + 1] = end - start;
      if (!shuffle) return;
      const nt = (end - start) / 3;
      for (let t = nt - 1; t > 0; t--) {
        const r = Math.floor(rand() * (t + 1));
        for (let k = 0; k < 3; k++) { const a = start + t * 3 + k, b = start + r * 3 + k; const tmp = I[a]; I[a] = I[b]; I[b] = tmp; }
      }
    };
    for (const { d, q: dq } of list) {
      if (dq !== q) { flushQuarter(q, qStart, io); qStart = io; q = dq; }
      const idx = d.index!;
      for (let i = 0; i < idx.length; i++) I[io++] = idx[i] + v0;
      v0 += d.attrs.position.length / d.spec.attrs.position.size;
    }
    flushQuarter(q, qStart, io);
    const matrix = [h, 0, 0, 0, 0, h, 0, 0, 0, 0, h, 0, c[0], c[1], c[2], 1];
    let bytes = I.byteLength; for (const a of Object.values(attrs)) bytes += a.byteLength;
    out.push({ spec: { ...first.spec, matrix, attrs: specAttrs, index: { type: I instanceof Uint32Array ? 'Uint32' : 'Uint16', blob: { off: 0, len: 0 } }, tris: ni / 3, bytes }, attrs, index: I, quarters });
  }
  return out;
}

/** Write merged draws back as a pack. */
export function encode(id: string, level: number, tier: 'low' | 'high', draws: MergedDraw[], y: [number, number], map?: { bytes: Uint8Array; mime: string; px: number }, lm?: { bytes: Uint8Array; mime: string; px: number }, maps?: NonNullable<DecodedPack['maps']>) {
  const w = new PackWriter();
  const specs: DrawSpec[] = draws.map(d => {
    const attrs: DrawSpec['attrs'] = {};
    for (const [k, a] of Object.entries(d.attrs)) attrs[k] = { ...d.spec.attrs[k], blob: w.blob(a) };
    const index = d.index ? { type: d.spec.index!.type, blob: w.blob(d.index) } : undefined;
    const inst = d.inst ? { count: d.spec.inst!.count, matrix: w.blob(d.inst.matrix), color: d.inst.color ? w.blob(d.inst.color) : undefined } : undefined;
    return { ...d.spec, attrs, index, inst, quarters: d.quarters } as DrawSpec;
  });
  return w.finish({ v: 1, id, level, tier, draws: specs, y,
    map: map ? { blob: w.blob(map.bytes), mime: map.mime, px: map.px } : undefined,
    lm: lm ? { blob: w.blob(lm.bytes), mime: lm.mime, px: lm.px } : undefined,
    maps: maps?.map(m => ({ blob: w.blob(m.bytes), mime: m.mime, px: m.px, dx: m.dx, dz: m.dz, kind: m.kind, clip: m.clip })) });
}
