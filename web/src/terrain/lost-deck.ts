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
import { footprintContains, yieldPlanes } from './surface-build';
import { pointInRing } from '../vignette/geom';
import fixture from '../city/fixtures/lost-deck-downtown.json';

/** A wall vertex: x, z, deck top and ground at the foot (scene y), and the unit normal to the low side. */
type WallVertex = [number, number, number, number, number, number];
type Deck = { version: 1; board: string; gridSha256: string; stepM: number; rows: [number, number, number[]][]; walls?: WallVertex[][];
  /** x0, x1, z0, z1 where the grid was made to agree with the walls (lost_deck.py snap_to_walls). */
  snapped?: number[] };
const DECK = fixture as unknown as Deck;

/** The one switch for everything that stands on the raised deck: the ground, its walls and track
 * cuts, the seated junction, and every covered span, portal and freight ghost
 * (city/covered-span.ts). Off since 2026-12-01 (Sam:
 * release 27 ships without it): the raise buried the Congress Center's entrance canopies. It comes
 * back once that frontage stands on the deck. Tests turn it on; so does `&deck=on` on a dev server. */
export const lostDeck = { on: false };

/** The Congress Center's forecourt, scene y: no raised ground passes it along the two south
 * entrances (lost_deck.py GWCC_FRONTS), and the landmark stands their doors on it. */
export const GWCC_FRONT_Y = -2.4;

/** Raise the lost-deck nodes in place (absolute NAVD88 dm, like the grid). Returns the bytes. */
export function lostDeckGround(manifest: GroundManifest, bytes: ArrayBuffer, deck: Deck = DECK) {
  if (!lostDeckApplies(manifest, deck)) return bytes;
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

/** Ground nodes the fixture raises, as row * cols + col: none while the deck is switched off. */
export function lostDeckNodeSet(manifest: { cols: number }, deck: Deck = DECK) {
  const set = new Set<number>();
  if (!lostDeck.on) return set;
  for (const [row, col, values] of deck.rows) for (let k = 0; k < values.length; k++) set.add(row * manifest.cols + col + k);
  return set;
}

type Run = { kind: string; cls: string; pts: readonly (readonly [number, number])[]; replaced?: boolean };
type Height = (x: number, z: number) => number | null;
export interface CutWall { a: [number, number]; b: [number, number]; bed: [number, number]; top: [number, number] }
/** Every step these walls stand on is metres high: its own vertices, so no shading teeth. */
const crisp = <Y extends object>(yields: Y[]): (Y & { crisp?: boolean })[] => yields.map(y => ({ ...y, crisp: true }));

/**
 * Where the raised deck now stands over a freight track (the rail cuts through the precinct), the
 * cut gets straight walls: the ground between them is lowered to the bed (a cutting yield, so its
 * edge is a clean vertical skirt, not a 5 m saw-tooth), and a concrete face is drawn on each side.
 * Only where the deck raise made the step: elsewhere the ground is as measured.
 */
/**
 * Track runs joined end to end where one continues another (ends within 0.5 m, heading within 30
 * degrees, and no third run at the joint): one wall and one coping line along the whole track, not
 * two overlapping ones with a step at the joint.
 */
function chainRuns(runs: readonly Run[]): Run[] {
  const key = (p: readonly [number, number]) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
  const at = new Map<string, number[]>();
  runs.forEach((r, i) => { for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) at.set(key(p), [...(at.get(key(p)) ?? []), i]); });
  const used = new Set<number>(), out: Run[] = [];
  const heading = (a: readonly [number, number], b: readonly [number, number]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let i = 0; i < runs.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    let pts = [...runs[i].pts] as [number, number][];
    for (const forward of [true, false]) {
      for (;;) {
        const end = forward ? pts[pts.length - 1] : pts[0], prev = forward ? pts[pts.length - 2] : pts[1];
        const there = (at.get(key(end)) ?? []).filter(k => !used.has(k));
        if (there.length !== 1 || (at.get(key(end)) ?? []).length !== 2) break;
        const k = there[0], o = runs[k].pts as [number, number][];
        const next = Math.hypot(o[0][0] - end[0], o[0][1] - end[1]) < 0.5 ? o : [...o].reverse();
        const h0 = heading(prev, end), h1 = heading(next[0], next[1]);
        if (h0[0] * h1[0] + h0[1] * h1[1] < Math.cos(Math.PI / 6)) break;
        used.add(k);
        pts = forward ? [...pts, ...next.slice(1)] : [...[...next].reverse().slice(0, -1), ...pts];
      }
    }
    out.push({ ...runs[i], pts });
  }
  return out;
}

