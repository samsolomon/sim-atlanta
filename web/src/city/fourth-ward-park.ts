import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import type { TerrainCity } from '../terrain/transport-data';
import type { Builder, P2 } from '../vignette/geom';

/**
 * Historic Fourth Ward Park's stone: the pond's coping wall, the retaining walls round the bowl and the
 * amphitheatre's terraces. Plan positions of the basin and the walls are reported (OSM). Wall and coping
 * heights are not mapped: a retaining wall spans the ground a metre either side of it, so its height is
 * measured from the 5 m ground; the coping height (0.5 m) is estimated from street imagery. The
 * amphitheatre is not in OSM: its stage and fan are placed from aerial imagery (about 5 m) and its
 * terrace count and risers (0.45 m) are estimated (docs/landmarks/old-fourth-ward.md).
 * Everything is drawn into the board's shared structures mesh: no draw call, no texture.
 */
type Ground = (x: number, z: number) => number | null;

const GRANITE = '#8f8c85', COPING = '#cdc7ba', STAGE = '#b99a8c', TREAD = '#9bb27a', RISER = '#a29e95';
const RIM_UP = .5, RIM_OUT = 1.1, COPING_W = .6, STEP = 2.5;
/** The stage's centre and the fan's facing (south), from the aerial: the basin's south end. */
export const stage: P2 = [2445, -1567];
const FAN = { rings: 6, r0: 9, dr: 3.2, tread: 2.3, half: 58 * Math.PI / 180, riser: .45 };

