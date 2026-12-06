import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import type { Builder, P2 } from '../vignette/geom';
import type { TerrainCity } from '../terrain/transport-data';

/**
 * Historic Fourth Ward Park's terraced rim: three granite tiers rising from the water, each a wall face
 * and a level ledge (the first a pale promenade, the others lawn). The ground cannot be dug here (the
 * ground cut takes only convex shapes, #858), so the tiers are built up from the water line instead:
 * the water sits on the measured ground and the rim climbs 3.3 m beside it, where the real ground then
 * rises past it. It is an artistic exaggeration of the measured depth for the look of the Commons
 * photos, not a measurement (docs/landmarks/old-fourth-ward.md). The tiers fade to nothing beside the
 * stage and the mapped walls, which are the park's own tiers there, and the outer faces go down to the
 * real ground, so the surroundings are untouched. Everything is drawn into the shared structures mesh.
 */
type Ground = (x: number, z: number) => number | null;
type Bounds = TerrainCity['bounds'];

const FACE = '#b9b6ab', COPING = '#dad6ca', PROMENADE = '#d9d5c9', LAWN = '#a9c085';
export const TIERS = { count: 3, rise: 1.1, width: 2.8, first: .6 };
const STAGE: P2 = [2445, -1567];
const STEP = 2.5;

const inside = (b: Bounds, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function resampleRing(ring: P2[]): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / STEP));
    for (let k = 0; k < n; k++) out.push([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]);
  }
  return out;
}

function offsetRing(ring: P2[], d: number): P2[] {
  let area = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area > 0 ? 1 : -1;
  return ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length];
    const nrm = (p0: P2, p1: P2): P2 => { const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; return [sgn * (p1[1] - p0[1]) / l, -sgn * (p1[0] - p0[0]) / l]; };
    const n1 = nrm(a, p), n2 = nrm(p, b);
    let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
    return [p[0] + mx * d, p[1] + mz * d] as P2;
  });
}

const wallNodes = (features.walls as { pts: number[][] }[]).flatMap(w => w.pts.map(p => [p[0], p[1]] as P2));

/** 1 where the tiers stand at full height, fading to 0 within 4 m of the stage's keep-out and the mapped walls. */
export function rimFade(x: number, z: number): number {
  const dStage = Math.hypot(x - STAGE[0], z - STAGE[1]);
  let dWall = Infinity;
  for (const [wx, wz] of wallNodes) dWall = Math.min(dWall, Math.hypot(x - wx, z - wz));
  return Math.min(clamp01((dStage - 12) / 4), clamp01((dWall - 4) / 3));
}

/** The nodes the tiers and their railings stand on, resampled every 2.5 m. */
export const rimRing = resampleRing(features.basin.ring as P2[]);
const nodeCount = rimRing.length;
/**
 * The fade at each node. Where the outermost offset folds back on itself (a concave corner of the shore,
 * where two non-adjacent edges cross), the tiers are dropped for that node and its neighbours.
 */
export const rimFadeNodes: number[] = (() => {
  const fade = rimRing.map(p => rimFade(p[0], p[1]));
  for (let k = 1; k <= TIERS.count; k++) {
  const outer = offsetRing(rimRing, TIERS.first + TIERS.width * k);
  for (let i = 0; i < nodeCount; i++) {
    const j = (i + 1) % nodeCount;
    const dot = (outer[j][0] - outer[i][0]) * (rimRing[j][0] - rimRing[i][0]) + (outer[j][1] - outer[i][1]) * (rimRing[j][1] - rimRing[i][1]);
    if (dot <= 0) for (const m of [(i + nodeCount - 1) % nodeCount, i, j, (j + 1) % nodeCount]) fade[m] = Math.min(fade[m], 0);
  }
  }
  return fade;
})();
/** The rim ring pushed `d` m outward, node for node with `rimRing`. */
export const rimOffset = (d: number) => offsetRing(rimRing, d);

export function drawTiers(b: Bounds, h: Ground, mesh: Builder) {
  const W = features.basin.waterY, { count, rise, width, first } = TIERS;
  const fade = rimFadeNodes;
  const starts = Array.from({ length: count }, (_, k) => offsetRing(rimRing, first + width * k));
  const ends = starts.map((_, k) => offsetRing(rimRing, first + width * (k + 1)));
  const n = rimRing.length;
  const y = (k: number, i: number) => W + rise * k * fade[i]; // k = 0 is the water line
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (!inside(b, (rimRing[i][0] + rimRing[j][0]) / 2, (rimRing[i][1] + rimRing[j][1]) / 2)) continue;
    if (fade[i] < .05 && fade[j] < .05) continue;
    for (let k = 1; k <= count; k++) {
      const Ai = starts[k - 1][i], Bi = starts[k - 1][j], Ao = ends[k - 1][i], Bo = ends[k - 1][j];
      const lowA = k === 1 ? W - .3 : y(k - 1, i), lowB = k === 1 ? W - .3 : y(k - 1, j);
      const topA = y(k, i), topB = y(k, j);
      // The face at the tier's inner edge, its coping, then the ledge.
      mesh.quad([Ai[0], lowA, Ai[1]], [Bi[0], lowB, Bi[1]], [Bi[0], topB, Bi[1]], [Ai[0], topA, Ai[1]], FACE);
      const cA = [Ai[0] + (Ao[0] - Ai[0]) * .12, Ai[1] + (Ao[1] - Ai[1]) * .12], cB = [Bi[0] + (Bo[0] - Bi[0]) * .12, Bi[1] + (Bo[1] - Bi[1]) * .12];
      mesh.quad([Ai[0], topA + .02, Ai[1]], [Bi[0], topB + .02, Bi[1]], [cB[0], topB + .02, cB[1]], [cA[0], topA + .02, cA[1]], COPING);
      mesh.quad([cA[0], topA + .01, cA[1]], [cB[0], topB + .01, cB[1]], [Bo[0], topB + .01, Bo[1]], [Ao[0], topA + .01, Ao[1]], k === 1 ? PROMENADE : LAWN);
      if (k === count) {
        // The outer face goes down to the real ground, seated below it, so the tier ends on the earth.
        // Off the board's ground (across the S6/S7 seam), the shore's own ground stands in.
        const ga = h(Ao[0], Ao[1]) ?? h(rimRing[i][0], rimRing[i][1]), gb = h(Bo[0], Bo[1]) ?? h(rimRing[j][0], rimRing[j][1]);
        if (ga !== null && gb !== null && (ga < topA - .05 || gb < topB - .05))
          mesh.quad([Ao[0], Math.min(ga, topA) - .4, Ao[1]], [Bo[0], Math.min(gb, topB) - .4, Bo[1]], [Bo[0], topB, Bo[1]], [Ao[0], topA, Ao[1]], FACE);
      }
    }
  }
}
