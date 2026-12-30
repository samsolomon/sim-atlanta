import { BufferAttribute, BufferGeometry } from 'three';

// Roofs use the light body's indexed faces but supply their own normals.
// Keep the exact Float32 positions and linear colour bytes of the road kit.
export function roofBody(g: BufferGeometry) {
  const position = g.getAttribute('position').array;
  const color = g.getAttribute('color').array;
  const kind = g.getAttribute('aKind').array;
  const index = g.index?.array;
  if (!(position instanceof Float32Array && kind instanceof Uint8Array && index instanceof Uint16Array &&
        (color instanceof Uint8Array || color instanceof Float32Array))) throw Error('Unexpected parked body format');
  return { position, color, kind, index };
}

/** `normals` also keeps the mesh's own, for a strip build: its lots draw these bodies as instances (`packedMesh`). */
export function encodeRoofBody(g: BufferGeometry, normals = false) {
  const { position, color, kind, index } = roofBody(g), normal = g.getAttribute('normal').array;
  if (!(color instanceof Uint8Array)) throw Error('Expected packed roof colours');
  if (normals && !(normal instanceof Int8Array)) throw Error('Expected packed normals');
  const encode = (a: ArrayBufferView) => btoa(String.fromCharCode(...new Uint8Array(a.buffer, a.byteOffset, a.byteLength)));
  return { position: encode(position), color: encode(color), kind: encode(kind), index: encode(index), ...(normals && { normal: encode(normal) }) };
}

function bytes(s: string) {
  const raw = atob(s), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function decodeRoofBody(body: ReturnType<typeof encodeRoofBody>) {
  return {
    position: new Float32Array(bytes(body.position).buffer), color: bytes(body.color),
    kind: bytes(body.kind), index: new Uint16Array(bytes(body.index).buffer),
  };
}

/** A body's own mesh again, from its decoded arrays and packed normals. The arrays are shared, so a lot's meshes add no copy of them. */
export function packedMesh({ position, color, kind, index }: ReturnType<typeof roofBody>, normal: string) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('color', new BufferAttribute(color, 3, true));
  g.setAttribute('aKind', new BufferAttribute(kind, 1));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(bytes(normal).buffer), 3, true));
  return g.setIndex(new BufferAttribute(index, 1));
}
