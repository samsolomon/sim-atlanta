// Same vertex order and triangle winding as a sharp v1 terrain packet.
export function railGrid(width: 500 | 800, height: (x: number, z: number) => number) {
  const cols = width / 5 + 1, n = 161 * cols;
  const bytes = new Uint8Array(n * 13);
  const p = new Uint16Array(bytes.buffer, 0, n * 3);
  const index = new Uint16Array(160 * (cols - 1) * 6);
  let k = 0;
  for (let z = 0; z <= 800; z += 5) for (let x = 0; x <= width; x += 5) {
    const a = (z * cols + x) / 5;
    p.set([x * 40, height(x, z), z * 40], a * 3);
    if (x === width || z === 800) continue;
    index.set([a, a + cols, a + cols + 1, a, a + cols + 1, a + 1], k);
    k += 6;
  }
  return { bytes, p, index, layout: {
    p: ['Uint16Array', 0, n * 3] as ['Uint16Array', number, number],
    uv: ['Uint16Array', n * 6, n * 2] as ['Uint16Array', number, number],
    n: ['Int8Array', n * 10, n * 3] as ['Int8Array', number, number],
  } };
}