export function deckCutWalls(rail: readonly Run[], ground: Height, raised: (x: number, z: number) => boolean, halfM = 6.5, stepM = 4,
  decks: (x: number, z: number) => boolean = () => false) {
  const yields: { grade?: boolean; ring: [number, number][]; floor: (x: number, z: number, orig?: number) => number }[] = [];
  const walls: CutWall[] = [];
  const tracks = chainRuns(rail.filter(r => r.kind === 'ground' && r.cls === 'standard_gauge' && !r.replaced && r.pts.length > 1));
  /** Whether another track runs within `reach` of a point (the wall belongs to the outer track). */
  const trackIndex = segmentIndex(tracks);
  const otherTrack = (self: Run, x: number, z: number, reach: number) => trackIndex(x, z, reach, self);
  // The deck is read this far out from the wall (beyond the generator's 9 m rail band) and graded
  // flat over FLAT_M behind the coping.
  const DECK_AT = 5, FLAT_M = 15, FLAT_IN_M = 6;
  const built: [number, number][][] = [];
  const segDistance = (p: [number, number], a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dz - p[1]);
  };
  for (const r of tracks) {
    // One side of one track: its pieces, and one level coping for each unbroken stretch of them.
    for (const side of [1, -1]) {
      type Piece = { p: [number, number]; q: [number, number]; bp: number; bq: number; top: number;
        out: (o: [number, number], d: number) => [number, number]; op: (d: number) => [number, number]; oq: (d: number) => [number, number] };
      const stretches: Piece[][] = [[]];
      // Normals mitred at the track's vertices and blended along each segment: a piece's offsets
      // depend only on its two stations, so neighbouring rings share their edges exactly (square
      // pieces round a bend overlapped on one side and left wedges on the other: a saw-tooth at the
      // flat deck's outer edge, about 4 m apart).
      const segN = r.pts.slice(1).map((b, i) => { const a = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
      const vertN = r.pts.map((_, i) => {
        const a = segN[Math.max(0, i - 1)], b = segN[Math.min(segN.length - 1, i)], x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z) || 1;
        return [x / l, z / l];
      });
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], len = Math.hypot(bx - ax, bz - az);
        if (len < 0.5) continue;
        const dx = (bx - ax) / len, dz = (bz - az) / len, nx = -dz, nz = dx;
        const out = (o: [number, number], d: number): [number, number] => [o[0] + nx * side * d, o[1] + nz * side * d];
        const normalAt = (t: number) => {
          const x = vertN[i - 1][0] * (1 - t) + vertN[i][0] * t, z = vertN[i - 1][1] * (1 - t) + vertN[i][1] * t, l = Math.hypot(x, z) || 1;
          return [x / l * side, z / l * side];
        };
        for (let s = 0; s < len - 0.01; s += stepM) {
          const e = Math.min(s + stepM, len);
          const p: [number, number] = [ax + dx * s, az + dz * s], q: [number, number] = [ax + dx * e, az + dz * e];
          const np = normalAt(s / len), nq = normalAt(e / len);
          const op = (d: number): [number, number] => [p[0] + np[0] * d, p[1] + np[1] * d];
          const oq = (d: number): [number, number] => [q[0] + nq[0] * d, q[1] + nq[1] * d];
          // The bed under the piece: the lowest ground along it, not only at its ends. A piece ending at
          // a portal mouth read the plaza deck over the mouth as its bed and failed the 3 m test, so the
          // wall stopped 3.4 m short of the headwall over a pit (coordinator, 2026-11-30).
          let bp = ground(...p), bq = ground(...q);
          if (bp !== null && bq !== null) for (let t = 1; t < e - s; t += 1) {
            const h = ground(ax + dx * (s + t), az + dz * (s + t));
            if (h !== null && h < Math.max(bp, bq)) { if (bp > bq) bp = h; else bq = h; }
          }
          const sp = out(p, halfM + DECK_AT), sq = out(q, halfM + DECK_AT);
          const gp = ground(...sp), gq = ground(...sq);
          // Cheap tests first (most of the board's track has no raised deck beside it), then: no other
          // track anywhere under the wall or the flat deck behind it, and no bridge.
          const strip: [number, number][] = [out(p, halfM), out(q, halfM), out(q, halfM + FLAT_M), out(p, halfM + FLAT_M)];
          const deep = bp !== null && bq !== null && gp !== null && gq !== null && raised(...sp) && raised(...sq) && Math.min(gp - bp, gq - bq) > 3 &&
            [halfM - 1, halfM + 4, halfM + 9, halfM + FLAT_M - 1].every(d => !otherTrack(r, ...out(p, d), halfM - 1.5) && !otherTrack(r, ...out(q, d), halfM - 1.5)) &&
            !ringNear(strip, decks);
          if (!deep) { if (stretches[stretches.length - 1].length) stretches.push([]); continue; }
          stretches[stretches.length - 1].push({ p, q, bp: bp!, bq: bq!, top: (gp! + gq!) / 2, out, op, oq });
        }
      }
      for (const st of stretches) {
        if (!st.length) continue;
        // The coping runs straight along the stretch (a least-squares line through the deck heights
        // beside it), so it follows the deck's own gentle grade: a level coping stepped against it.
        const at: number[] = [];
        let run = 0;
        for (const x of st) { at.push(run + Math.hypot(x.q[0] - x.p[0], x.q[1] - x.p[1]) / 2); run += Math.hypot(x.q[0] - x.p[0], x.q[1] - x.p[1]); }
        const n = st.length, ms = at.reduce((t, v) => t + v, 0) / n, mt = st.reduce((t, x) => t + x.top, 0) / n;
        const vs = at.reduce((t, v) => t + (v - ms) ** 2, 0);
        const slope = vs > 1e-6 ? at.reduce((t, v, k) => t + (v - ms) * (st[k].top - mt), 0) / vs : 0;
        const line = (d: number) => mt + slope * (d - ms);
        let from = 0;
        for (const [k, x] of st.entries()) {
          // A wall another track already raised here (two tracks' walls within 1.5 m): one wall, one deck.
          const mid: [number, number] = x.op(halfM).map((v, i) => (v + x.oq(halfM)[i]) / 2) as [number, number];
          if (built.some(([a, b]) => segDistance(mid, a, b) < 1.5)) { from += Math.hypot(x.q[0] - x.p[0], x.q[1] - x.p[1]); continue; }
          built.push([x.op(halfM), x.oq(halfM)]);
          const len = Math.hypot(x.q[0] - x.p[0], x.q[1] - x.p[1]), cp = line(from), cq = line(from + len), coping = line(at[k]);
          from += len;
          // One floor across the whole cut, not a step beside the next track. The corridor reached
          // only halfM in from this (the outer) track, so its edge stood 1.6 m beside the middle
          // track, 0.4 m below the uncut ground past it, and the diverging track's ballast was draped
          // up over the step (rails 0.16 m apart where two strips cross: south portal, 2026-11-30).
          // It now reaches past every track that follows in the cut, at the lowest of their beds, and
          // blends back to the ground over CUT_BLEND_M.
          let bed = Math.min(x.bp, x.bq), inner = halfM;
          for (let d = -1, gap = 0; d > -halfM - CUT_REACH_M && gap < CUT_GAP_M; d -= 0.5) {
            let hit = false;
            for (const o of [x.p, x.q]) {
              const [sx, sz] = x.out(o, d);
              if (!trackIndex(sx, sz, 0.75, r)) continue;
              hit = true;
              const h = ground(sx, sz);
              if (h !== null && h < bed) bed = h;
            }
            if (hit) { gap = 0; inner = Math.max(inner, -d + CUT_SHOULDER_M); } else gap += 0.5;
          }
          const floorY = bed - 0.15;
          // Only across open track bed: no deck near, and no bank or plaza rising more than
          // CUT_LIFT_M over the floor anywhere out to the blend's edge (the mouths sit under the deck).
          if (inner > halfM) {
            const ext: [number, number][] = [x.op(-halfM), x.oq(-halfM), x.oq(-inner - CUT_BLEND_M), x.op(-inner - CUT_BLEND_M)];
            let open = !ringNear(ext, decks);
            for (let d = -halfM; open && d >= -inner - CUT_BLEND_M; d -= 0.5) for (const o of [x.p, x.q]) {
              const h = ground(...x.out(o, d));
              if (h === null || h > floorY + CUT_LIFT_M) open = false;
            }
            if (!open) { inner = halfM; bed = Math.min(x.bp, x.bq); }
          }
          const level = inner > halfM ? floorY : Math.min(x.bp, x.bq) - 0.15;
          // The corridor cut, out to the wall on this side and past the cut's last track on the other.
          yields.push({ ring: [x.op(halfM), x.oq(halfM), x.oq(-inner), x.op(-inner)], floor: () => level });
          if (inner > halfM) {
            const [ix, iz] = x.out(x.p, -inner), [nx, nz] = x.out([0, 0], -1);
            const past = (px: number, pz: number) => (px - ix) * nx + (pz - iz) * nz;
            yields.push({ ring: [x.op(-inner), x.oq(-inner), x.oq(-inner - CUT_BLEND_M), x.op(-inner - CUT_BLEND_M)],
              floor: (px, pz, orig) => orig === undefined ? floorY : Math.min(orig, toward(floorY, orig, blend(past(px, pz), CUT_BLEND_M, 0))) });
          }
          // Flat behind the coping, then back to the deck's own height by the strip's outer edge.
          const [ox, oz] = x.out([0, 0], 1), [wx, wz] = x.out(x.p, halfM);
          const offWall = (px: number, pz: number) => (px - wx) * ox + (pz - wz) * oz;
          // The deck side starts SEAM_M beyond the cut (see lostDeckWalls: a shared edge took the bed).
          // Flat to FLAT_IN_M, then a second ring blends back to the deck: its inner edge is a row of
          // vertices, so the flat part stays flat (one ring ramped straight from coping to deck).
          yields.push({ grade: true, ring: [x.op(halfM + SEAM_M), x.oq(halfM + SEAM_M), x.oq(halfM + FLAT_IN_M), x.op(halfM + FLAT_IN_M)], floor: () => coping });
          yields.push({ grade: true, ring: [x.op(halfM + FLAT_IN_M), x.oq(halfM + FLAT_IN_M), x.oq(halfM + FLAT_M), x.op(halfM + FLAT_M)], floor: (px, pz, orig) => toward(coping, orig, blend(offWall(px, pz) - FLAT_IN_M, FLAT_M - FLAT_IN_M, 0)) });
          // The face stands on the cut side of the 2 cm seam, so the seam's near-vertical sliver of
          // ground is behind it (in front, it showed as a row of green teeth up the wall: Sam's creases).
          walls.push({ a: x.op(halfM - 0.03), b: x.oq(halfM - 0.03), bed: [x.bp - 0.5, x.bq - 0.5], top: [cp + 0.3, cq + 0.3] });
        }
      }
    }
  }
  return { yields: crisp(yields), walls };
}

