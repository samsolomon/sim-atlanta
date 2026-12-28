import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three';
import { types, type MeshPacket, type Row } from './packets';
import type { Decoded, Input } from './decode';

declare const __CITY_STRIP__: boolean;

export function unpack(input: Input, signal: AbortSignal) {
  return new Promise<Decoded>((resolve, reject) => {
    signal.throwIfAborted();
    // Vite emits the asset before Rollup can drop unused functions.
    // Fold away the constructor itself in the switch-off build.
    const worker = (__CITY_STRIP__ || import.meta.env.MODE === 'test') &&
      new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    if (!worker) throw Error('Strip worker disabled');
    const stop = () => {
      signal.removeEventListener('abort', abort);
      worker.terminate();
    };
    function abort() { stop(); reject(signal.reason); }
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error || data.kind !== input.kind) reject(Error(data.error ?? 'Wrong worker reply'));
      else resolve(data);
    };
    worker.onerror = worker.onmessageerror = () => { stop(); reject(Error('Strip worker failed')); };
    try { worker.postMessage(input, [input.data]); }
    catch (e) { stop(); reject(e); }
  });
}

const fields = {
  p: ['position', 3, 'Uint16Array', true],
  uv: ['uv', 2, 'Uint16Array', true],
  n: ['normal', 3, 'Int8Array', true],
  c: ['color', 3, 'Uint8Array', true],
  style: ['aStyle', 1, 'Int8Array', false],
  base: ['aBase', 1, 'Int16Array', false],
  idx: ['index', 1, 'Uint16Array', false],
} as const;

// Only the v1 writer's encodings are valid. Do not infer normalization from
// component width (the base height, for example, is a signed metre value).
export function geometry(spec: MeshPacket, bytes: ArrayBuffer, indices?: BufferAttribute) {
  const g = new BufferGeometry();
  const expected = indices ? ['p','n','uv'] : ['p','n','c','style','base','idx'];
  if (bytes.byteLength !== spec.bytes || Object.keys(spec.layout).length !== expected.length)
    throw Error('Wrong geometry layout');
  const ranges: number[][] = [];
  for (const key of expected) {
    const [type, offset, count] = spec.layout[key];
    const [name, width, encoding, normalized] = fields[key as keyof typeof fields];
    if ((type !== encoding && !(key === 'idx' && type === 'Uint32Array')) ||
        !Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(count) ||
        count <= 0 || count % width) throw Error('Invalid strip attribute');
    const array = new types[type](bytes, offset, count);
    if (ranges.some(([a,b]) => offset < b && offset + array.byteLength > a)) throw Error('Overlapping attributes');
    ranges.push([offset, offset + array.byteLength]);
    const attr = new BufferAttribute(array, width, normalized);
    if (key === 'idx') g.setIndex(attr);
    else g.setAttribute(name, attr);
  }
  if (indices) g.setIndex(indices);
  const n = g.attributes.position.count;
  if (Object.values(g.attributes).some(a => a.count !== n) || !g.index || g.index.count % 3 ||
      g.index.array.some(i => i >= n)) throw Error('Invalid strip triangles');
  return g;
}

export function shared(spec: MeshPacket, bytes: ArrayBuffer) {
  const [type, offset, count] = spec.layout.idx;
  if (type !== 'Uint16Array' || offset !== 0 || !Number.isSafeInteger(count) || count < 3 ||
      count % 3 || count * 2 !== bytes.byteLength) throw Error('Invalid shared index');
  return new BufferAttribute(new Uint16Array(bytes), 1);
}

export const landOriginY = -323.8;
export const unitsPerMetre = 40;

export function place(group: Group, row: Row, geometry: BufferGeometry, material: Material, land = false) {
  const [x,z] = row.coverage;
  const mesh = new Mesh(geometry, material);
  mesh.name = row.key;
  if (land) mesh.position.set(x, landOriginY, z);
  else mesh.position.set(x - 300, -100, z - 300);
  mesh.scale.setScalar(65535 / unitsPerMetre);
  mesh.receiveShadow = land;
  mesh.raycast = () => {};
  group.add(mesh);
  return mesh;
}
