/**
 * Wall kit for the Inman Park Village blocks at N Highland Avenue (row east-s8). Each block is a
 * level roof over sloping ground, so floors are counted down from the roof and the street floor
 * takes up whatever is left. Everything is vertex colour in the row's building draw: no new mesh,
 * material or program.
 */
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import { along, litHash } from './skin-kit';

export const STOREY = 3.2;
export const glass = surfaces.curtainGlass({ tint: 'blueGreen' }).colour;
export const trim = surfaces.brick({ colour: 'painted' }).colour;
const lit = '#b7a688';

export type Ground = (x: number, z: number) => number | null;

/** One wall from a to b. `sign` (+1 or -1) turns `out` metres away from the building. */
export function wall(a: P2, b: P2, sign: number) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (u: number, out = 0) => along(a, b, length, u, out * sign);
  const p = (u: number, y: number, out: number) => { const [x, z] = at(u, out); return [x, y, z]; };
  /** A flat panel facing out, wound so its normal points away from the wall. */
  function panel(mesh: Builder, u0: number, u1: number, y0: number, y1: number, out: number, colour: string) {
    const [l, r] = sign > 0 ? [u1, u0] : [u0, u1];
    mesh.quad(p(l, y0, out), p(r, y0, out), p(r, y1, out), p(l, y1, out), colour);
  }
  /** A solid from `back` to `front` metres out: front, two ends and the top. */
  function box(mesh: Builder, u0: number, u1: number, y0: number, y1: number, back: number, front: number, colour: string) {
    panel(mesh, u0, u1, y0, y1, front, colour);
    for (const u of [u0, u1]) mesh.quad(p(u, y0, back), p(u, y1, back), p(u, y1, front), p(u, y0, front), colour);
    mesh.quad(p(u0, y1, back), p(u0, y1, front), p(u1, y1, front), p(u1, y1, back), colour);
  }
  /** Lowest ground along u0..u1, taken half a metre outside the wall. */
  function low(ground: Ground, u0: number, u1: number, fallback: number) {
    let y = Infinity;
    for (let i = 0; i <= 4; i++) y = Math.min(y, ground(...at(u0 + (u1 - u0) * i / 4, .5)) ?? fallback);
    return y;
  }
  return { length, at, p, panel, box, low };
}
export type Wall = ReturnType<typeof wall>;

export interface Pane { mesh: Builder; lamps: Builder; high: boolean; seed: number; face: number; share?: number }

/** A framed window, lit at night by the shared pane hash. Low keeps the pane alone. */
export function window(w: Wall, k: Pane, u: number, width: number, sill: number, head: number, floor: number, bay: number, out = .08, share?: number) {
  const h = litHash(k.seed, k.face, floor, bay), dayShare = share ?? .3, on = h < (share ?? k.share ?? .3);
  if (k.high) w.panel(k.mesh, u - width / 2 - .1, u + width / 2 + .1, sill - .14, head + .1, out, trim);
  // Night emission ignores the pane colour, so a pane lit only by the building's raised share keeps its glass colour by day.
  w.panel(on ? k.lamps : k.mesh, u - width / 2, u + width / 2, sill, head, out + .04, on && h < dayShare ? lit : glass);
  if (k.high) w.panel(k.mesh, u - .04, u + .04, sill, head, out + .07, trim);
}

/** A slab with a solid rail: thin bars would ink black and vanish at City's viewing distance. */
export function balcony(w: Wall, mesh: Builder, high: boolean, u0: number, u1: number, floorY: number, rail: string, depth = 1.1) {
  w.box(mesh, u0, u1, floorY - .2, floorY, 0, depth, '#777a76');
  w.panel(mesh, u0, u1, floorY + .12, floorY + 1.02, depth - .02, rail);
  if (high) for (const u of [u0, u1]) mesh.quad(w.p(u, floorY, 0), w.p(u, floorY + 1.02, 0),
    w.p(u, floorY + 1.02, depth - .02), w.p(u, floorY, depth - .02), rail);
}

/** Splits a wall into segments in proportion to their nominal widths. */
export function segments<T extends string>(length: number, plan: readonly (readonly [T, number])[]) {
  const scale = length / plan.reduce((sum, [, width]) => sum + width, 0);
  let u = 0;
  return plan.map(([kind, width]) => ({ kind, u0: u, u1: u += width * scale }));
}

const glyphs: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'], D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'], G: ['111', '100', '101', '101', '111'], H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'], L: ['100', '100', '100', '100', '111'], N: ['101', '111', '111', '111', '101'],
  O: ['111', '101', '101', '101', '111'], P: ['111', '101', '111', '100', '100'], S: ['111', '100', '111', '001', '111'],
  Y: ['101', '101', '010', '010', '010'], "'": ['010', '010', '000', '000', '000'],
  T: ['111', '010', '010', '010', '010'], V: ['101', '101', '101', '101', '010'],
};

/** A building's own name in flat square pixels. `put(x0, x1, y0, y1)` draws one, x from the left. */
export function lettering(text: string, pixel: number, vertical: boolean,
  put: (x0: number, x1: number, y0: number, y1: number) => void) {
  [...text].forEach((ch, n) => glyphs[ch]?.forEach((row, j) => [...row].forEach((bit, i) => {
    if (bit !== '1') return;
    const x = (vertical ? i : i + n * 4) * pixel, y = -((vertical ? j + n * 6 : j) + 1) * pixel;
    put(x, x + pixel, y, y + pixel);
  })));
}

/** Upper floors that fit between the roof and the ground under a bay, leaving a street floor. */
export const floorsAt = (roof: number, ground: number, max = 4) => Math.max(1, Math.min(max, Math.floor((roof - ground - 2.8) / STOREY)));

/** Punched windows straight in the brick wall that is already drawn. */
export function brickBay(w: Wall, k: Pane, u0: number, u1: number, roof: number, low: number, bay: number) {
  const columns = Math.max(1, Math.floor((u1 - u0) / 5.5)), step = (u1 - u0) / columns;
  for (let c = 0; c < columns; c++) for (let f = 0; f < floorsAt(roof, low); f++) {
    const sill = roof - (f + 1) * STOREY + .8;
    window(w, k, u0 + (c + .5) * step, Math.min(2, step - 1), sill, sill + 1.9, f, bay * 8 + c);
  }
}

/** A clad bay with a stack of balconies, rising to the parapet. */
export function balconyBay(w: Wall, k: Pane, u0: number, u1: number, roof: number, low: number, bay: number,
  cladding: string, rail: string, parapet: number, ribs: string | null = '#777d80') {
  const floors = floorsAt(roof, low), foot = roof - floors * STOREY;
  w.panel(k.mesh, u0, u1, foot, roof + parapet, .06, cladding);
  // Corrugation reads as a few dark ribs; finer ribs would shimmer.
  if (k.high && ribs) for (let u = u0 + .6; u < u1 - .3; u += 1.1) w.panel(k.mesh, u, u + .12, foot, roof + parapet, .075, ribs);
  for (let f = 0; f < floors; f++) {
    const floorY = roof - (f + 1) * STOREY;
    window(w, k, (u0 + u1) / 2, Math.min(2.3, u1 - u0 - 1), floorY + .12, floorY + 2.5, f, bay * 8 + 7, .1);
    balcony(w, k.mesh, k.high, u0 + .25, u1 - .25, floorY + .1, rail);
  }
}
