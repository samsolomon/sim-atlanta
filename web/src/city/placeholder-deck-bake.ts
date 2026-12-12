/**
 * The white placeholder's flyover decks (docs/streaming-plan.md §8, increment 4), sampled from an
 * area's built decks: each bridge run's drawn tread, as a centreline with a height every few metres
 * and one width. The bake (placeholder.node.ts) calls this; the site never does.
 */
import type { P2 } from '../vignette/geom';
import type { TransportRun } from '../terrain/transport-data';

export type DeckAt = (x: number, z: number, run: TransportRun) => number | null;
/** One white deck: points [x, z, top y] in scene metres, and its drawn width. */
export interface WhiteDeck { width: number; pts: [number, number, number][] }

/** Station spacing along a run (m), and the height error the simplified line may carry. */
const STEP_M = 10, TOLERANCE_M = 0.1;
/** Width probe: step and reach either side of the centreline (m). */
const PROBE_M = 0.25, REACH_M = 25;
/** A stretch that never stands this far over the ground reads as paving, not a flyover (m). */
const CLEAR_M = 2;
/** The file stores a run's point count in a byte. */
const MAX_POINTS = 255;
const WALKWAYS = new Set(['footway', 'pedestrian', 'steps', 'path', 'cycleway']);

const roadBridge = (run: TransportRun) => run.kind === 'bridge' && !run.replaced && !WALKWAYS.has(run.cls) && run.pts.length > 1;

interface Station { p: P2; n: P2 }

/** Stations along a polyline, every vertex and at most STEP_M apart, with the left normal at each. */
function stations(pts: readonly P2[]): Station[] {
  const line: P2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP_M));
    for (let k = 1; k <= n; k++) line.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return { p, n: [-dz / l, dx / l] };
  });
}

/** How far the run's tread reaches from `p` along (ux, uz). */
function reach(deckAt: DeckAt, run: TransportRun, p: P2, ux: number, uz: number) {
  let s = 0;
  while (s + PROBE_M <= REACH_M && deckAt(p[0] + ux * (s + PROBE_M), p[1] + uz * (s + PROBE_M), run) !== null) s += PROBE_M;
  return s;
}

const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];

/** Douglas–Peucker over (x, z, y). */
function simplify(pts: [number, number, number][]) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const span = (a: number, b: number) => {
    const [ax, az, ay] = pts[a], dx = pts[b][0] - ax, dz = pts[b][1] - az, dy = pts[b][2] - ay, l2 = dx * dx + dz * dz + dy * dy || 1;
    let worst = -1, far = TOLERANCE_M;
    for (let i = a + 1; i < b; i++) {
      const [x, z, y] = pts[i], t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz + (y - ay) * dy) / l2));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t, y - ay - dy * t);
      if (d > far) { far = d; worst = i; }
    }
    if (worst >= 0) { keep[worst] = 1; span(a, worst); span(worst, b); }
  };
  span(0, pts.length - 1);
  return pts.filter((_, i) => keep[i]);
}