/** The ground with the corridor cuts applied (the lowest cut floor over a point, where under it):
 * what a portal's apron reads, so it lies under the tracks' own bed and not the uncut ground's
 * (0.29 m over it at the south portal: green between the recess tracks, 2026-11-30). */
export function cutGround(ground: Height, yields: readonly { grade?: boolean; ring: [number, number][]; floor: (x: number, z: number, orig?: number) => number }[]): Height {
  const cuts = yields.filter(y => !y.grade).map(y => {
    const xs = y.ring.map(p => p[0]), zs = y.ring.map(p => p[1]);
    return { y, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  });
  return (x, z) => {
    const g = ground(x, z);
    if (g === null) return null;
    let h = g;
    for (const { y, box } of cuts) {
      if (x < box[0] || x > box[1] || z < box[2] || z > box[3] || !pointInRing(x, z, y.ring)) continue;
      h = Math.min(h, y.floor(x, z, g));
    }
    return h;
  };
}

/** Wall runs that meet end to end (the contour split them) joined into one, so their corner is
 * mitred like any other and no column of ground stands in it. */
function joinWallRuns(runs: readonly WallVertex[][]): WallVertex[][] {
  const out = runs.map(r => [...r]);
  const near = (a: WallVertex, b: WallVertex) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 0; i < out.length && !merged; i++) for (let j = 0; j < out.length && !merged; j++) {
      if (i === j) continue;
      const a = out[i], b = out[j];
      if (near(a[a.length - 1], b[0])) { out[i] = [...a, ...b.slice(1)]; out.splice(j, 1); merged = true; }
      else if (near(a[a.length - 1], b[b.length - 1])) { out[i] = [...a, ...[...b].reverse().slice(1)]; out.splice(j, 1); merged = true; }
    }
  }
  return out;
}

