import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import type { TerrainCity } from '../terrain/transport-data';
import type { Builder, P2 } from '../vignette/geom';

/**
 * Historic Fourth Ward Park's stone: the granite walls round the bowl, the pond's curb and the
 * amphitheatre. Plan positions of the basin and the ten walls are reported (OSM). The 5 m board ground
 * smooths the walls into slopes, so each wall node carries the USGS 1 m DEM two metres either side of
 * it (pipeline/scripts/fourth_ward_park.py): the face runs from the low side's ground to the high
 * side's, and the pond's water line is the DEM's own (waterY). Wall thickness, the coping, the stone
 * colour, the stage's level and shape and the six risers are estimated from photographs; the stage and
 * fan are placed from aerial imagery (about 5 m) (docs/landmarks/old-fourth-ward.md).
 * Everything is drawn into the board's shared structures mesh: no draw call, no texture.
 */
type Ground = (x: number, z: number) => number | null;
type Wall = { low: number; pts: number[][] };

const WALL = '#b9b6ab', COPING = '#dad6ca', STAGE = '#cfcabf', TREAD = '#9bb27a', RISER = '#b3afa3';
const FAN = { rings: 6, r0: 7.5, dr: 3.2, half: 58 * Math.PI / 180 };
export const stage: P2 = [2445, -1567];

const inside = (b: TerrainCity['bounds'], x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

/** Each vertex pushed `d` m outward along the mitred normal of its two edges. */
function offsetRing(ring: P2[], d: number): P2[] {
  let area = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area > 0 ? 1 : -1;
  return ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length];
    const n = (p0: P2, p1: P2): P2 => { const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; return [sgn * (p1[1] - p0[1]) / l, -sgn * (p1[0] - p0[0]) / l]; };
    const n1 = n(a, p), n2 = n(p, b);
    let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
    return [p[0] + mx * d, p[1] + mz * d] as P2;
  });
}

/** True when the board owns any of the park (it straddles the S6/S7 seam, and only the part inside draws). */
export const touchesFourthWardPark = (b: TerrainCity['bounds']) => b.minX < 2510 && b.maxX > 2410 && b.minZ < -1560 && b.maxZ > -1730;