/** The white decks of an area: its road bridges' drawn treads, where they stand clear of `ground`. */
export function whiteDecks(runs: readonly TransportRun[], deckAt: DeckAt, ground: (x: number, z: number) => number | null): WhiteDeck[] {
  const decks: WhiteDeck[] = [];
  for (const run of runs) {
    if (!roadBridge(run)) continue;
    const all = stations(run.pts);
    let stretch: { x: number; z: number; y: number; n: P2; left: number; right: number }[] = [];
    const close = () => {
      if (stretch.length > 1 && stretch.some(s => s.y - (ground(s.x, s.z) ?? s.y) >= CLEAR_M)) {
        // One width and one sideways offset per stretch: a deck widened to one side stays on it.
        const width = median(stretch.map(s => s.left + s.right)), shift = median(stretch.map(s => (s.left - s.right) / 2));
        if (width > 0) {
          const line = simplify(stretch.map(s => [s.x + s.n[0] * shift, s.z + s.n[1] * shift, s.y]));
          for (let i = 0; i + 1 < line.length; i += MAX_POINTS - 1) decks.push({ width, pts: line.slice(i, i + MAX_POINTS) });
        }
      }
      stretch = [];
    };
    for (let i = 0; i < all.length; i++) {
      const { p, n } = all[i];
      // A run's end can fall a hair off its own tread: read the height just inside it.
      const toward = all[i === 0 ? 1 : i - 1].p, l = Math.hypot(toward[0] - p[0], toward[1] - p[1]) || 1;
      const inside: P2 = [p[0] + (toward[0] - p[0]) / l * 0.2, p[1] + (toward[1] - p[1]) / l * 0.2];
      const end = i === 0 || i === all.length - 1;
      const direct = deckAt(p[0], p[1], run);
      const at = direct !== null ? p : end ? inside : p;
      const y = direct ?? (end ? deckAt(inside[0], inside[1], run) : null);
      if (y === null) { close(); continue; }
      stretch.push({ x: p[0], z: p[1], y, n, left: reach(deckAt, run, at, n[0], n[1]), right: reach(deckAt, run, at, -n[0], -n[1]) });
    }
    close();
  }
  return decks;
}

/**
 * The runs of an east row that can take a far deck. There is no seam gate across x, so a run ending
 * on the row's west seam at `x` gets none; the row's other bridges do. Freedom Parkway's
 * (`slidesAtSeam`) are drawn by the far form itself (east-far-parkway.ts).
 */
export const eastDeckRuns = (runs: readonly TransportRun[], x: number) =>
  runs.filter(run => !run.slidesAtSeam && ![run.pts[0], run.pts[run.pts.length - 1]].some(p => Math.abs(p[0] - x) < 0.5));

export interface SeamSide { runs: readonly TransportRun[]; deckAt: DeckAt }
export interface SeamGate {
  /** Deck runs meeting across the seam that were compared. */
  pairs: number;
  /** The largest height difference found (m). */
  worst: number;
  failures: string[];
}

/**
 * Whether a row's decks meet the mounted row north of it across the seam at `z`: every row bridge
 * run ending there must continue a bridge run of the other side, within `tolerance` metres of its
 * height just either side of the seam, across the whole width the two share. No pair at all fails:
 * a gate that compared nothing has checked nothing.
 */
export function seamGate(row: SeamSide, north: SeamSide, z: number, tolerance = TOLERANCE_M): SeamGate {
  const ends = (run: TransportRun) => [run.pts[0], run.pts[run.pts.length - 1]].filter(p => Math.abs(p[1] - z) < 0.05);
  const gate: SeamGate = { pairs: 0, worst: 0, failures: [] };
  // Just either side of the seam: near enough that a ramp's own grade adds under a centimetre.
  const d = 0.05;
  for (const run of row.runs.filter(roadBridge)) for (const end of ends(run)) {
    const partners = north.runs.filter(o => roadBridge(o) && ends(o).some(p => Math.abs(p[0] - end[0]) < 0.5));
    let compared = 0, worst = 0;
    for (const other of partners) for (let dx = -REACH_M; dx <= REACH_M; dx += PROBE_M) {
      const a = row.deckAt(end[0] + dx, z + d, run), b = north.deckAt(end[0] + dx, z - d, other);
      if (a === null || b === null) continue;
      compared++;
      worst = Math.max(worst, Math.abs(a - b));
    }
    const where = `deck at x ${end[0].toFixed(1)}, z ${z}`;
    if (!compared) { gate.failures.push(`${where}: nothing to meet north of the seam`); continue; }
    gate.pairs++;
    gate.worst = Math.max(gate.worst, worst);
    if (worst > tolerance) gate.failures.push(`${where}: ${worst.toFixed(2)} m from the deck north of it`);
  }
  if (!gate.pairs && !gate.failures.length) gate.failures.push(`no deck crosses z ${z}`);
  return gate;
}
