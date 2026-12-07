// Overline Residences and the Forth hotel (Morris Adjmi Architects), beside the Eastside Trail. Plan
// positions come from the OSM outlines and from aerial imagery corrected for its lean; the shapes from
// the architect's photographs. Heights are estimates. Sources: docs/landmarks/overline-forth.md.
import { surfaces } from '../materials';
import type { GroundGrid } from '../terrain/grid';
import { pointInRing, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { landmarkShell } from './landmark-shell';
import { litFacade, seedOf, wound } from './skin-kit';

export const overlineId = 'osm:way:1139043886';
export const forthId = 'osm:way:1229184074';

type Shell = NonNullable<ReturnType<typeof landmarkShell>>;

// Greyer than the photographs' brick: the City grade pushes a saturated vertex colour hard.
const red = '#866d62', redDark = '#7b655c', brown = '#7e7068', band = '#d8d2c6';
const deck = '#9b978e', roofTone = '#b9b6ae', lawn = '#7c8766', frame = '#3f3d3b';
const panes = ['#5f6f78', '#6c7c84', '#55656d'];

const box = (u0: number, u1: number, v0: number, v1: number): P2[] => wound([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 1);

/** The mean drawn grade round the mapped outline: what the storeys are counted from. */
function grade(grid: GroundGrid, site: VBuilding, base: number) {
  let sum = 0;
  for (const [x, z] of site.rings[0]) sum += grid.sample(x, z) ?? base;
  return sum / site.rings[0].length;
}

/** The wall's edges, each directed so a facade drawn along it faces out of the plan. */
const walls = (plan: P2[]): [P2, P2][] => plan.map((a, i) => {
  const b = plan[(i + 1) % plan.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const x = (a[0] + b[0]) / 2 + (b[1] - a[1]) / length * .4, z = (a[1] + b[1]) / 2 - (b[0] - a[0]) / length * .4;
  return pointInRing(x, z, plan) ? [b, a] : [a, b];
});

/** A brick block: windows a floor apart and a pale band every second floor. */
function block(shell: Shell, seed: number, face: number, plan: P2[], lo: number, hi: number, floorM: number, wall: string) {
  const { body, prism } = shell;
  prism(wound(plan, 1), shell.base - 1.2, hi, wall, roofTone, { wall: surfaces.brick({ colour: 'deepRed' }) });
  const floors = Math.max(1, Math.round((hi - lo) / floorM));
  walls(plan).forEach(([a, b], i) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 4) return;
    litFacade(shell, seed, face + i, a, b, lo, hi - .6, floors, 3.4, .62, .64, panes, .24);
    const nx = (b[1] - a[1]) / length * .1, nz = -(b[0] - a[0]) / length * .1;
    for (let y = hi - .5; y > lo; y -= 2 * floorM)
      body.quad([a[0] + nx, y, a[1] + nz], [a[0] + nx, y + .35, a[1] + nz], [b[0] + nx, y + .35, b[1] + nz], [b[0] + nx, y, b[1] + nz], band);
  });
}

/** Overline: the full-height slab on the south-east, seven two-storey steps down toward the north, and
 *  the low rowhouses along the park, all on a podium that fills the mapped outline. */
export const OVERLINE = { topM: 61, stepM: 6.6, steps: 7, stepDepthM: 7, podiumM: 4.5, rowM: 14 };
const O_ORIGIN: P2 = [2504.4, -1570.2], O_AXIS: P2 = [.785, -.62];

export function createOverline(buildings: VBuilding[], site: VBuilding, grid: GroundGrid) {
  if (site.id !== overlineId) return null;
  const shell = landmarkShell(buildings, grid, overlineId, 'Overline Residences', O_ORIGIN, O_AXIS, [[30, 11], [50, -25]]);
  if (!shell) return null;
  const { body, prism } = shell;
  const ground = grade(grid, site, shell.base), seed = seedOf(overlineId);
  const { topM, stepM, steps, stepDepthM, podiumM, rowM } = OVERLINE;
  const floorM = stepM / 2, lo = ground + podiumM;
  prism(wound(shell.ring, 1), shell.base - 1.2, lo, redDark, deck, { wall: surfaces.brick({ colour: 'deepRed' }) });
  block(shell, seed, 0, box(.5, 61, 0, 22), lo, ground + topM, floorM, red);
  for (let k = 0; k < steps; k++) {
    const top = ground + topM - (k + 1) * stepM, v1 = -k * stepDepthM, v0 = v1 - stepDepthM;
    block(shell, seed, 20 + k * 6, box(41.5, 61, v0, v1), lo, top, floorM, red);
  }
  // Rowhouses along the park: a strip inside the outline's long west edge.
  const at = (t: number, inset: number): P2 => [52 - .634 * t + .774 * inset, -63 + .774 * t + .634 * inset];
  const rows: P2[] = [at(12, 2), at(100, 2), at(100, 13), at(12, 13)];
  block(shell, seed, 80, rows, lo, ground + rowM, floorM, redDark);
  // Their roof pergolas, and the garden between them and the tower.
  // Only clear of the stepped wing and the slab, which the rowhouse strip runs into at both ends.
  for (const t of [32, 47]) {
    for (const [dt, inset] of [[0, 3], [10, 3], [0, 11], [10, 11]]) {
      const [u, v] = at(t + dt, inset);
      body.box(.25, 3, .25, u, ground + rowM + 1.5, v, frame);
    }
    // Open slats, so it reads as a pergola and not a black lid.
    for (let x = 0; x <= 10; x += 2.5) {
      const [a, b, c, d] = [at(t + x - .2, 3), at(t + x + .2, 3), at(t + x + .2, 11), at(t + x - .2, 11)].map(([u, v]) => [u, ground + rowM + 3, v]);
      body.quad(a, d, c, b, frame);
    }
  }
  for (const [u, v] of [[22, -8], [32, -16], [14, -4], [34, -28]] as const) body.box(7, .8, 4, u, lo + .4, v, lawn);
  return shell.finish('#f0cf9a', .6);
}

/** Forth: a faceted glass tower in a pale concrete diamond frame, on a brown brick base. The sections
 *  are [height, how far each end is drawn in], which gives the frame its folded profile. */
export const FORTH = { baseM: 16, sections: [[16, 5], [29, 0], [49, 0], [60, 4]] as const, u: [9, 46] as const, v: [-34, -9] as const };
const F_ORIGIN: P2 = [2539, -1663], F_AXIS: P2 = [.539, .842];
const glass = '#566b78', pale = '#ded8ca';

export function createForth(buildings: VBuilding[], site: VBuilding, grid: GroundGrid) {
  if (site.id !== forthId) return null;
  const shell = landmarkShell(buildings, grid, forthId, 'Forth', F_ORIGIN, F_AXIS, [[20, -20], [55, -20]]);
  if (!shell) return null;
  const { body, lights, prism } = shell;
  const ground = grade(grid, site, shell.base), seed = seedOf(forthId);
  const plan = wound(shell.ring, 1);
  prism(plan, shell.base - 1.2, ground + FORTH.baseM, brown, roofTone, { wall: surfaces.brick({ colour: 'deepRed' }) });
  walls(plan).forEach(([a, b], i) => litFacade(shell, seed, i, a, b, ground + .8, ground + FORTH.baseM - 1, 3, 6.2, .72, .7, panes, .4));

  const [u0, u1] = FORTH.u, [v0, v1] = FORTH.v;
  // One ring a section: the long sides stay flat, and each end folds to a ridge half way along it.
  const rings = FORTH.sections.map(([h, inset]) => {
    const y = ground + h, mid = (v0 + v1) / 2;
    return [[u0 + inset + 3, v0], [u1 - inset - 3, v0], [u1 - inset, mid], [u1 - inset - 3, v1], [u0 + inset + 3, v1], [u0 + inset, mid]]
      .map(([u, v]) => [u, y, v]);
  });
  const mix = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * t);
  const diamond = 13; // metres of height for a diagonal to cross one bay
  // Diamonds a face, taken at the tower's widest so the diagonals run on across every fold.
  const perFace = rings[1].map((a, i) => Math.max(1, Math.round(Math.hypot(rings[1][(i + 1) % 6][0] - a[0], rings[1][(i + 1) % 6][2] - a[2]) / 7)));
  for (let level = 0; level + 1 < rings.length; level++) {
    const lower = rings[level], upper = rings[level + 1];
    const y0 = lower[0][1], y1 = upper[0][1];
    for (let i = 0; i < 6; i++) {
      const A = lower[i], B = lower[(i + 1) % 6], C = upper[(i + 1) % 6], D = upper[i];
      const dx = B[0] - A[0], dz = B[2] - A[2], width = Math.hypot(dx, dz);
      // The face's outward side: away from the tower's axis.
      let nx = dz / width, nz = -dx / width;
      if (nx * ((A[0] + B[0]) / 2 - (u0 + u1) / 2) + nz * ((A[2] + B[2]) / 2 - (v0 + v1) / 2) < 0) { nx = -nx; nz = -nz; }
      const point = (s: number, t: number, out: number) => {
        const p = mix(mix(A, B, s), mix(D, C, s), t);
        return [p[0] + nx * out, p[1], p[2] + nz * out];
      };
      body.quad(point(0, 0, 0), point(0, 1, 0), point(1, 1, 0), point(1, 0, 0), glass);
      // Rooms: one pane in four lit.
      const floors = Math.max(1, Math.round((y1 - y0) / 3.6)), bays = Math.max(1, Math.round(width / 3.2));
      for (let j = 0; j < floors; j++)
        for (let k = 0; k < bays; k++) {
          const s0 = (k + .1) / bays, s1 = (k + .9) / bays, t0 = (j + .2) / floors, t1 = (j + .85) / floors;
          const lit = ((seed + level * 977 + i * 131 + j * 37 + k * 17) * 2654435761 >>> 0) % 100 < 25;
          (lit ? lights : body).quad(point(s0, t0, .08), point(s0, t1, .08), point(s1, t1, .08), point(s1, t0, .08), panes[(i + j + k) % 3]);
        }
      // The diagonals, both ways, continuous in height across the sections.
      const cells = perFace[i], half = .3 / width;
      for (const way of [1, -1]) for (let k = -6; k <= cells + 6; k++) {
        const s = (y: number) => (k + way * (y - ground) / diamond) / cells;
        const sa = s(y0), sb = s(y1);
        const enter = (limit: number) => (limit - sa) / (sb - sa);
        const t0 = Math.max(0, Math.min(enter(0), enter(1))), t1 = Math.min(1, Math.max(enter(0), enter(1)));
        if (t1 - t0 < .02) continue;
        const a = sa + (sb - sa) * t0, b = sa + (sb - sa) * t1;
        const c = (x: number) => Math.min(1, Math.max(0, x));
        body.quad(point(c(a - half), t0, .3), point(c(b - half), t1, .3), point(c(b + half), t1, .3), point(c(a + half), t0, .3), pale);
      }
      // A rail of the frame at each fold.
      body.quad(point(0, 1, .34), point(0, 1 - .5 / (y1 - y0), .34), point(1, 1 - .5 / (y1 - y0), .34), point(1, 1, .34), pale);
    }
  }
  const top = rings[rings.length - 1];
  for (let i = 1; i + 1 < 6; i++) body.tri(top[0], top[i + 1], top[i], roofTone);
  // The roof's plant screen.
  const t = FORTH.sections[FORTH.sections.length - 1][0];
  prism(box(u0 + 10, u1 - 10, v0 + 6, v1 - 6), ground + t, ground + t + 3.5, '#8e8c87', roofTone);
  return shell.finish('#f0cf9a', .6);
}
