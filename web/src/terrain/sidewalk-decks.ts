/**
 * Sidewalks on road bridges (Sam, 2026-11-29). OSM often maps a bridge's sidewalk as its own way
 * (highway=footway, footway=sidewalk, bridge=yes): the Spring Techwood Connector's over the Downtown
 * Connector is way 636114863. Drawn as a deck of its own it stood beside the road deck with a gap and
 * two parapets. A sidewalk that runs along road bridges, just outside their edge, for (almost) its
 * whole length is drawn as a band of those roads' decks instead (transport.ts draw): the same tread
 * and height, one outer parapet, no deck or piers of its own. Anything else draws as before: a
 * footbridge clear of a road, or a sidewalk only partly beside one ("not merged").
 *
 * One decision drives both sides of the join: each road gets the station intervals where its band
 * runs, and draw() reads them both to draw the band and to drop the road's own parapet there.
 */
import { Line, type P2 } from '../vignette/geom';
import { roadWidth, type TransportRun } from './transport-data';

/** Sample spacing along a sidewalk (m). */
const STEP_M = 2;
/** A sidewalk's centreline lies within this far outside the road deck's edge (m). */
export const OUTSIDE_EDGE_M = 3.5;
/** Share of a sidewalk's samples that must lie beside drawable road decks for it to merge. The
 * stretches that aren't beside one (a tail running off the bridge) draw as their own short decks. */
export const COVERED = 0.5;
/** Its heading within this of the road's (cosine): parallel, not a level crossing below or above. */
const PARALLEL = Math.cos(15 * Math.PI / 180);
/** A sidewalk band's width (m): from the deck's edge out to a metre past the mapped centreline. */
export const BAND = { min: 1.5, max: 4, beyondCentre: 1 } as const;
/** First release (coordinator, 2026-11-29): only whole sidewalks on one road deck, no tails, and no
 * band reaching within END_CLEAR_M of that deck's ends (where it would meet another deck). The
 * band-end and tail joins come in a follow-up. */
export const NARROW = true;
const END_CLEAR_M = 10;
/** First release: no bands at all (a band's end is the follow-up). A sample beside the deck counts
 * only within this of its edge, as part of the road deck; a sidewalk farther out draws as before. */
export const NARROW_EDGE_M = 1.5;
/** Gaps shorter than this between a road's band samples are bridged (m). */
const JOIN_M = 3 * STEP_M;
/** The two separately mapped bank ends may land on different stations. */
const BANK_TOLERANCE_M = 4;
const FULL_SPAN_EDGE_M = 4;

export interface RoadBand {
  /** +1: on the road's left (its positive lateral offsets, along Line.at's normal); -1: its right. */
  side: 1 | -1;
  /** The band's width beyond the road deck's edge (m). */
  band: number;
  /** Stations along the road (its own pts) where the band runs. */
  intervals: [number, number][];
}

/** The polyline between two stations of a line. */
function stretch(line: Line, a: number, e: number): P2[] {
  const p0 = line.at(a), p1 = line.at(e), pts: P2[] = [[p0.x, p0.z]];
  for (let i = 1; i < line.pts.length - 1; i++) if (line.cum[i] > a && line.cum[i] < e) pts.push(line.pts[i]);
  pts.push([p1.x, p1.z]);
  return pts;
}

/** Whether a station along the road is inside one of a band's intervals. */
export const inBand = (b: RoadBand, s: number) => b.intervals.some(([a, e]) => s >= a && s <= e);

function nearest(line: Line, x: number, z: number) {
  let best = Infinity, at = 0;
  const pts = line.pts;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best) { best = d; at = line.cum[i - 1] + t * Math.sqrt(l2); }
  }
  return { s: at, d: best };
}

const sidewalkBridge = (r: TransportRun) =>
  r.kind === 'bridge' && r.cls === 'footway' && r.sub === 'sidewalk' && r.pts.length > 1;

export const pedestrianDeck = (r: TransportRun) => r.cls === 'pedestrian' || r.cls === 'path';

/** A pedestrian span mapped with sidewalks on both sides has one continuous deck. Require
 * both walks to reach the same banks and keep their side and heading for the whole span. */
