import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import { hashStr, rng, type Builder, type P2 } from '../vignette/geom';
import { rimFade, rimFadeNodes, rimRing, rimOffset, TIERS } from './fourth-ward-park-tiers';
import { inCascade } from './fourth-ward-park-cascade';
import type { TerrainCity } from '../terrain/transport-data';

/**
 * Historic Fourth Ward Park, step 2: black steel railings on the wall tops, the curved concrete overlook
 * on the west bank, the fountain jet, and reeds and rocks along the water. The jet is the mapped fountain (OSM); the overlook's position is
 * read off aerial imagery (about 5 m); the railing height (1.0 m), the reed and rock
 * placement and the overlook's shape are estimates (docs/landmarks/old-fourth-ward.md). Static, drawn
 * into the board's shared structures mesh: no draw call, no texture.
 */
type Ground = (x: number, z: number) => number | null;
type Bounds = TerrainCity['bounds'];
type Wall = { low: number; pts: number[][] };

const STEEL = '#1d2024', CONCRETE = '#d7d3c8', FASCIA = '#bdb9ae', SPRAY = '#e6eef0';
const REED = ['#a7a368', '#85934f', '#b3a878'], ROCK = ['#8d8b84', '#7c7a74', '#9a978e'];
const RAIL_H = 1.0, MIN_DROP = 1.2;
/** The jet stands at the mapped fountain node (OSM), in the south bowl. */
export const jet = features.fountain as P2;
const STAGE_KEEP_OUT: [P2, number] = [[2445, -1567], 11];

const inside = (b: Bounds, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
const ring = features.basin.ring as P2[];
const W = features.basin.waterY;

/** The overlook's centre line: leaves the west bank heading east and curves south, 14 m of arc. */
export function overlookLine(): P2[] {
  const bank = ring.filter(p => p[1] > -1655 && p[1] < -1615).reduce((a, p) => (p[0] < a[0] ? p : a));
  const R = 16, sweep = 50 * Math.PI / 180, n = 14, out: P2[] = [];
  // Start a little inland so the deck meets the bank; the arc's centre lies south of the start.
  for (let k = 0; k <= n; k++) {
    const a = sweep * k / n;
    out.push([bank[0] - 2 + Math.sin(a) * R, bank[1] + (1 - Math.cos(a)) * R]);
  }
  return out;
}

function rails(mesh: Builder, pts: number[][], y: (i: number) => number) {
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i], base = y(i);
    mesh.quad([x - .03, base, z], [x + .03, base, z], [x + .03, base + RAIL_H, z], [x - .03, base + RAIL_H, z], STEEL);
    mesh.quad([x, base, z - .03], [x, base, z + .03], [x, base + RAIL_H, z + .03], [x, base + RAIL_H, z - .03], STEEL);
    if (i + 1 >= pts.length) continue;
    const [x2, z2] = pts[i + 1], base2 = y(i + 1);
    for (const f of [RAIL_H, RAIL_H * .5]) mesh.quad([x, base + f - .03, z], [x2, base2 + f - .03, z2], [x2, base2 + f + .03, z2], [x, base + f + .03, z], STEEL);
  }
}

