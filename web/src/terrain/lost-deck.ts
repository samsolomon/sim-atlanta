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

type Deck = { version: 1; board: string; gridSha256: string; stepM: number; rows: [number, number, number[]][] };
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
  const yields: { ring: [number, number][]; floor: () => number }[] = [];
  const walls: CutWall[] = [];
  for (const r of rail) {
    if (r.kind !== 'ground' || r.cls !== 'standard_gauge' || r.replaced || r.pts.length < 2) continue;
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
          const sp: [number, number] = [p[0] + nx * side * (halfM + 1), p[1] + nz * side * (halfM + 1)];
          const sq: [number, number] = [q[0] + nx * side * (halfM + 1), q[1] + nz * side * (halfM + 1)];
          const gp = ground(...sp), gq = ground(...sq);
          return { side, gp, gq, deep: gp !== null && gq !== null && raised(...sp) && raised(...sq) && Math.min(gp - bp, gq - bq) > 3 };
        });
        if (!sides.some(x => x.deep)) continue;
        const ring: [number, number][] = [
          [p[0] + nx * halfM, p[1] + nz * halfM], [q[0] + nx * halfM, q[1] + nz * halfM],
          [q[0] - nx * halfM, q[1] - nz * halfM], [p[0] - nx * halfM, p[1] - nz * halfM]];
        const floorY = Math.min(bp, bq) - 0.15;
        yields.push({ ring, floor: () => floorY });
        for (const x of sides) if (x.deep) walls.push({
          a: [p[0] + nx * x.side * (halfM + 0.05), p[1] + nz * x.side * (halfM + 0.05)],
          b: [q[0] + nx * x.side * (halfM + 0.05), q[1] + nz * x.side * (halfM + 0.05)],
          bed: [bp - 0.5, bq - 0.5], top: [x.gp! + 0.2, x.gq! + 0.2] });
      }
    }
  }
  return { yields, walls };
}
