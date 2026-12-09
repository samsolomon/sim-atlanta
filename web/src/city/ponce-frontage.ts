import type { Builder, P2 } from "../vignette/geom";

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