/** Whether the deck is switched on and the fixture was made for this grid (it is applied, and its
 * walls stand). */
export const lostDeckApplies = (manifest: Pick<GroundManifest, 'sha256' | 'stepM'>, deck: Deck = DECK) =>
  lostDeck.on && deck.gridSha256 === manifest.sha256 && deck.stepM === manifest.stepM;

/** 0 on the wall's side of a band, 1 at its outer edge: flat for the first `flat` of it, then a smooth
 * blend back to the ground's own height, so a band leaves no skirt at its outer edge. */
const blend = (d: number, width: number, flat = 0.4) => {
  const t = Math.max(0, Math.min(1, (d / width - flat) / (1 - flat)));
  return t * t * (3 - 2 * t);
};
/** A cut corridor reaches past neighbouring tracks up to CUT_REACH_M beyond its own half-width,
 * while they follow within CUT_GAP_M of each other, CUT_SHOULDER_M past the last; then blends out. */
const CUT_REACH_M = 14, CUT_GAP_M = 6, CUT_SHOULDER_M = 2.5, CUT_BLEND_M = 3, CUT_LIFT_M = 1;
const toward = (base: number, orig: number | undefined, w: number) => (orig === undefined ? base : base + (orig - base) * w);

/** How far either side of a deck-edge wall its yields reach: the deck graded flat to the wall top on
 * one side, the ground cut to the wall foot on the other, so the wall stands on a clean step. */
