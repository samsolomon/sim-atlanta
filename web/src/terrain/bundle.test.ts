import { expect, it } from 'vitest';
import { decodeBundle, encodeBundle } from './bundle';

it('round-trips a header with typed arrays anywhere in it', () => {
  const header = { name: 'x', meshes: [{ pos: new Float32Array([1.5, -2, 3]), index: new Uint16Array([0, 1, 2]) }], tape: new Float64Array([Math.PI]), n: 3, bytes: new Uint8Array([1, 2, 3, 4, 5]) };
  const file = encodeBundle(0x12345678, 2, header);
  const back = decodeBundle<typeof header>(file.slice().buffer, 0x12345678, 2)!;
  expect(back.name).toBe('x');
  expect(back.n).toBe(3);
  expect([...back.meshes[0].pos]).toEqual([1.5, -2, 3]);
  expect(back.meshes[0].index).toBeInstanceOf(Uint16Array);
  expect([...back.tape]).toEqual([Math.PI]);
  expect([...back.bytes]).toEqual([1, 2, 3, 4, 5]);
  expect(decodeBundle(file.slice().buffer, 0x12345678, 3)).toBeNull();
  expect(decodeBundle(file.slice(0, 20).buffer, 0x12345678, 2)).toBeNull();
});
