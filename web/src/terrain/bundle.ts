/**
 * One binary file for a JSON header and typed arrays (baked downtown streets, terrain/transport-bake.ts):
 * magic, version, header length, the JSON header, then each array 8-byte aligned. In the header an
 * array is `{ $a: index }`, so it can sit anywhere in the JSON. Decoding views the buffer: no copies.
 */
export type Typed = Float32Array | Float64Array | Uint32Array | Uint16Array | Uint8Array | Int8Array | Int16Array | Int32Array;
const TYPES = { Float32Array, Float64Array, Uint32Array, Uint16Array, Uint8Array, Int8Array, Int16Array, Int32Array } as const;
type TypeName = keyof typeof TYPES;
const align = (n: number) => (n + 7) & ~7;

/** `header` with every typed array in it replaced by a reference, and the arrays in order. */
export function encodeBundle(magic: number, version: number, header: unknown): Uint8Array {
  const arrays: Typed[] = [];
  const json = JSON.stringify(header, (_k, v) => {
    if (ArrayBuffer.isView(v) && !(v instanceof DataView)) {
      const name = v.constructor.name as TypeName;
      if (!(name in TYPES)) throw Error(`bundle: unsupported array ${name}`);
      arrays.push(v as Typed);
      return { $a: arrays.length - 1, t: name, n: (v as Typed).length };
    }
    return v;
  });
  const head = new TextEncoder().encode(json);
  let size = align(12 + head.length);
  for (const a of arrays) size += align(a.byteLength);
  const out = new Uint8Array(size), view = new DataView(out.buffer);
  view.setUint32(0, magic, true); view.setUint32(4, version, true); view.setUint32(8, head.length, true);
  out.set(head, 12);
  let at = align(12 + head.length);
  for (const a of arrays) { out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at); at += align(a.byteLength); }
  return out;
}

/** The header with its arrays restored (views into `buffer`), or null when it is not this magic and version. */
export function decodeBundle<T>(buffer: ArrayBuffer, magic: number, version: number): T | null {
  if (buffer.byteLength < 12) return null;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== magic || view.getUint32(4, true) !== version) return null;
  const length = view.getUint32(8, true);
  if (12 + length > buffer.byteLength) return null;
  const refs: { t: TypeName; n: number }[] = [];
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 12, length)), (_k, v) => {
    if (v && typeof v === 'object' && typeof v.$a === 'number') refs[v.$a] = v;
    return v;
  });
  // Lay the arrays out in index order (the order they were written), then swap them in.
  const arrays: Typed[] = [];
  let at = align(12 + length);
  for (const r of refs) {
    const T = TYPES[r?.t];
    if (!T || at + r.n * T.BYTES_PER_ELEMENT > buffer.byteLength) return null;
    arrays.push(new T(buffer, at, r.n));
    at += align(r.n * T.BYTES_PER_ELEMENT);
  }
  const swap = (v: unknown): unknown => {
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = swap(v[i]); return v; }
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (typeof o.$a === 'number' && typeof o.t === 'string') return arrays[o.$a];
      for (const k of Object.keys(o)) o[k] = swap(o[k]);
    }
    return v;
  };
  return swap(header) as T;
}
