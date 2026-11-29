/**
 * Lost decks: ground the bare-earth DEM dropped because the lidar classed it as building. The
 * precinct round Georgia International Plaza, Andrew Young International Blvd, the arena forecourt
 * and the stadium's east side stands on decks over the rail (Red Deck and the rest); the DEM drew it
 * 10-21 m low, at the floor under them. The fixture carries the 2018 lidar's surface for those
 * ground nodes (city/fixtures/lost-deck-downtown.json, made from the USGS EPT: the lowest dense
 * return per 5 m node, classes ground, building and bridge deck), and it replaces the DEM there
 * before anything reads the ground. Real open cuts (the NS freight cut, the trench between the GWCC
 * halls) and the ground under road and rail bridges keep the DEM.
 */
import type { GroundManifest } from './grid';
import fixture from '../city/fixtures/lost-deck-downtown.json';

/** A wall vertex: x, z, deck top and ground at the foot (scene y), and the unit normal to the low side. */
type WallVertex = [number, number, number, number, number, number];
type Deck = { version: 1; board: string; gridSha256: string; stepM: number; rows: [number, number, number[]][]; walls?: WallVertex[][] };
const DECK = fixture as unknown as Deck;

/** Raise the lost-deck nodes in place (absolute NAVD88 dm, like the grid). Returns the bytes. */
export function lostDeckGround(manifest: GroundManifest, bytes: ArrayBuffer, deck: Deck = DECK) {
  if (deck.gridSha256 !== manifest.sha256 || deck.stepM !== manifest.stepM) return bytes;
  const data = new DataView(bytes), cols = manifest.cols, scale = manifest.scaleM;
  for (const [row, col, values] of deck.rows) {
    for (let k = 0; k < values.length; k++) {
      const at = (row * cols + col + k) * 2, dm = Math.round((values[k] / 10) / scale);
      if (data.getInt16(at, true) === manifest.noData) continue;
      data.setInt16(at, Math.max(dm, data.getInt16(at, true)), true);
    }
  }
  return bytes;
}

/** How many nodes the fixture raises (for checks). */
export const lostDeckNodes = DECK.rows.reduce((n, r) => n + r[2].length, 0);

/** Ground nodes the fixture raises, as row * cols + col. */
export function lostDeckNodeSet(manifest: { cols: number }, deck: Deck = DECK) {
  const set = new Set<number>();
  for (const [row, col, values] of deck.rows) for (let k = 0; k < values.length; k++) set.add(row * manifest.cols + col + k);
  return set;
}

type Run = { kind: string; cls: string; pts: readonly (readonly [number, number])[]; replaced?: boolean };
type Height = (x: number, z: number) => number | null;
export interface CutWall { a: [number, number]; b: [number, number]; bed: [number, number]; top: [number, number] }

/**
 * Where the raised deck now stands over a freight track (the rail cuts through the precinct), the
 * cut gets straight walls: the ground between them is lowered to the bed (a cutting yield, so its
 * edge is a clean vertical skirt, not a 5 m saw-tooth), and a concrete face is drawn on each side.
 * Only where the deck raise made the step: elsewhere the ground is as measured.
 */
export function deckCutWalls(rail: readonly Run[], ground: Height, raised: (x: number, z: number) => boolean, halfM = 6.5, stepM = 4) {
  const yields: { grade?: boolean; ring: [number, number][]; floor: () => number }[] = [];
  const walls: CutWall[] = [];
  const tracks = rail.filter(r => r.kind === 'ground' && r.cls === 'standard_gauge' && !r.replaced && r.pts.length > 1);
  /** Whether another track runs within `reach` of a point (the wall belongs to the outer track). */
  const otherTrack = (self: Run, x: number, z: number, reach: number) => tracks.some(r => r !== self && r.pts.some((p, i) => {
    if (i === 0) return false;
    const a = r.pts[i - 1], dx = p[0] - a[0], dz = p[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    return Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z) < reach;
  }));
  // The deck stands this far out from the wall (beyond the generator's 9 m rail band).
  const DECK_AT = 5;
  for (const r of tracks) {
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], len = Math.hypot(bx - ax, bz - az);
      if (len < 0.5) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len, nx = -dz, nz = dx;
      for (let s = 0; s < len - 0.01; s += stepM) {
        const e = Math.min(s + stepM, len);
        const p: [number, number] = [ax + dx * s, az + dz * s], q: [number, number] = [ax + dx * e, az + dz * e];
        const bp = ground(...p), bq = ground(...q);
        if (bp === null || bq === null) continue;
        const sides = [1, -1].map(side => {
          const out = (o: [number, number], d: number): [number, number] => [o[0] + nx * side * d, o[1] + nz * side * d];
          const sp = out(p, halfM + DECK_AT), sq = out(q, halfM + DECK_AT);
          const gp = ground(...sp), gq = ground(...sq);
          const outer = !otherTrack(r, ...out(p, halfM - 1), halfM - 1.5) && !otherTrack(r, ...out(q, halfM - 1), halfM - 1.5);
          return { side, out, gp, gq, deep: outer && gp !== null && gq !== null && raised(...sp) && raised(...sq) && Math.min(gp - bp, gq - bq) > 3 };
        });
        if (!sides.some(x => x.deep)) continue;
        const ring: [number, number][] = [
          [p[0] + nx * halfM, p[1] + nz * halfM], [q[0] + nx * halfM, q[1] + nz * halfM],
          [q[0] - nx * halfM, q[1] - nz * halfM], [p[0] - nx * halfM, p[1] - nz * halfM]];
        const floorY = Math.min(bp, bq) - 0.15;
        yields.push({ ring, floor: () => floorY });
        for (const x of sides) if (x.deep) {
          // The deck graded flat out to the wall's top: no bank behind the coping.
          const top = (x.gp! + x.gq!) / 2;
          yields.push({ grade: true, ring: [x.out(p, halfM), x.out(q, halfM), x.out(q, halfM + DECK_AT), x.out(p, halfM + DECK_AT)], floor: () => top });
          walls.push({ a: x.out(p, halfM + 0.05), b: x.out(q, halfM + 0.05), bed: [bp - 0.5, bq - 0.5], top: [x.gp! + 0.3, x.gq! + 0.3] });
        }
      }
    }
  }
  return { yields, walls };
}