const WALL_BAND_M = 5;
/** The gap between a wall's two yield bands, inside the wall (its face stands 0.05 m out). */
const SEAM_M = 0.02;
/** Each wall band is flat out to this, then blends back to the ground. */
const BAND_IN_M = 2;
/** Where the grid agrees with the walls, the bands are flat past a 5 m cell's diagonal (7.1 m): a
 * cell the wall crosses has nodes on both sides, and a blend nearer than that drew its slope as a
 * pit behind the coping and a tooth at the foot, every 5 m along a diagonal wall. */
const SNAPPED_IN_M = 7.5, SNAPPED_BAND_M = 10;

/**
 * Retaining walls along the deck's edge (Sam, 2026-11-29): where the lidar shows a sheer edge with
 * more than 6 m of drop, the deck ends at a wall, not a bank. The fixture holds each wall's line
 * (a smooth contour of the deck's outline, every 2 m). Walls draw two-sided, a little above the deck.
 */
export function lostDeckWalls(manifest: Pick<GroundManifest, 'sha256' | 'stepM'>, deck: Deck = DECK, decks: (x: number, z: number) => boolean = () => false) {
  const yields: { grade?: boolean; ring: [number, number][]; floor: (x: number, z: number, orig?: number) => number }[] = [];
  const walls: CutWall[] = [];
  if (!lostDeckApplies(manifest, deck)) return { yields, walls };
  for (const run of joinWallRuns(deck.walls ?? [])) {
    // Mitred offsets: neighbouring pieces share their edges exactly, so no wedge of ground is left
    // standing at a joint (a spike in front of the wall).
    const n = run.length;
    const segN = run.slice(1).map((v, i) => {
      const dx = v[0] - run[i][0], dz = v[1] - run[i][1], l = Math.hypot(dx, dz) || 1;
      let nx = -dz / l, nz = dx / l;
      if (nx * (run[i][4] + v[4]) + nz * (run[i][5] + v[5]) < 0) { nx = -nx; nz = -nz; } // toward the low side
      return [nx, nz];
    });
    const miter = run.map((_, i) => {
      const a = segN[Math.max(0, i - 1)], b = segN[Math.min(segN.length - 1, i)];
      let mx = a[0] + b[0], mz = a[1] + b[1];
      const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
      const k = 1 / Math.max(0.5, mx * b[0] + mz * b[1]);
      return [mx * k, mz * k];
    });
    const off = (i: number, d: number): [number, number] => [run[i][0] + miter[i][0] * d, run[i][1] + miter[i][1] * d];
    for (let i = 1; i < n; i++) {
      const [ax, az, at, af] = run[i - 1], [bx, bz, bt, bf] = run[i];
      if (Math.max(at, bt) - Math.min(af, bf) < 1) continue;
      const [x0, x1, z0, z1] = deck.snapped ?? [], mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const wide = mx >= x0 && mx <= x1 && mz >= z0 && mz <= z1;
      const inM = wide ? SNAPPED_IN_M : BAND_IN_M, bandM = wide ? SNAPPED_BAND_M : WALL_BAND_M;
      // Heights run straight along the piece, so neighbours meet at the same height.
      const along = (x: number, z: number) => {
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        return Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      };
      // The deck side starts SEAM_M inside the wall line: a vertex the two bands shared took the lower
      // floor, so the deck's first 5 m cell sloped down to the foot (a saw-tooth seam). Apart, the
      // step is a vertical face inside the wall's thickness, behind its face.
      const high: [number, number][] = [off(i - 1, -SEAM_M), off(i, -SEAM_M), off(i, -bandM), off(i - 1, -bandM)];
      const low: [number, number][] = [[ax, az], off(i - 1, bandM), off(i, bandM), [bx, bz]];
      if (ringNear(high, decks) || ringNear(low, decks)) continue;
      // Each band is a flat ring out to inM and a blend ring beyond (a vertex row between).
      const highIn: [number, number][] = [off(i - 1, -SEAM_M), off(i, -SEAM_M), off(i, -inM), off(i - 1, -inM)];
      const highOut: [number, number][] = [off(i - 1, -inM), off(i, -inM), off(i, -bandM), off(i - 1, -bandM)];
      const lowIn: [number, number][] = [[ax, az], off(i - 1, inM), off(i, inM), [bx, bz]];
      const lowOut: [number, number][] = [off(i - 1, inM), off(i - 1, bandM), off(i, bandM), off(i, inM)];
      // Distance from the wall line, along the piece's own normal.
      const [snx, snz] = segN[i - 1];
      const from = (x: number, z: number) => Math.abs((x - ax) * snx + (z - az) * snz);
      const topAt = (x: number, z: number) => at + (bt - at) * along(x, z), footAt = (x: number, z: number) => af + (bf - af) * along(x, z) - 0.05;
      const out = (x: number, z: number) => blend(from(x, z) - inM, bandM - inM, 0);
      yields.push({ grade: true, ring: highIn, floor: topAt });
      yields.push({ grade: true, ring: highOut, floor: (x, z, orig) => toward(topAt(x, z), orig, out(x, z)) });
      yields.push({ ring: lowIn, floor: footAt });
      yields.push({ ring: lowOut, floor: (x, z, orig) => toward(footAt(x, z), orig, out(x, z)) });
      walls.push({ a: off(i - 1, 0.05), b: off(i, 0.05), bed: [af - 0.5, bf - 0.5], top: [at + 0.3, bt + 0.3] });
    }
  }
  return { yields: crisp(yields), walls };
}

