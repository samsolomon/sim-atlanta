import type { BufferGeometry } from 'three';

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

export function encodeRoofBody(g: BufferGeometry) {
  const { position, color, kind, index } = roofBody(g);
  if (!(color instanceof Uint8Array)) throw Error('Expected packed roof colours');
  const encode = (a: ArrayBufferView) => btoa(String.fromCharCode(...new Uint8Array(a.buffer, a.byteOffset, a.byteLength)));
  return { position: encode(position), color: encode(color), kind: encode(kind), index: encode(index) };
}

export function decodeRoofBody(body: ReturnType<typeof encodeRoofBody>) {
  const bytes = (s: string) => {
    const raw = atob(s), out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  };
  return {
    position: new Float32Array(bytes(body.position).buffer), color: bytes(body.color),
    kind: bytes(body.kind), index: new Uint16Array(bytes(body.index).buffer),
  };
}
