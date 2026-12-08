// Ponce City Market's wall relief: brick piers on the bay lines, a pale sill and metal mullions on
// every window, and two pale string courses. Same frame as the model (u, y, v). The bay rhythm matches
// the window grid litFacade draws; depths and widths are photo estimates.
import { surfaces } from '../materials';
import type { P2 } from '../vignette/geom';
import type { landmarkShell } from './landmark-shell';

type Shell = NonNullable<ReturnType<typeof landmarkShell>>;

export interface Grid { lo: number; hi: number; rows: number; bay: number; fill: number; verticalFill: number }

const FRAME = '#aaa597';

/** Relief on the wall from `a` to `b` (outward on the right, as litFacade takes it). */
export function pcmRelief({ body, paint }: Shell, a: P2, b: P2, grid: Grid, colours: { brick: string; trim: string }, piers = true) {
  const { lo, hi, rows, bay, fill, verticalFill } = grid;
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  if (len < 1e-6) return;
  const count = Math.max(1, Math.round(len / bay)), width = len / count, pitch = (hi - lo) / rows;
  const at = (s: number, y: number, out: number): [number, number, number] =>
    [a[0] + (dx * s) / len + (dz * out) / len, y, a[1] + (dz * s) / len - (dx * out) / len];
  const quad = (s0: number, s1: number, y0: number, y1: number, out: number, colour: string) =>
    body.quad(at(s0, y0, out), at(s0, y1, out), at(s1, y1, out), at(s1, y0, out), colour);
  // A sill under every window, then two upright mullions and a transom across the glass.
  for (let j = 0; j < rows; j++) for (let i = 0; i < count; i++) {
    const left = (i + (1 - fill) / 2) * width, right = (i + (1 + fill) / 2) * width;
    const foot = lo + (j + (1 - verticalFill) / 2) * pitch, head = foot + verticalFill * pitch;
    quad(left - 0.1, right + 0.1, foot - 0.22, foot, 0.12, colours.trim);
    for (const k of [1, 2]) {
      const s = left + ((right - left) * k) / 3;
      quad(s - 0.08, s + 0.08, foot, head, 0.1, FRAME);
    }
    const mid = foot + (head - foot) * 0.62;
    quad(left, right, mid - 0.07, mid + 0.07, 0.11, FRAME);
  }
  if (!piers) return;
  // Brick piers standing proud between the bays, with their two returns.
  paint(surfaces.brick({ colour: 'deepRed' }), () => {
    for (let i = 0; i <= count; i++) {
      const s0 = Math.max(0, i * width - 0.55), s1 = Math.min(len, i * width + 0.55);
      quad(s0, s1, lo - 0.4, hi, 0.34, colours.brick);
      body.quad(at(s0, lo - 0.4, 0), at(s0, hi, 0), at(s0, hi, 0.34), at(s0, lo - 0.4, 0.34), colours.brick);
      body.quad(at(s1, lo - 0.4, 0.34), at(s1, hi, 0.34), at(s1, hi, 0), at(s1, lo - 0.4, 0), colours.brick);
    }
  });
}

/** A pale string course along a wall, `out` metres proud. */
export function pcmCourse({ body, paint }: Shell, a: P2, b: P2, y: number, trim: string, out = 0.4) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  if (len < 1e-6) return;
  const nx = (dz / len) * out, nz = (-dx / len) * out;
  paint(surfaces.limestone({ colour: 'warm', course: 0.8 }), () => {
    body.quad([a[0] + nx, y, a[1] + nz], [a[0] + nx, y + 0.45, a[1] + nz], [b[0] + nx, y + 0.45, b[1] + nz], [b[0] + nx, y, b[1] + nz], trim);
    body.quad([a[0], y + 0.45, a[1]], [b[0], y + 0.45, b[1]], [b[0] + nx, y + 0.45, b[1] + nz], [a[0] + nx, y + 0.45, a[1] + nz], trim);
  });
}
