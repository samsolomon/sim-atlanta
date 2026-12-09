// Ponce City Market's tower top, its holiday strings and the PONCE blade. Same frame as the rest of
// the model: u along the Ponce facade, y up, v toward North Avenue. Heights above the roof cornice are
// read from photographs and are estimates (docs/landmarks/ponce-city-market.md).
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { landmarkShell } from './landmark-shell';
import { pcmCourse, pcmRelief } from './ponce-city-market-facade';
import { letterQuads } from './ponce-city-market-roof';
import { litFacade, wound } from './skin-kit';

type Shell = NonNullable<ReturnType<typeof landmarkShell>>;
type P3 = [number, number, number];

export const PCM_TOWER = { u0: -8, u1: 9, v0: -1.1, v1: 15.9 };
/** Heights above the Ponce grade. The apex is the NRHP's 227 ft; the rest are photo estimates. */
export const PCM_TOWER_M = { belt: 52, belfry: 53.5, sill: 54.7, spring: 59.5, cornice: 62, eave: 64.5, apex: 69.5, pole: 87 };

const cu = (PCM_TOWER.u0 + PCM_TOWER.u1) / 2, cv = (PCM_TOWER.v0 + PCM_TOWER.v1) / 2;
const SIDE = PCM_TOWER.u1 - PCM_TOWER.u0;
const box = (out: number): P2[] => wound([[PCM_TOWER.u0 - out, PCM_TOWER.v0 - out], [PCM_TOWER.u1 + out, PCM_TOWER.v0 - out],
  [PCM_TOWER.u1 + out, PCM_TOWER.v1 + out], [PCM_TOWER.u0 - out, PCM_TOWER.v1 + out]], 1);

/** The four faces: a point `t` metres along, `y` up and `out` metres proud of the wall. */
const FACES = [
  (t: number, y: number, out: number): P3 => [PCM_TOWER.u0 + t, y, PCM_TOWER.v0 - out],
  (t: number, y: number, out: number): P3 => [PCM_TOWER.u1 + out, y, PCM_TOWER.v0 + t],
  (t: number, y: number, out: number): P3 => [PCM_TOWER.u1 - t, y, PCM_TOWER.v1 + out],
  (t: number, y: number, out: number): P3 => [PCM_TOWER.u0 - out, y, PCM_TOWER.v1 - t],
];

/** A string of bulbs from `a` to `b`: short lit dashes, `width` metres across, facing `normal`. */
export function strand(into: Builder, a: P3, b: P3, normal: P3, width = 0.34, colour = '#b9a184') {
  const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);
  if (len < 1e-3) return;
  const side: P3 = [d[1] * normal[2] - d[2] * normal[1], d[2] * normal[0] - d[0] * normal[2], d[0] * normal[1] - d[1] * normal[0]];
  const k = width / 2 / (Math.hypot(...side) || 1);
  const n = Math.max(1, Math.round(len / 0.9));
  const at = (t: number, s: number): P3 => [a[0] + d[0] * t + side[0] * k * s, a[1] + d[1] * t + side[1] * k * s, a[2] + d[2] * t + side[2] * k * s];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 0.68) / n;
    into.quad(at(t0, -1), at(t0, 1), at(t1, 1), at(t1, -1), colour);
  }
}

export interface TowerLights { bulbs: Builder; red: Builder; blue: Builder; tent: Builder; flood: Builder; wash: Builder }