function fullSpanSidewalk(host: Line, walk: TransportRun, half: number, minShare = 0) {
  if (walk.deckNavd88M || walk.deckWeight || walk.drawTread || walk.replaced || walk.ownSupports) return;
  const [x, z] = walk.pts[0];
  const nearBank = ([px, pz]: P2) => Math.hypot(x - px, z - pz) <= Math.hypot(half + FULL_SPAN_EDGE_M, BANK_TOLERANCE_M);
  if (!nearBank(host.pts[0]) && !nearBank(host.pts.at(-1)!)) return;
  const line = new Line(walk.pts);
  const steps = Math.ceil(line.length / STEP_M);
  if (steps < 4 || Math.abs(line.length - host.length) > 2 * BANK_TOLERANCE_M) return;
  let side = 0, reach = 0, start = 0, end = 0;
  for (let i = 0; i <= steps; i++) {
    const p = line.at(line.length * i / steps);
    const { s } = nearest(host, p.x, p.z);
    const q = host.at(s), dx = p.x - q.x, dz = p.z - q.z;
    const offset = dx * q.nx + dz * q.nz;
    const sign = Math.sign(offset);
    if (Math.abs(p.dx * q.dx + p.dz * q.dz) < PARALLEL ||
        Math.abs(offset) < half || Math.abs(offset) > half + FULL_SPAN_EDGE_M ||
        Math.abs(dx * q.dx + dz * q.dz) > BANK_TOLERANCE_M || (side && sign !== side)) return;
    side = sign;
    reach = Math.max(reach, Math.abs(offset));
    if (i === 0) start = s;
    end = s;
  }
  if (Math.abs(end-start) < minShare * host.length) return;
  if (Math.min(start, end) <= BANK_TOLERANCE_M && Math.max(start, end) >= host.length - BANK_TOLERANCE_M) return { walk, side, reach: reach + roadWidth(walk) / 2 };
}

/**
 * Pair sidewalk bridges with the drawable road decks they run beside. `drawable` are the road runs
 * draw() will draw as decks (excluding junction decks, source-fitted treads and Connector
 * ribbons). `halfWidth` is each one's drawn half width. A matched pedestrian span takes both
 * sidewalks into its tread from bank to bank, with the parapets at the resulting outer edges.
 */