type Walls = ReturnType<typeof deckCutWalls>;

/** The cut walls and the deck-edge walls together. Where a cut wall's graded deck overlaps an edge
 * wall's, the edge wall's height holds: a vertex took whichever grade the surface build met last,
 * and the deck sloped 1.2 m down beside the edge wall at (-436, -79). */
export function joinWalls(cut: Walls, edge: Walls): Walls {
  const own = edge.yields.filter(y => y.grade).map(yieldPlanes);
  const yields = cut.yields.map(y => !y.grade ? y : { ...y, floor: (x: number, z: number, orig?: number) => {
    const e = own.find(o => footprintContains(o, x, z, 1e-6));
    return e ? e.floor(x, z, orig) : y.floor(x, z, orig);
  } });
  return { yields: [...yields, ...edge.yields], walls: [...cut.walls, ...edge.walls] };
}

type Pt = readonly [number, number];
const WALKS = ['footway', 'pedestrian', 'path', 'cycleway', 'steps'];

/** Bridge junctions seated at one height (scene y). A deck without a survey takes each end from the
 * ground under its width, and beside the NS cut the three decks meeting on Centennial Olympic Park
 * Drive started at 1.66, 0.63 and 2.03: a slot in the roadway with the ground standing through it. */
const DECK_SEATS: readonly { at: Pt; y: number; walkFloor: number }[] = [{ at: [-593.48, -175.44], y: 2.05, walkFloor: 2.45 }];

/** A walkway deck within SEAT_WALKS_M of a seat is drawn WALK_LIFT_M high: level with the road deck
 * it crosses there, the two flickered through each other. The lift clears the road's paint too, drawn
 * 3 cm over its tread. Within FLOOR_M of the seat it also stands no lower than `walkFloor`, the
 * road's level there: running off to the bare ground beside the junction, it sagged under the road. */
const SEAT_WALKS_M = 25, WALK_LIFT_M = 0.05, FLOOR_M = 14;

/** Hand the seats to the transport, which holds a road deck's end at its `raisedEnds` height. */
export function seatDecks(ground: { raisedEnds?: WeakMap<[number, number], number> }, roads: readonly (Run & { treadLift?: number; deckFloor?: { at: Pt; radius: number; y: number } })[]) {
  const ends = ground.raisedEnds ?? (ground.raisedEnds = new WeakMap());
  for (const r of roads) {
    if (r.kind !== 'bridge' || r.pts.length < 2) continue;
    const beside = WALKS.includes(r.cls) ? DECK_SEATS.find(s => r.pts.some(p => Math.hypot(p[0] - s.at[0], p[1] - s.at[1]) < SEAT_WALKS_M)) : undefined;
    if (beside) { r.treadLift = WALK_LIFT_M; r.deckFloor = { at: beside.at, radius: FLOOR_M, y: beside.walkFloor }; }
    for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) {
      const seat = DECK_SEATS.find(s => Math.hypot(p[0] - s.at[0], p[1] - s.at[1]) < 0.05);
      if (seat) ends.set(p as [number, number], seat.y);
    }
  }
}

