import type { Builder, P2 } from "../vignette/geom";

const letters: Record<string, string> = {
  F: '111100110100100', O: '111101101101111', R: '110101110101101',
  D: '110101101101110', A: '010101111101101', C: '111100100100111',
  T: '111010010010010', Y: '101101010010010', L: '100100100100111',
  E: "111100110100111", G: "111100101101111", K: "101101110101101",
  S: '111100111001111',
};

// Each facade follows a mapped edge, including the fold in the 725 office plate.
export function frontage(a: P2, b: P2) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length;
  const point = (u: number, y: number, out: number) =>
    [a[0] + dx * u - dz * out, y, a[1] + dz * u + dx * out];
  function panel(batch: Builder, u: number, end: number, y: number, top: number, out: number, colour: string) {
    batch.quad(point(u,y,out), point(end,y,out), point(end,top,out), point(u,top,out), colour);
  }
  function shelf(batch: Builder, u: number, end: number, y: number, out: number, colour: string) {
    batch.quad(point(u,y,0), point(u,y,out), point(end,y,out), point(end,y,0), colour);
  }
  return { length, panel, shelf, point };
}

export function lettering(batch: Builder, edge: ReturnType<typeof frontage>, text: string, start: number,
  base: number, out: number, scale: number, colour: string) {
  for (const [i, ch] of [...text].entries()) {
    const bitmap = letters[ch];
    if (!bitmap) continue;
    for (let j = 0; j < bitmap.length; j++) {
      if (bitmap[j] !== '1') continue;
      const u = start + (i * 4 + j % 3) * scale, y = base + (4 - Math.floor(j / 3)) * scale;
      edge.panel(batch, u, u + scale, y, y + scale, out, colour);
    }
  }
}