export function attachSidewalks(roads: readonly TransportRun[], drawable: readonly TransportRun[],
  halfWidth: (r: TransportRun) => number = r => (r.crossSection?.width ?? roadWidth(r)) / 2,
  /** Dev: per sidewalk not merged, why its samples found no deck (nearest deck's verdict). */
  why?: Map<TransportRun, Record<string, number>>) {
  const decks = drawable.filter(r => !pedestrianDeck(r)).map(r => {
    // Its box grown by its half width and the reach: a sidewalk whose box misses it can't lie beside it
    // (boot cost: every sample against every deck, ~26 ms at 1x downtown; the decks skipped are only
    // ever 'far').
    const half = halfWidth(r), g = half + OUTSIDE_EDGE_M + 1, xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]);
    return { run: r, line: new Line(r.pts as P2[]), half, box: [Math.min(...xs) - g, Math.max(...xs) + g, Math.min(...zs) - g, Math.max(...zs) + g] };
  });
  // How many decks end at each point: past a shared end the next deck carries on.
  const endKey = (p: readonly number[]) => `${p[0]},${p[1]}`;
  const endCount = new Map<string, number>();
  for (const d of decks) for (const p of [d.run.pts[0], d.run.pts[d.run.pts.length - 1]]) endCount.set(endKey(p), (endCount.get(endKey(p)) ?? 0) + 1);
  const openEnd = (d: (typeof decks)[number], s: number) =>
    (s <= 0.01 && endCount.get(endKey(d.run.pts[0])) === 1) || (s >= d.line.length - 0.01 && endCount.get(endKey(d.run.pts[d.run.pts.length - 1])) === 1);
  const byRoad = new Map<TransportRun, RoadBand[]>();
  const attached = new Set<TransportRun>();
  const candidates = roads.filter(sidewalkBridge);
  const notMerged: TransportRun[] = [];
  /** The stretches of merged sidewalks not beside a road deck: drawn as decks of their own, as before. */
  const remainders: TransportRun[] = [];
  for (const walk of candidates) {
    const wline = new Line(walk.pts as P2[]);
    const wx = walk.pts.map(p => p[0]), wz = walk.pts.map(p => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...wx), Math.max(...wx), Math.min(...wz), Math.max(...wz)];
    const near = new Set(decks.filter(d => d.box[0] <= x1 && d.box[1] >= x0 && d.box[2] <= z1 && d.box[3] >= z0));
    // Each sample: the deck it lies beside (if any), on which side, how far out, at what road station.
    const hits: ({ deck: number; side: 1 | -1; out: number; s: number; d: number; inside: boolean } | null)[] = [];
    // Every STEP_M, and always the sidewalk's own end (the end checks need it exactly).
    const stations: number[] = [];
    for (let s = 0; s < wline.length; s += STEP_M) stations.push(s);
    stations.push(wline.length);
    for (const s of stations) {
      const p = wline.at(s);
      let hit: (typeof hits)[number] = null;
      let verdict = 'far', vd = Infinity;
      const judge = (v: string, d: number) => { if (d < vd) { vd = d; verdict = v; } };
      for (const [k, deck] of decks.entries()) {
        if (!near.has(deck) || p.x < deck.box[0] || p.x > deck.box[1] || p.z < deck.box[2] || p.z > deck.box[3]) { if (why) judge('far', Infinity); continue; }
        const n = nearest(deck.line, p.x, p.z);
        if (n.d > deck.half + OUTSIDE_EDGE_M) { judge('far', n.d - deck.half); continue; }
        if (openEnd(deck, n.s)) { judge('pastEnd', n.d - deck.half); continue; }
        const q = deck.line.at(n.s);
        if (Math.abs(p.dx * q.dx + p.dz * q.dz) < PARALLEL) { judge('notParallel', n.d - deck.half); continue; }
        const off = (p.x - q.x) * q.nx + (p.z - q.z) * q.nz;
        // Within the deck's own width (a measured deck takes in its sidewalks): covered, no band.
        // First release: no band, so a sample beside the deck counts only just outside its edge.
        if (NARROW && n.d > deck.half + NARROW_EDGE_M) { judge('narrow:out', n.d - deck.half); continue; }
        // The deck whose edge it's nearest (inside one beats beside another), not the nearest centreline.
        // Within its width (a measured deck takes in its sidewalk) it needs no band; in the first release none does.
        if (!hit || n.d - deck.half < hit.d) hit = { deck: k, side: off > 0 ? 1 : -1, out: Math.abs(off), s: n.s, d: n.d - deck.half, inside: NARROW || n.d < deck.half };
      }
      hits.push(hit);
      if (!hit && why) { const w = why.get(walk) ?? {}; w[verdict] = (w[verdict] ?? 0) + 1; why.set(walk, w); }
    }
    if (why && hits.some(Boolean)) { const w = why.get(walk) ?? {}; w.beside = hits.filter(Boolean).length; why.set(walk, w); }
    const covered = hits.filter(Boolean).length / hits.length;
    if (NARROW && hits.length >= 3) {
      // One road: its decks share a class and join end to end (a bridge split into ways, like the
      // Spring Techwood Connector's). A band may run up to a join between two of them, but
      // not within END_CLEAR_M of an outer end, where it would meet another deck.
      const ids = [...new Set(hits.filter(h => h).map(h => h!.deck))];
      const runs = ids.map(k => decks[k].run);
      const key = (p: P2) => `${p[0]},${p[1]}`;
      const ends = new Map<string, number>();
      for (const r of runs) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) ends.set(key(p), (ends.get(key(p)) ?? 0) + 1);
      // Same class, joined end to end; the name may change at a join (the Spring Techwood Connector
      // becomes Spring Street Northwest on the same bridge). Parallel samples keep it to one carriageway.
      const oneRoad = runs.length > 0 && runs.every(r => r.cls === runs[0].cls) &&
        (runs.length === 1 || runs.every(r => [r.pts[0], r.pts[r.pts.length - 1]].some(p => ends.get(key(p))! > 1)));
      const outerEnd = (k: number, s: number) => {
        const line = decks[k].line;
        const p = s < END_CLEAR_M ? line.pts[0] : s > line.length - END_CLEAR_M ? line.pts[line.pts.length - 1] : null;
        return !!p && ends.get(key(p as P2)) === 1;
      };
      const bandNearEnd = hits.some(h => h && !h.inside && outerEnd(h.deck, h.s));
      // Nor a sidewalk ending near its road's outer end: there its own deck carries the walk onto the
      // next deck or the ground, and the road deck alone leaves a step (the follow-up joins it).
      const first = hits.find(h => h), last = [...hits].reverse().find(h => h);
      const endNearEnd = !!first && !!last && (outerEnd(first.deck, first.s) || outerEnd(last.deck, last.s));
      if (covered < 1 || !oneRoad || bandNearEnd || endNearEnd) {
        if (why) {
          const w = why.get(walk) ?? {};
          w[covered < 1 ? 'narrow:tail' : !oneRoad ? 'narrow:decks' : bandNearEnd ? 'narrow:bandEnd' : 'narrow:endNearEnd'] = 1;
          // Dev: which decks its samples went to (name/cls/half: samples).
          for (const h of hits) if (h) { const d = decks[h.deck], k = `deck ${d.run.name ?? d.run.cls}/${d.run.cls}/${d.half.toFixed(1)}`; w[k] = (w[k] ?? 0) + 1; }
          why.set(walk, w);
        }
        if (covered > 0) notMerged.push(walk);
        continue;
      }
    }
    // A surveyed profile can't be cut into stretches safely: such a sidewalk draws as before.
    if (hits.length < 3 || covered < COVERED || walk.deckNavd88M || walk.deckWeight) {
      // Partly beside a road at most: drawn as before. Listed so the remaining ones can be found.
      if (covered > 0) notMerged.push(walk);
      continue;
    }
    attached.add(walk);
    // Each run of samples not beside a road deck, a sample into the band either side, as its own deck.
    for (let i = 0; i < hits.length; i++) {
      if (hits[i]) continue;
      let j = i;
      while (j + 1 < hits.length && !hits[j + 1]) j++;
      const a = Math.max(0, (i - 1) * STEP_M), e = Math.min(wline.length, (j + 1) * STEP_M);
      if (e - a >= STEP_M) remainders.push({ ...walk, pts: stretch(wline, a, e) });
      i = j;
    }
    // Per deck and side: the band width (median offset) and the stations it covers.
    const groups = new Map<string, { deck: number; side: 1 | -1; outs: number[]; ss: number[] }>();
    for (const h of hits) {
      if (!h || h.inside) continue;
      const key = `${h.deck}:${h.side}`;
      const g = groups.get(key) ?? { deck: h.deck, side: h.side, outs: [], ss: [] };
      g.outs.push(h.out); g.ss.push(h.s);
      groups.set(key, g);
    }
    for (const g of groups.values()) {
      const deck = decks[g.deck];
      const outs = [...g.outs].sort((a, b) => a - b), centre = outs[outs.length >> 1];
      const band = Math.min(BAND.max, Math.max(BAND.min, centre + BAND.beyondCentre - deck.half));
      const ss = [...g.ss].sort((a, b) => a - b), intervals: [number, number][] = [];
      for (const s of ss) {
        const last = intervals[intervals.length - 1];
        if (last && s - last[1] <= JOIN_M) last[1] = s; else intervals.push([s, s]);
      }
      // Each sample stands for STEP_M of sidewalk: widen the intervals by half a step each way.
      for (const iv of intervals) { iv[0] = Math.max(0, iv[0] - STEP_M / 2); iv[1] = Math.min(deck.line.length, iv[1] + STEP_M / 2); }
      byRoad.set(deck.run, [...(byRoad.get(deck.run) ?? []), { side: g.side, band, intervals }]);
    }
  }
  const fullWidth = new Map<TransportRun, number>();
  const spans = drawable.filter(r => (pedestrianDeck(r) || (r.bridgeLayer !== undefined && r.crossSection)) && !r.deckNavd88M && !r.deckWeight).flatMap(run => {
    const host = new Line(run.pts);
    const half = halfWidth(run);
    const motor = !pedestrianDeck(run);
    if (motor && host.length < 20) return [];
    const matches = candidates.flatMap(walk => {
      if (motor && walk.bridgeLayer !== run.bridgeLayer) return [];
      return fullSpanSidewalk(host, walk, half, motor ? .9 : 0) ?? [];
    });
    return matches.length === 2 && matches[0].side !== matches[1].side ? [{ run, matches, length: host.length }] : [];
  });
  for (const { run, matches, length } of spans) {
    if (matches.some(({ walk }) => attached.has(walk) ||
      spans.some(span => span.run !== run && span.matches.some(other => other.walk === walk)))) continue;
    for (const m of matches) attached.add(m.walk);
    if (pedestrianDeck(run)) fullWidth.set(run, 2 * Math.max(...matches.map(m => m.reach)));
    else byRoad.set(run, matches.map(m => ({
      side: m.side as 1 | -1, band: m.reach - halfWidth(run), intervals: [[0, length]],
    })));
  }
  return { byRoad, attached, notMerged: notMerged.filter(walk => !attached.has(walk)), remainders, fullWidth };
}