export function pcmTower(shell: Shell, ground: number, foot: number, seed: number, { bulbs, red, blue, tent, flood, wash }: TowerLights,
  colours: { brick: string; trim: string; panes: readonly string[] }) {
  const { body, lights, prism } = shell;
  const { brick, trim, panes } = colours;
  const y = (above: number) => ground + above;
  const M = PCM_TOWER_M;
  const brickSurface = surfaces.brick({ colour: 'deepRed' });
  const limestone = surfaces.limestone({ colour: 'warm', course: 0.9 });
  const doors = y(9.2);
  prism(box(0), foot, doors, trim, trim, { wall: surfaces.limestone({ colour: 'warm', course: 1.2 }) });
  prism(box(0), doors - 0.05, y(M.cornice), brick, brick, { wall: brickSurface });
  // The shaft's windows on the floors below the roof, and the twin arched doors on Ponce de Leon.
  const north = FACES[0];
  const lows: P2[] = [[PCM_TOWER.u0, PCM_TOWER.v0], [PCM_TOWER.u1, PCM_TOWER.v0]];
  litFacade(shell, seed, 130, lows[0], lows[1], y(12), y(42), 7, 4.2, 0.42, 0.6, panes, 0.55);
  pcmRelief(shell, lows[0], lows[1], { lo: y(12), hi: y(42), rows: 7, bay: 4.2, fill: 0.42, verticalFill: 0.6 }, { brick, trim });
  pcmCourse(shell, lows[0], lows[1], y(42.3), trim);
  for (const t of [SIDE / 2 - 2.6, SIDE / 2 + 2.6]) {
    for (const [r, out, colour, into] of [[2.2, 0.12, trim, body], [1.6, 0.18, '#3b4a52', lights]] as const) {
      into.quad(north(t - r, y(0), out), north(t - r, y(6), out), north(t + r, y(6), out), north(t + r, y(0), out), colour);
      for (let k = 0; k < 6; k++) {
        const a = Math.PI - (k * Math.PI) / 6, b = Math.PI - ((k + 1) * Math.PI) / 6;
        into.tri(north(t, y(6), out), north(t + r * Math.cos(a), y(6) + r * Math.sin(a), out), north(t + r * Math.cos(b), y(6) + r * Math.sin(b), out), colour);
      }
    }
  }
  // The moulded belt under the belfry, and the heavy stepped cornice over it.
  prism(box(0.8), y(M.belt), y(M.belfry), trim, trim, { wall: limestone });
  prism(box(0.5), y(M.cornice), y(M.cornice + 0.6), trim, trim, { wall: limestone });
  prism(box(1), y(M.cornice + 0.6), y(M.cornice + 1.5), trim, trim, { wall: limestone });
  prism(box(1.7), y(M.cornice + 1.5), y(M.eave), trim, trim, { wall: limestone });

  // The low hipped roof up to its small flat cap. At night it and the belfry's stonework take a
  // soft warm wash, well under the lit windows.
  const top = M.apex - 0.8, half = 2.3;
  const eaves: P2[] = [[PCM_TOWER.u0 - 1.7, PCM_TOWER.v0 - 1.7], [PCM_TOWER.u1 + 1.7, PCM_TOWER.v0 - 1.7],
    [PCM_TOWER.u1 + 1.7, PCM_TOWER.v1 + 1.7], [PCM_TOWER.u0 - 1.7, PCM_TOWER.v1 + 1.7]];
  const cap: P2[] = [[cu - half, cv - half], [cu + half, cv - half], [cu + half, cv + half], [cu - half, cv + half]];
  eaves.forEach((a, i) => {
    const j = (i + 1) % 4, b = eaves[j];
    wash.quad([a[0], y(M.eave), a[1]], [cap[i][0], y(top), cap[i][1]], [cap[j][0], y(top), cap[j][1]], [b[0], y(M.eave), b[1]], i % 2 ? '#6c706c' : '#757975');
  });
  wash.box(half * 2 + 0.5, 0.8, half * 2 + 0.5, cu, y(M.apex - 0.4), cv, trim);

  FACES.forEach((at, i) => {
    const normal: P3 = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][i] as P3;
    const quad = (into: Builder, t0: number, t1: number, y0: number, y1: number, out: number, colour: string) =>
      into.quad(at(t0, y0, out), at(t0, y1, out), at(t1, y1, out), at(t1, y0, out), colour);
    // Two arched windows with cream surrounds and a rail under each.
    for (const t of [SIDE / 2 - 2.9, SIDE / 2 + 2.9]) {
      const arch = (into: Builder, r: number, out: number, colour: string) => {
        quad(into, t - r, t + r, y(M.sill), y(M.spring), out, colour);
        for (let k = 0; k < 6; k++) {
          const a = Math.PI - (k * Math.PI) / 6, b = Math.PI - ((k + 1) * Math.PI) / 6;
          into.tri(at(t, y(M.spring), out), at(t + r * Math.cos(a), y(M.spring) + r * Math.sin(a), out),
            at(t + r * Math.cos(b), y(M.spring) + r * Math.sin(b), out), colour);
        }
      };
      arch(wash, 1.9, 0.1, trim);
      arch(lights, 1.35, 0.16, '#59656d');
      quad(wash, t - 0.09, t + 0.09, y(M.sill), y(M.spring + 1.3), 0.2, trim);
      quad(wash, t - 1.9, t + 1.9, y(M.belfry), y(M.sill), 0.3, trim);
    }
    // Warm uplight under the cornice, and a string along the eave.
    quad(wash, 0, SIDE, y(M.cornice - 0.6), y(M.cornice - 0.1), 0.2, trim);
    strand(bulbs, at(-1.7, y(M.eave - 0.15), 1.8), at(SIDE + 1.7, y(M.eave - 0.15), 1.8), normal, 0.4, '#d8c9a8');
    // The floodlit brick of the belfry and upper shaft: brick by day, warm at night.
    quad(flood, 0, SIDE, y(M.belfry), y(M.cornice), 0.04, brick);
    quad(flood, 0, SIDE, y(43), y(M.belt), 0.04, brick);
    // Strings in crossed diagonals: the three brick piers of the belfry, then the shaft below it.
    const cross = (t0: number, t1: number, y0: number, y1: number) => {
      strand(bulbs, at(t0, y0, 0.18), at(t1, y1, 0.18), normal);
      strand(bulbs, at(t1, y0, 0.18), at(t0, y1, 0.18), normal);
    };
    for (const [t0, t1] of [[0.2, 3.5], [7.6, 9.4], [13.5, 16.8]]) {
      cross(t0, t1, y(M.belfry + 0.2), y(M.belfry + 4.2));
      cross(t0, t1, y(M.belfry + 4.2), y(M.cornice - 0.7));
    }
    for (let k = 0; k < 3; k++) cross((k * SIDE) / 3 + 0.15, ((k + 1) * SIDE) / 3 - 0.15, y(43), y(M.belt - 0.2));
    // The shaft's small windows.
    const a = at(0, 0, 0), b = at(SIDE, 0, 0), p: P2 = [a[0], a[2]], q: P2 = [b[0], b[2]];
    litFacade(shell, seed, 100 + i, p, q, y(43), y(M.belt - 0.4), 2, 5.6, 0.24, 0.55, panes, 0.7);
    // The tent of strings from the eave up to the flagpole: the corner and the middle of each face.
    // By day every one inks as a dark wire, so there are no more than read as a tent at night.
    for (const t of [-1.4, SIDE / 2]) strand(tent, at(t, y(M.eave), 1.6), [cu, y(M.pole - 6), cv], normal, 0.34, '#cdbd9c');
  });

  // Give the pole enough width to survive the ink pass and the same light as the flag's white stripes.
  lights.box(0.85, M.pole - M.apex, 0.85, cu, y((M.pole + M.apex) / 2), cv, '#cfd0cc');
  const fly = (into: Builder, u0: number, u1: number, y0: number, y1: number, off: number, colour: string) => {
    for (const side of [1, -1]) {
      const v = cv + side * off;
      const c: P3[] = [[cu + u0, y0, v], [cu + u0, y1, v], [cu + u1, y1, v], [cu + u1, y0, v]];
      if (side > 0) c.reverse();
      into.quad(c[0], c[1], c[2], c[3], colour);
    }
  };
  const stripe = 3.9 / 7;
  for (let k = 0; k < 7; k++) fly(k % 2 ? lights : red, 0.18, 6.5, y(M.pole) - (k + 1) * stripe, y(M.pole) - k * stripe, 0.03, k % 2 ? '#e8e4da' : '#b3343a');
  fly(blue, 0.18, 2.9, y(M.pole) - 4 * stripe, y(M.pole), 0.07, '#2f3f74');

  pcmBlade(shell, ground, red);
}

