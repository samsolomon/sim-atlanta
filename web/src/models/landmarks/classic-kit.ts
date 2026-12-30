import { type P2 } from '../../vignette/geom';
import { edges, patch, rectangle, span, type Tower } from './tower-kit';

/**
 * Parts shared by the classical Buckhead lab models (Swan House, History Center, Governor's Mansion),
 * on top of the tower kit's shell: one body mesh and one lit mesh, so each model stays two draws.
 * +z is the front of each building.
 */
export const GLASS = '#3d4a55', TRIM = '#efebe0', LAWN = '#66834a', HEDGE = '#3f5c36', GRAVEL = '#c3b8a2', WATER = '#5f98a8';

/** A level quad facing up. */
export function flat(t: Tower, x0: number, x1: number, z0: number, z1: number, y: number, color: string) {
  t.body.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color);
}

/** Sloped faces from a rectangle at `y0` to one inset by (ix, iz) at `y1`, closed on top: roofs and banks. */
export function hip(t: Tower, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, ix: number, iz: number, color: string, top = color) {
  const low = rectangle(x0, z0, x1, z1), high = rectangle(x0 + ix, z0 + iz, x1 - ix, z1 - iz);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    t.body.quad([low[i][0], y0, low[i][1]], [high[i][0], y1, high[i][1]], [high[j][0], y1, high[j][1]], [low[j][0], y0, low[j][1]], color);
  }
  flat(t, x0 + ix, x1 - ix, z0 + iz, z1 - iz, y1, top);
}

/** A gable facing +z (`dir` 1) or -z (-1): the triangular front at `front` and two slopes back to `back`. */
export function pediment(t: Tower, x0: number, x1: number, y0: number, apex: number, front: number, back: number, face: string, roof: string) {
  const mid = (x0 + x1) / 2, dir = Math.sign(front - back);
  const l = dir > 0 ? x0 : x1, r = dir > 0 ? x1 : x0;
  t.body.tri([l, y0, front], [r, y0, front], [mid, apex, front], face);
  t.body.quad([l, y0, front], [mid, apex, front], [mid, apex, back], [l, y0, back], roof);
  t.body.quad([mid, apex, front], [r, y0, front], [r, y0, back], [mid, apex, back], roof);
}

/** A round Doric column; High adds the square capital and base. */
export function column(t: Tower, x: number, z: number, y0: number, y1: number, r: number, sides: number, caps: boolean, color = TRIM) {
  const point = (k: number, y: number, radius: number) =>
    [x + radius * Math.cos(k / sides * Math.PI * 2), y, z + radius * Math.sin(k / sides * Math.PI * 2)];
  for (let i = 0; i < sides; i++) t.body.quad(point(i + 1, y0, r), point(i, y0, r), point(i, y1, r * .85), point(i + 1, y1, r * .85), color);
  if (caps) {
    t.body.box(r * 2.5, .28, r * 2.5, x, y1 - .14, z, color);
    t.body.box(r * 2.4, .22, r * 2.4, x, y0 + .11, z, color);
  }
}

export interface Windows {
  count: number; y: number; width: number; height: number;
  /** Fraction of the face the row covers, centred. */
  from?: number; to?: number;
  /** Bays left open (a door, say). */
  skip?: number[];
  trim?: string; shutters?: string; lit?: number; bars?: boolean;
}

/** A row of windows on a wall face. Lit ones go to the lit mesh and glow at night. */
export function windows(t: Tower, face: [P2, P2], o: Windows) {
  const length = span(face), from = o.from ?? 0, to = o.to ?? 1, bay = (to - from) / o.count;
  const u = o.width / length / 2;
  for (let i = 0; i < o.count; i++) {
    if (o.skip?.includes(i)) continue;
    const s = from + bay * (i + .5), lit = t.random() < (o.lit ?? .45);
    if (o.trim) patch(t, face, s - u - .18 / length, s + u + .18 / length, o.y - .18, o.y + o.height + .22, .04, o.trim);
    patch(t, face, s - u, s + u, o.y, o.y + o.height, .08, GLASS, lit);
    if (o.bars) {
      patch(t, face, s - .04 / length, s + .04 / length, o.y, o.y + o.height, .1, TRIM);
      patch(t, face, s - u, s + u, o.y + o.height / 2 - .04, o.y + o.height / 2 + .04, .1, TRIM);
    }
    if (o.shutters) for (const side of [-1, 1]) {
      const a = s + side * (u + .1 / length), b = s + side * (u * 1.95);
      patch(t, face, Math.min(a, b), Math.max(a, b), o.y, o.y + o.height, .07, o.shutters);
    }
  }
}

/** A thin moulding right round a rectangle. */
export function cornice(t: Tower, x0: number, x1: number, z0: number, z1: number, y: number, thick: number, out: number, color = TRIM) {
  const plan = rectangle(x0 - out, z0 - out, x1 + out, z1 + out);
  for (const face of edges(plan)) patch(t, face, 0, 1, y, y + thick, 0, color);
  flat(t, x0 - out, x1 + out, z0 - out, z1 + out, y + thick, color);
}