const inside = (b: TerrainCity['bounds'], x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

/** Points every `STEP` m along a polyline. */
function resample(pts: P2[]): P2[] {
  const out: P2[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / STEP));
    for (let k = 0; k < n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  out.push(pts.at(-1)!);
  return out;
}

/** True when the board owns any of the park (it straddles the S6/S7 seam, and only the part inside draws). */
export const touchesFourthWardPark = (b: TerrainCity['bounds']) => b.minX < 2510 && b.maxX > 2410 && b.minZ < -1560 && b.maxZ > -1730;

export function drawFourthWardPark(city: TerrainCity, ground: Ground, mesh: Builder) {
  const b = city.bounds;
  if (!touchesFourthWardPark(b)) return;
  const h = (x: number, z: number) => ground(x, z);

  // ---- retaining walls: a face between the ground a metre uphill and a metre downhill of the line ----
  for (const wall of features.walls) {
    const line = resample(wall.pts as P2[]);
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1];
      if (!inside(b, (ax + bx) / 2, (az + bz) / 2)) continue;
      const len = Math.hypot(bx - ax, bz - az); if (len < .5) continue;
      const nx = -(bz - az) / len, nz = (bx - ax) / len, mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const p = h(mx + nx, mz + nz), q = h(mx - nx, mz - nz);
      if (p === null || q === null || Math.abs(p - q) < .3) continue;
      // n points to the high side when p > q; orient the face's normal toward the low side.
      const s = p > q ? -1 : 1, low = Math.min(p, q), high = Math.max(p, q);
      const ya = h(ax, az), yb = h(bx, bz); if (ya === null || yb === null) continue;
      const bottom = low - .1, top = Math.min(high, low + 4) + .1;
      const lowSide = [nx * s * .25, nz * s * .25];
      const A = [ax + lowSide[0], az + lowSide[1]], B = [bx + lowSide[0], bz + lowSide[1]];
      mesh.quad([A[0], bottom, A[1]], [B[0], bottom, B[1]], [B[0], top, B[1]], [A[0], top, A[1]], GRANITE);
      mesh.quad([A[0], top, A[1]], [B[0], top, B[1]], [B[0] - lowSide[0] * 2.4, top + .02, B[1] - lowSide[1] * 2.4], [A[0] - lowSide[0] * 2.4, top + .02, A[1] - lowSide[1] * 2.4], COPING);
    }
  }

  // ---- the pond's coping wall, a little outside the mapped water edge ----
  const ring = features.basin.ring as P2[];
  let cx = 0, cz = 0; for (const [x, z] of ring) { cx += x; cz += z; }
  cx /= ring.length; cz /= ring.length;
  const edge = resample([...ring, ring[0]]);
  for (let i = 0; i + 1 < edge.length; i++) {
    const [ax, az] = edge[i], [bx, bz] = edge[i + 1];
    const push = (x: number, z: number): P2 => { const d = Math.hypot(x - cx, z - cz) || 1; return [x + (x - cx) / d * RIM_OUT, z + (z - cz) / d * RIM_OUT]; };
    const A = push(ax, az), B = push(bx, bz);
    if (!inside(b, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) continue; // the segment belongs to the board holding its middle
    const ya = h(A[0], A[1]), yb = h(B[0], B[1]); if (ya === null || yb === null) continue;
    const water = Math.min(h(ax, az) ?? ya, h(bx, bz) ?? yb);
    mesh.quad([A[0], water - .1, A[1]], [B[0], water - .1, B[1]], [B[0], water + RIM_UP, B[1]], [A[0], water + RIM_UP, A[1]], GRANITE);
    const ox = (A[0] - ax) / RIM_OUT * COPING_W, oz = (A[1] - az) / RIM_OUT * COPING_W;
    mesh.quad([A[0], water + RIM_UP, A[1]], [B[0], water + RIM_UP, B[1]], [B[0] + ox, water + RIM_UP + .01, B[1] + oz], [A[0] + ox, water + RIM_UP + .01, A[1] + oz], COPING);
  }

  // ---- the amphitheatre: a paved stage on the pond's south shore and a fan of grass terraces ----
  const [sx, sz] = stage;
  if (inside(b, sx, sz)) {
    // A flat stage at the highest ground under it, so no slope pokes through.
    const rim = Array.from({ length: 16 }, (_, k) => h(sx + Math.cos(k / 16 * Math.PI * 2) * 7, sz + Math.sin(k / 16 * Math.PI * 2) * 7));
    const g = Math.max(h(sx, sz) ?? -Infinity, ...rim.map(y => y ?? -Infinity));
    if (Number.isFinite(g)) for (let k = 0; k < 16; k++) {
      const a0 = k / 16 * Math.PI * 2, a1 = (k + 1) / 16 * Math.PI * 2;
      mesh.tri([sx, g + .12, sz], [sx + Math.cos(a0) * 7, g + .12, sz + Math.sin(a0) * 7], [sx + Math.cos(a1) * 7, g + .12, sz + Math.sin(a1) * 7], STAGE);
    }
    // A skirt round the disc, down to the lowest ground under its rim (at most 3 m), so no edge floats over the pond.
    const floor = Math.max(g - 3, Math.min(...rim.map(y => y ?? g)) - .1);
    if (floor < g - .05) for (let k = 0; k < 16; k++) {
      const a0 = k / 16 * Math.PI * 2, a1 = (k + 1) / 16 * Math.PI * 2;
      const p0: P2 = [sx + Math.cos(a0) * 7, sz + Math.sin(a0) * 7], p1: P2 = [sx + Math.cos(a1) * 7, sz + Math.sin(a1) * 7];
      mesh.quad([p0[0], floor, p0[1]], [p1[0], floor, p1[1]], [p1[0], g + .12, p1[1]], [p0[0], g + .12, p0[1]], RISER);
    }
    const segments = 14;
    for (let ring = 0; ring < FAN.rings; ring++) {
      const r = FAN.r0 + ring * FAN.dr;
      for (let k = 0; k < segments; k++) {
        const u0 = -FAN.half + (2 * FAN.half) * k / segments, u1 = -FAN.half + (2 * FAN.half) * (k + 1) / segments;
        // The fan faces south (+z): angle 0 points along +z.
        const P = (rr: number, u: number): P2 => [sx + Math.sin(u) * rr, sz + Math.cos(u) * rr];
        const pts = [P(r, u0), P(r, u1), P(r + FAN.tread, u1), P(r + FAN.tread, u0)];
        if (pts.some(([x, z]) => !inside(b, x, z))) continue;
        const ys = pts.map(([x, z]) => h(x, z));
        if (ys.some(y => y === null)) continue;
        const lift = FAN.riser * (ring + 1) * .2;
        const T = pts.map(([x, z], i) => [x, ys[i]! + .08 + lift, z]);
        mesh.quad(T[0], T[1], T[2], T[3], TREAD);
        mesh.quad([pts[0][0], ys[0]! - .1 + lift, pts[0][1]], [pts[1][0], ys[1]! - .1 + lift, pts[1][1]], T[1], T[0], RISER);
      }
    }
  }
}