/** The red PONCE blade on the tower's Ponce face, read from east and west, and its clock. */
export const PCM_BLADE = { u: 1.4, out: 2.4, lo: 22, hi: 40 };
function pcmBlade({ body, lights }: Shell, ground: number, red: Builder) {
  const { u, out, lo, hi } = PCM_BLADE;
  const near = PCM_TOWER.v0 - 0.25, far = PCM_TOWER.v0 - out - 0.25, mid = (near + far) / 2;
  body.box(0.34, hi - lo, near - far, u, ground + (lo + hi) / 2, mid, '#5a1d1d');
  // The clock's dark case, joined to the blade's foot.
  body.box(0.34, 2.8, near - far + 0.3, u, ground + lo - 1.4, mid, '#2f7d86');
  for (const y of [lo + 1, hi - 1]) body.box(0.25, 0.25, 0.5, u, ground + y, PCM_TOWER.v0 - 0.15, '#4a4642');
  for (const side of [1, -1]) {
    const face = u + side * 0.2;
    red.quad([face, ground + lo, far], [face, ground + hi, far], [face, ground + hi, near], [face, ground + lo, near], '#b52a2c');
    // Seen from the east, reading rightward runs north (toward smaller v); from the west, south.
    [...'PONCE'].forEach((letter, i) => {
      const base = ground + hi - 0.9 - (i + 1) * 3.25;
      for (const quad of letterQuads(letter, 1.5, 2.6)) {
        const c = quad.map(([along, up]): P3 => [u + side * 0.25, base + up, mid + side * (0.75 - along)]);
        lights.quad(c[0], c[1], c[2], c[3], '#f3ead3');
      }
    });
    // The clock hung straight under it.
    const r = 1.25, cy = ground + lo - 1.4;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, b = ((k + 1) * Math.PI) / 4;
      lights.tri([face, cy, mid], [face, cy + r * Math.sin(a), mid + r * Math.cos(a)], [face, cy + r * Math.sin(b), mid + r * Math.cos(b)], '#e9e4d4');
    }
    body.box(0.06, 0.9, 0.14, u + side * 0.23, cy + 0.4, mid, '#2e2a28');
    body.box(0.06, 0.14, 0.7, u + side * 0.23, cy, mid + 0.3, '#2e2a28');
  }
}
