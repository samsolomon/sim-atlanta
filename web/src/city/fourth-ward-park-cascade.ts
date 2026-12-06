import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import type { Builder, P2 } from '../vignette/geom';
import type { TerrainCity } from '../terrain/transport-data';

/**
 * Historic Fourth Ward Park's stone cascade: the rill from the south plaza, the spiral at its head, and
 * three falls between standing granite slabs down into the bowl. The rill is the OSM intermittent drain
 * (reported); the spiral is its coiled end, matched on aerial imagery; head and foot heights are the
 * 1 m DEM's. The three falls follow the written accounts and a Commons photo (March 2016); slab sizes,
 * widths and the white water are estimates (docs/landmarks/old-fourth-ward.md). Static, in the shared
 * structures mesh.
 */
type Ground = (x: number, z: number) => number | null;
type Bounds = TerrainCity['bounds'];

const STONE = '#a9a69c', SLAB = '#97948b', PAVING = '#d4cfc2', WATER = '#6f9a9d', FOAM = '#e3edef';
const FALLS = 3, HALF = 1.8, SLAB_T = .6, SLAB_H = 1.3;

const inside = (b: Bounds, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
const [hx, hz, hy] = features.cascade.head, [fx, fz, fy] = features.cascade.foot;
const length = Math.hypot(fx - hx, fz - hz), dir: P2 = [(fx - hx) / length, (fz - hz) / length], side: P2 = [-dir[1], dir[0]];
const at = (s: number, w: number): P2 => [hx + dir[0] * s + side[0] * w, hz + dir[1] * s + side[1] * w];

/** True within the cascade's slabs (a metre to spare): the mapped walls and railings break there. */
export function inCascade(x: number, z: number): boolean {
  const s = (x - hx) * dir[0] + (z - hz) * dir[1], w = (x - hx) * side[0] + (z - hz) * side[1];
  return s > -.5 && s < length + .5 && Math.abs(w) < HALF + SLAB_T + 1;
}

/** Ledge levels, head first, each above the ground under it and at least 0.6 m over the next. */
export function cascadeLevels(h: Ground): number[] {
  const drop = (hy - fy) / FALLS, levels = Array.from({ length: FALLS + 1 }, (_, k) => hy - drop * k);
  for (let k = 0; k < FALLS; k++) {
    const mid = at(length * (k + .5) / FALLS, 0), g = h(mid[0], mid[1]);
    if (g !== null) levels[k] = Math.max(levels[k], g + .15);
  }
  for (let k = FALLS - 1; k >= 0; k--) levels[k] = Math.max(levels[k], levels[k + 1] + .6);
  return levels;
}

export function drawCascade(b: Bounds, h: Ground, mesh: Builder) {
  if (!inside(b, hx, hz)) return;
  const quad = (pts: P2[], ys: number[], color: string) => mesh.quad(...pts.map((p, i) => [p[0], ys[i], p[1]]) as [number[], number[], number[], number[]], color);
  const y = cascadeLevels(h), run = length / FALLS;

  for (let k = 0; k < FALLS; k++) {
    const s0 = run * k, s1 = run * (k + 1), top = y[k], next = y[k + 1];
    // The ledge, the water on it, the face it falls over and the sheet of water in front of that face.
    quad([at(s0, -HALF), at(s1, -HALF), at(s1, HALF), at(s0, HALF)], [top, top, top, top], STONE);
    quad([at(s0, -.8), at(s1, -.8), at(s1, .8), at(s0, .8)], [top + .03, top + .03, top + .03, top + .03], WATER);
    quad([at(s1, -HALF), at(s1, HALF), at(s1, HALF), at(s1, -HALF)], [next - .4, next - .4, top, top], STONE);
    quad([at(s1 + .06, -.8), at(s1 + .06, .8), at(s1 + .06, .8), at(s1 + .06, -.8)], [next, next, top + .03, top + .03], FOAM);
    // Standing granite slabs either side of the ledge, seated under the ground.
    for (const w of [-1, 1]) {
      const inner = w * HALF, outer = w * (HALF + SLAB_T);
      const gs = [at(s0, outer), at(s1, outer), at(s0, inner), at(s1, inner)].map(p => h(p[0], p[1]) ?? next);
      const base = Math.min(...gs, next) - .5, cap = top + SLAB_H;
      quad([at(s0, inner), at(s1, inner), at(s1, inner), at(s0, inner)], [base, base, cap, cap], SLAB);
      quad([at(s1, outer), at(s0, outer), at(s0, outer), at(s1, outer)], [base, base, cap, cap], SLAB);
      quad([at(s1, inner), at(s1, outer), at(s1, outer), at(s1, inner)], [base, base, cap, cap], SLAB);
      quad([at(s0, inner), at(s1, inner), at(s1, outer), at(s0, outer)], [cap, cap, cap, cap], PAVING);
    }
  }

  // The spiral at the head: a paved round with a coil of stones, level with the top ledge.
  const level = Math.max(h(hx, hz) ?? y[0], y[0]) + .05, R = 4;
  for (let k = 0; k < 16; k++) {
    const a0 = k / 16 * Math.PI * 2, a1 = (k + 1) / 16 * Math.PI * 2;
    mesh.tri([hx, level, hz], [hx + Math.cos(a0) * R, level, hz + Math.sin(a0) * R], [hx + Math.cos(a1) * R, level, hz + Math.sin(a1) * R], PAVING);
  }
  for (let k = 0; k < 22; k++) {
    const t = k / 22, a = t * Math.PI * 4, r = 3.1 - 2.4 * t;
    mesh.box(.55, .3, .55, hx + Math.cos(a) * r, level + .15, hz + Math.sin(a) * r, SLAB);
  }

  // The rill that feeds it, along the mapped drain, up to the spiral.
  // It runs in from the south and ends at the first point on the paving, so no gap shows between them.
  const all = features.cascade.drain as P2[], onPaving = all.findIndex(p => Math.hypot(p[0] - hx, p[1] - hz) < R - .2);
  const drain = onPaving < 0 ? all : all.slice(0, onPaving + 1);
  for (let i = 0; i + 1 < drain.length; i++) {
    const a = drain[i], c = drain[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const nx = -(c[1] - a[1]) / l * .35, nz = (c[0] - a[0]) / l * .35;
    const ga = h(a[0], a[1]), gc = h(c[0], c[1]);
    if (ga === null || gc === null || !inside(b, a[0], a[1]) || !inside(b, c[0], c[1])) continue;
    quad([[a[0] + nx, a[1] + nz], [c[0] + nx, c[1] + nz], [c[0] - nx, c[1] - nz], [a[0] - nx, a[1] - nz]], [ga + .07, gc + .07, gc + .07, ga + .07], WATER);
  }
}