export function drawFourthWardPark(city: TerrainCity, ground: Ground, mesh: Builder) {
  const b = city.bounds;
  if (!touchesFourthWardPark(b)) return;
  const h = (x: number, z: number) => ground(x, z);

  // ---- the granite walls: a thick course from the low side's ground to the high side's, seated below both ----
  for (const wall of features.walls as Wall[]) {
    const line = wall.pts;
    for (let i = 0; i + 1 < line.length; i++) {
      const A = line[i], B = line[i + 1];
      if (!inside(b, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) continue;
      const nrm = (k: number): P2 => {
        const a = line[Math.max(0, k - 1)], c = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        return [-(c[1] - a[1]) / l * wall.low, (c[0] - a[0]) / l * wall.low];
      };
      const na = nrm(i), nb = nrm(i + 1);
      if (A[3] - A[2] < .5 && B[3] - B[2] < .5) continue;
      // The face on the low side of the line, the body (.6 m) back toward the high ground; both stand
      // from .5 m under the low ground up to the high ground, so nothing shows beneath the wall.
      const topA = A[3] + .08, topB = B[3] + .08, botA = A[2] - .5, botB = B[2] - .5;
      const F = (p: number[], n: P2, d: number) => [p[0] + n[0] * d, p[1] + n[1] * d];
      const a0 = F(A, na, .1), b0 = F(B, nb, .1), a1 = F(A, na, -.6), b1 = F(B, nb, -.6);
      mesh.quad([a0[0], botA, a0[1]], [b0[0], botB, b0[1]], [b0[0], topB, b0[1]], [a0[0], topA, a0[1]], WALL);
      mesh.quad([a0[0], topA, a0[1]], [b0[0], topB, b0[1]], [b1[0], topB, b1[1]], [a1[0], topA, a1[1]], COPING);
      mesh.quad([a1[0], botA, a1[1]], [a1[0], topA, a1[1]], [b1[0], topB, b1[1]], [b1[0], botB, b1[1]], WALL);
    }
  }

  // ---- the pond's curb at the water line (the DEM's own), a little outside the mapped edge ----
  const W = features.basin.waterY;
  const ring = features.basin.ring as P2[], inner = offsetRing(ring, .6), outer = offsetRing(ring, 1.3);
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length, A = inner[i], B = inner[j], C = outer[j], D = outer[i];
    if (!inside(b, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) continue;
    const ga = h(A[0], A[1]), gb = h(B[0], B[1]); if (ga === null || gb === null) continue;
    const ta = Math.max(ga, W + .35) + .06, tb = Math.max(gb, W + .35) + .06;
    mesh.quad([A[0], W - .3, A[1]], [B[0], W - .3, B[1]], [B[0], tb, B[1]], [A[0], ta, A[1]], WALL);
    mesh.quad([A[0], ta, A[1]], [B[0], tb, B[1]], [C[0], tb, C[1]], [D[0], ta, D[1]], COPING);
  }

  // ---- the amphitheatre: a pale paved stage at the water's south edge, grass terraces rising south ----
  const [sx, sz] = stage;
  if (!inside(b, sx, sz)) return;
  const polar = (rr: number, u: number): P2 => [sx + Math.sin(u) * rr, sz + Math.cos(u) * rr];
  const rim = Array.from({ length: 16 }, (_, k) => polar(FAN.r0, k / 16 * Math.PI * 2));
  const rimY = rim.map(p => h(p[0], p[1]));
  const centre = h(sx, sz);
  const g = Math.max(centre ?? -Infinity, ...rimY.map(y => y ?? -Infinity));
  if (!Number.isFinite(g)) return;
  const S = g + .12;
  const floor = Math.min(...rimY.map(y => y ?? g), g) - .5;
  for (let k = 0; k < 16; k++) {
    const p0 = rim[k], p1 = rim[(k + 1) % 16];
    mesh.tri([sx, S, sz], [p0[0], S, p0[1]], [p1[0], S, p1[1]], STAGE);
    mesh.quad([p0[0], floor, p0[1]], [p1[0], floor, p1[1]], [p1[0], S, p1[1]], [p0[0], S, p0[1]], WALL);
  }
  const segments = 14;
  let below = S;
  for (let k = 0; k < FAN.rings; k++) {
    const r = FAN.r0 + k * FAN.dr;
    // A terrace is level: as high as the ground at its back edge, and at least a step over the one below.
    let back = -Infinity;
    for (let s = 0; s <= segments; s++) {
      const p = polar(r + FAN.dr, -FAN.half + 2 * FAN.half * s / segments), y = h(p[0], p[1]);
      if (y !== null) back = Math.max(back, y);
    }
    if (!Number.isFinite(back)) continue;
    const y = Math.max(back + .03, below + .15);
    for (let s = 0; s < segments; s++) {
      const u0 = -FAN.half + 2 * FAN.half * s / segments, u1 = -FAN.half + 2 * FAN.half * (s + 1) / segments;
      const a = polar(r, u0), c = polar(r, u1), d = polar(r + FAN.dr, u1), e = polar(r + FAN.dr, u0);
      if ([a, c, d, e].some(([x, z]) => !inside(b, x, z))) continue;
      mesh.quad([a[0], y, a[1]], [c[0], y, c[1]], [d[0], y, d[1]], [e[0], y, e[1]], TREAD);
      mesh.quad([a[0], below, a[1]], [c[0], below, c[1]], [c[0], y, c[1]], [a[0], y, a[1]], RISER);
      // Under the tread, down to the ground, so no gap shows at the terrace's front or ends.
      const ga = h(a[0], a[1]), gc = h(c[0], c[1]);
      if (ga !== null && gc !== null && Math.min(ga, gc) < below - .05)
        mesh.quad([a[0], Math.min(ga, gc) - .3, a[1]], [c[0], Math.min(ga, gc) - .3, c[1]], [c[0], below, c[1]], [a[0], below, a[1]], RISER);
      if (s === 0 || s === segments - 1) {
        const [p, q] = s === 0 ? [a, e] : [c, d], gp = h(p[0], p[1]), gq = h(q[0], q[1]);
        if (gp !== null && gq !== null) mesh.quad([p[0], Math.min(gp, gq) - .3, p[1]], [q[0], Math.min(gp, gq) - .3, q[1]], [q[0], y, q[1]], [p[0], y, p[1]], RISER);
      }
    }
    below = y;
  }
}