/** Where the street and its footways stand on the raised ground over CSX's tunnel at the CTR (Sam,
 * 2026-12-02: sidewalks in front of the Omni are not elevated). OSM draws the footways and service
 * ways there as bridges over the open cut; once the ground is the street's own level they are
 * ground, drawn on it. Only a stretch on raised nodes within GRADE_RADIUS_M of GRADE_AT goes down;
 * the part over the open cut stays a deck. */
const GRADE_AT: Pt = [-284, -345], GRADE_RADIUS_M = 100, GRADE_MIN_M = 3;
// A service way and the street's decks lay stacked at one level where they meet west of the arena
// (road lint, 2026-12-03): the service way there is ground too. The street keeps its deck.
const SERVICE_AT: Pt = [-530, -233], SERVICE_RADIUS_M = 30;
// A footway deck along an edge of the raise stops its walls (no wall cuts under a deck): the one
// east of the Norfolk Southern south portal left a torn bank past the cut wall's end (2026-12-03).
// On raised ground it is ground. (The one south of the arena was tried too: it draped down the bank.)
const WALKS_TO_GRADE: readonly [Pt, number][] = [[[-542, -280], 45]];

/**
 * Split the walkway, service and street (Centennial Olympic Park Dr) decks at the CTR junction where they run on raised ground: the
 * stretch on the raised nodes (`raised`) is returned as ground (`atGrade`), the rest keeps its
 * deck. Every run keeps its place in the list (traffic bakes name roads by index): its first piece
 * stands there, the others follow the last road. `isDeck` and `ground` read and write a run's kind
 * (the transport's `kind` or the scene's `bridge` flag).
 */
export function walksToGrade<R extends { cls: string; pts: [number, number][] }>(
  roads: readonly R[], raised: (x: number, z: number) => boolean, isDeck: (r: R) => boolean, ground: (r: R) => R,
): R[] {
  const within = (at: Pt, radius: number, x: number, z: number) => Math.hypot(x - at[0], z - at[1]) < radius && raised(x, z);
  const out: R[] = [], extra: R[] = [];
  for (const r of roads) {
    const near = (x: number, z: number) => within(GRADE_AT, GRADE_RADIUS_M, x, z) || (r.cls === 'service' && within(SERVICE_AT, SERVICE_RADIUS_M, x, z)) ||
      (WALKS.includes(r.cls) && WALKS_TO_GRADE.some(([at, radius]) => within(at, radius, x, z)));
    if (!isDeck(r) || !(WALKS.includes(r.cls) || r.cls === 'service' || r.cls === 'tertiary') || r.pts.length < 2 || !r.pts.some(p => near(p[0], p[1]))) { out.push(r); continue; }
    // Walk the run every metre; a point is down when it is on raised ground near the junction.
    const pieces: { down: boolean; pts: [number, number][] }[] = [];
    const add = (down: boolean, p: [number, number]) => {
      const last = pieces[pieces.length - 1];
      if (last && last.down === down) last.pts.push(p);
      else { last?.pts.push(p); pieces.push({ down, pts: [p] }); }
    };
    add(near(r.pts[0][0], r.pts[0][1]), r.pts[0]);
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
      for (let k = 1; k <= n; k++) {
        const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        // The sampled points between vertices are dropped from a straight stretch; only the
        // change of state and the original vertices are kept.
        const down = near(x, z), last = pieces[pieces.length - 1];
        if (k === n) add(down, [bx, bz]);
        else if (last.down !== down) add(down, [x, z]);
      }
    }
    // A stretch too short to matter stays as it was: no sliver ground piece.
    const length = (p: [number, number][]) => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
    if (!pieces.some(p => p.down && length(p.pts) >= GRADE_MIN_M)) { out.push(r); continue; }
    const made = pieces.filter(p => p.pts.length > 1).map(p => (p.down && length(p.pts) >= GRADE_MIN_M ? ground({ ...r, pts: p.pts }) : { ...r, pts: p.pts }));
    out.push(made[0]); extra.push(...made.slice(1));
  }
  return [...out, ...extra];
}

/** Whether a point lies within `reachM` of any bridge (road or rail deck): no yield ring may raise
 * or cut the ground there, or it stands through the deck (audit, 2026-11-29). */