export function drawFourthWardParkDetail(b: Bounds, h: Ground, mesh: Builder) {
  // ---- railings along the high edge of every wall that drops a person-height ----
  for (const wall of features.walls as Wall[]) {
    const line = wall.pts;
    for (let i = 0; i + 1 < line.length; i++) {
      const A = line[i], B = line[i + 1];
      if (!inside(b, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2) || inCascade((A[0] + B[0]) / 2, (A[1] + B[1]) / 2) || A[3] - A[2] < MIN_DROP || B[3] - B[2] < MIN_DROP) continue;
      const set = (k: number) => {
        const a = line[Math.max(0, k - 1)], c = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        return [line[k][0] + (c[1] - a[1]) / l * wall.low * .55, line[k][1] - (c[0] - a[0]) / l * wall.low * .55, line[k][3] + .08];
      };
      const p = set(i), q = set(i + 1);
      rails(mesh, [[p[0], p[1]], [q[0], q[1]]], k => (k === 0 ? p[2] : q[2]));
    }
  }

  // ---- the curved concrete overlook ----
  const mid = overlookLine();
  const first = mid[0], groundY = h(first[0], first[1]);
  if (groundY !== null) {
    const deckY = Math.max(groundY, W + TIERS.rise * rimFade(first[0], first[1])) + .12, half = 1.6;
    const sides = mid.map((p, i) => {
      const a = mid[Math.max(0, i - 1)], c = mid[Math.min(mid.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const nx = -(c[1] - a[1]) / l, nz = (c[0] - a[0]) / l;
      return { l: [p[0] + nx * half, p[1] + nz * half] as P2, r: [p[0] - nx * half, p[1] - nz * half] as P2 };
    });
    for (let i = 0; i + 1 < mid.length; i++) {
      const s = sides[i], t = sides[i + 1];
      if (!inside(b, mid[i][0], mid[i][1])) continue;
      mesh.quad([s.l[0], deckY, s.l[1]], [t.l[0], deckY, t.l[1]], [t.r[0], deckY, t.r[1]], [s.r[0], deckY, s.r[1]], CONCRETE);
      mesh.quad([s.l[0], W + .5, s.l[1]], [t.l[0], W + .5, t.l[1]], [t.l[0], deckY, t.l[1]], [s.l[0], deckY, s.l[1]], FASCIA);
      mesh.quad([t.r[0], W + .5, t.r[1]], [s.r[0], W + .5, s.r[1]], [s.r[0], deckY, s.r[1]], [t.r[0], deckY, t.r[1]], FASCIA);
    }
    const every = (side: 'l' | 'r') => sides.filter((_, i) => i % 2 === 0 && inside(b, mid[i][0], mid[i][1])).map(s => s[side]);
    for (const side of ['l', 'r'] as const) { const pts = every(side); rails(mesh, pts, () => deckY); }
    // Two piers where the deck stands over water, under its middle and its end.
    for (const k of [Math.floor(mid.length / 2), mid.length - 1]) {
      const [x, z] = mid[k];
      if (inside(b, x, z)) mesh.box(.7, deckY - (W - .3), .7, x, W - .3 + (deckY - (W - .3)) / 2, z, FASCIA);
    }
  }

  const overlook = overlookLine();
  // ---- railings on the tiers: at the water's edge (the first wall's top) and along the top tier's outer edge ----
  const nodes = rimRing.length;
  for (const [d, k] of [[TIERS.first + .2, 1], [TIERS.first + TIERS.width * TIERS.count - .3, TIERS.count]] as const) {
    const off = rimOffset(d);
    for (let i = 0; i < nodes; i++) {
      const j = (i + 1) % nodes, fi = rimFadeNodes[i], fj = rimFadeNodes[j];
      const mx = (off[i][0] + off[j][0]) / 2, mz = (off[i][1] + off[j][1]) / 2;
      // The overlook's entrance stays open: no rail within 2.6 m of the deck's first metres.
      if (fi < .5 || fj < .5 || !inside(b, mx, mz) || overlook.slice(0, 3).some(o => Math.hypot(mx - o[0], mz - o[1]) < 2.6)) continue;
      const yi = W + TIERS.rise * k * fi + .02, yj = W + TIERS.rise * k * fj + .02;
      rails(mesh, [off[i], off[j]], q => (q === 0 ? yi : yj));
    }
  }

  // ---- the fountain jet: a static spray rising from the water ----
  if (inside(b, jet[0], jet[1])) {
    const cone = (r: number, top: number) => {
      for (let k = 0; k < 6; k++) {
        const a0 = k / 6 * Math.PI * 2, a1 = (k + 1) / 6 * Math.PI * 2;
        mesh.tri([jet[0] + Math.cos(a0) * r, W, jet[1] + Math.sin(a0) * r], [jet[0] + Math.cos(a1) * r, W, jet[1] + Math.sin(a1) * r], [jet[0], W + top, jet[1]], SPRAY);
      }
    };
    cone(.35, 3.4); cone(1.1, 1.6);
  }

  // ---- reeds and rocks at the water's edge, instead of lawn to the water ----
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], c = ring[(i + 1) % n], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    for (let j = 0, t = 0; t < len; j++, t += 3.4) {
      // Seeded per element, so a board that skips some draws the rest exactly as a bigger board would.
      const rand = rng(hashStr(`fourth-ward-edge:${i}:${j}`));
      const f = t / len, x = a[0] + (c[0] - a[0]) * f, z = a[1] + (c[1] - a[1]) * f;
      const jx = x + (rand() - .5) * 1.4, jz = z + (rand() - .5) * 1.4;
      const pick = rand();
      if (!inside(b, jx, jz) || Math.hypot(jx - STAGE_KEEP_OUT[0][0], jz - STAGE_KEEP_OUT[0][1]) < STAGE_KEEP_OUT[1]) continue;
      const g = h(jx, jz); if (g === null) continue;
      const y = Math.max(g, W) - .05;
      if (pick < .7) {
        const col = REED[Math.floor(rand() * REED.length)], blades = 4 + Math.floor(rand() * 3);
        for (let k = 0; k < blades; k++) {
          const ang = rand() * Math.PI * 2, ht = .6 + rand() * .7, lean = (rand() - .5) * .5;
          const bx = jx + (rand() - .5) * .5, bz = jz + (rand() - .5) * .5;
          mesh.tri([bx - Math.cos(ang) * .06, y, bz - Math.sin(ang) * .06], [bx + Math.cos(ang) * .06, y, bz + Math.sin(ang) * .06], [bx + lean, y + ht, bz + lean * .6], col);
        }
      } else {
        const sx = .3 + rand() * .4, sy = .2 + rand() * .25, col = ROCK[Math.floor(rand() * ROCK.length)];
        const top = [jx, y + sy, jz], v = [[jx + sx, y, jz], [jx, y, jz + sx * .8], [jx - sx, y, jz], [jx, y, jz - sx * .8]];
        for (let k = 0; k < 4; k++) mesh.tri(v[k], v[(k + 1) % 4], top, col);
      }
    }
  }
}