/** Whether the fixture was made for this grid (it is applied, and its walls stand). */
export const lostDeckApplies = (manifest: Pick<GroundManifest, 'sha256' | 'stepM'>, deck: Deck = DECK) =>
  deck.gridSha256 === manifest.sha256 && deck.stepM === manifest.stepM;

/** How far either side of a deck-edge wall its yields reach: the deck graded flat to the wall top on
 * one side, the ground cut to the wall foot on the other, so the wall stands on a clean step. */
const WALL_BAND_M = 5;

/**
 * Retaining walls along the deck's edge (Sam, 2026-11-29): where the lidar shows a sheer edge with
 * more than 6 m of drop, the deck ends at a wall, not a bank. The fixture holds each wall's line
 * (a smooth contour of the deck's outline, every 2 m). Walls draw two-sided, a little above the deck.
 */
export function lostDeckWalls(manifest: Pick<GroundManifest, 'sha256' | 'stepM'>, deck: Deck = DECK) {
  const yields: { grade?: boolean; ring: [number, number][]; floor: () => number }[] = [];
  const walls: CutWall[] = [];
  if (!lostDeckApplies(manifest, deck)) return { yields, walls };
  for (const run of deck.walls ?? []) for (let i = 1; i < run.length; i++) {
    const [ax, az, at, af, anx, anz] = run[i - 1], [bx, bz, bt, bf, bnx, bnz] = run[i];
    const l = Math.hypot(anx + bnx, anz + bnz) || 1, nx = (anx + bnx) / l, nz = (anz + bnz) / l;
    const top = Math.max(at, bt), foot = Math.min(af, bf);
    if (top - foot < 1) continue;
    const off = (x: number, z: number, d: number): [number, number] => [x + nx * d, z + nz * d];
    yields.push({ grade: true, ring: [[ax, az], [bx, bz], off(bx, bz, -WALL_BAND_M), off(ax, az, -WALL_BAND_M)], floor: () => (at + bt) / 2 });
    yields.push({ ring: [[ax, az], off(ax, az, WALL_BAND_M), off(bx, bz, WALL_BAND_M), [bx, bz]], floor: () => foot - 0.05 });
    walls.push({ a: off(ax, az, 0.05), b: off(bx, bz, 0.05), bed: [af - 0.5, bf - 0.5], top: [at + 0.3, bt + 0.3] });
  }
  return { yields, walls };
}

type Pt = readonly [number, number];
function crossAt(p: Pt, q: Pt, a: Pt, b: Pt) {
  const r = [q[0] - p[0], q[1] - p[1]], s = [b[0] - a[0], b[1] - a[1]], d = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(d) < 1e-9) return null;
  const t = ((a[0] - p[0]) * s[1] - (a[1] - p[1]) * s[0]) / d, u = ((a[0] - p[0]) * r[1] - (a[1] - p[1]) * r[0]) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/**
 * At-grade roads split where they cross a deck-edge wall, a metre clear either side, so none drapes
 * down the wall: the deck piece ends at the wall top and the lower piece starts at its foot (the
 * service way off Andrew Young's west end, which OSM joins to the deck-level node).
 */
export function clipAtWalls<R extends { pts: [number, number][] }>(roads: readonly R[], deck: Deck = DECK, clearM = 1): R[] {
  const lines = (deck.walls ?? []).flatMap(run => run.slice(1).map((v, i) => [[run[i][0], run[i][1]], [v[0], v[1]]] as [Pt, Pt]));
  if (!lines.length) return [...roads];
  const out: R[] = [];
  for (const r of roads) {
    let piece: [number, number][] = [r.pts[0]];
    for (let i = 1; i < r.pts.length; i++) {
      const p = r.pts[i - 1], q = r.pts[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const ts = lines.map(([a, b]) => crossAt(p, q, a, b)).filter((t): t is number => t !== null).sort((x, y) => x - y);
      for (const t of ts) {
        const t0 = Math.max(0, t - clearM / len), t1 = Math.min(1, t + clearM / len);
        piece.push([p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0]);
        if (piece.length > 1) out.push({ ...r, pts: piece });
        piece = [[p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1]];
      }
      piece.push(q);
    }
    if (piece.length > 1) out.push({ ...r, pts: piece });
  }
  return out;
}