export function nearDecks(runs: readonly Run[], reachM = 9, walkHere: (x: number, z: number) => boolean = () => true) {
  // A footbridge counts except where `walkHere` says not: over the plaza 6 m north of the south NS
  // mouth, its 9 m reach stopped the west cut wall 3.4 m short of the headwall, over a pit
  // (coordinator, 2026-11-30). Elsewhere a shorter reach let a cut wall's blend over an edge wall.
  const walk = (r: Run) => WALKS.includes(r.cls);
  const near = segmentIndex(runs.filter(r => r.kind === 'bridge' && !walk(r)));
  const nearWalk = segmentIndex(runs.filter(r => r.kind === 'bridge' && walk(r)));
  return (x: number, z: number) => near(x, z, reachM) || (nearWalk(x, z, reachM) && walkHere(x, z));
}

/** A 20 m grid of polyline segments: whether any lies within `reach` of a point (reach under 20 m). */
function segmentIndex(runs: readonly Run[]) {
  const CELL = 20, cells = new Map<number, [number, number, number, number, Run][]>();
  const key = (i: number, j: number) => i * 100003 + j;
  for (const r of runs) for (let k = 1; k < r.pts.length; k++) {
    const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k];
    const i0 = Math.floor(Math.min(ax, bx) / CELL), i1 = Math.floor(Math.max(ax, bx) / CELL);
    const j0 = Math.floor(Math.min(az, bz) / CELL), j1 = Math.floor(Math.max(az, bz) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const c = cells.get(key(i, j)) ?? [];
      c.push([ax, az, bx, bz, r]); cells.set(key(i, j), c);
    }
  }
  return (x: number, z: number, reach: number, except?: Run) => {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const [ax, az, bx, bz, r] of cells.get(key(i + di, j + dj)) ?? []) {
      if (r === except) continue;
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      if (Math.hypot(ax + t * dx - x, az + t * dz - z) < reach) return true;
    }
    return false;
  };
}
/** Whether a ring comes near a deck: its centre, or any point every 2 m along its edges. */
const ringNear = (ring: readonly (readonly [number, number])[], near: (x: number, z: number) => boolean) => {
  if (near(ring.reduce((t, p) => t + p[0], 0) / ring.length, ring.reduce((t, p) => t + p[1], 0) / ring.length)) return true;
  return ring.some((a, i) => {
    const b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let k = 0; k <= n; k++) if (near(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)) return true;
    return false;
  });
};
function crossAt(p: Pt, q: Pt, a: Pt, b: Pt) {
  const r = [q[0] - p[0], q[1] - p[1]], s = [b[0] - a[0], b[1] - a[1]], d = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(d) < 1e-9) return null;
  const t = ((a[0] - p[0]) * s[1] - (a[1] - p[1]) * s[0]) / d, u = ((a[0] - p[0]) * r[1] - (a[1] - p[1]) * r[0]) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/**
 * At-grade roads split where they cross a deck-edge wall, a metre clear either side, so none drapes
 * down the wall: the deck piece ends at the wall top and the lower piece starts at its foot (the
 * service way off Andrew Young's west end, which OSM joins to the deck-level node). Every fixture
 * wall cuts, drawn or not: beside a bridge a piece is left out, but the step in the ground stays, and
 * a street run on there climbs it (Mitchell Street, 6.5 m, 2026-12-01). Bridges and
 * tunnels don't drape, so they pass whole. Every road keeps its place in the list (the traffic
 * bakes name roads by index): its first piece stands there, the others follow the last road.
 */
export function clipAtWalls<R extends { pts: [number, number][]; bridge?: boolean; tunnel?: boolean }>(roads: readonly R[], deck: Deck = DECK, clearM = 1): R[] {
  const lines = (deck.walls ?? []).flatMap(run => run.slice(1).map((v, i) => [[run[i][0], run[i][1]], [v[0], v[1]]] as [Pt, Pt]));
  if (!lines.length) return [...roads];
  const out: R[] = [], extra: R[] = [];
  for (const r of roads) {
    if (r.bridge || r.tunnel) { out.push(r); continue; }
    const pieces: R[] = [];
    let piece: [number, number][] = [r.pts[0]];
    for (let i = 1; i < r.pts.length; i++) {
      const p = r.pts[i - 1], q = r.pts[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const ts = lines.map(([a, b]) => crossAt(p, q, a, b)).filter((t): t is number => t !== null).sort((x, y) => x - y);
      for (const t of ts) {
        const t0 = Math.max(0, t - clearM / len), t1 = Math.min(1, t + clearM / len);
        piece.push([p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0]);
        if (piece.length > 1) pieces.push({ ...r, pts: piece });
        piece = [[p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1]];
      }
      piece.push(q);
    }
    if (piece.length > 1) pieces.push({ ...r, pts: piece });
    // A road no wall crosses is itself still.
    out.push(pieces.length > 1 ? pieces[0] : r);
    extra.push(...pieces.slice(1));
  }
  return [...out, ...extra];
}
