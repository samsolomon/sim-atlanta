import type { P2 } from '../vignette/geom';
import { matchRibbon, ribbons, type Ribbon } from './connector-corridor';
import { roadWidth, type TransportRun } from './transport-data';

/**
 * Bridge inventory (docs/road-kit.md, bridges): every structure that carries a road, walk or
 * railway over the Downtown Connector (its ribbons) or I-20 (the south band's mainline and its
 * unribboned links). Pure plan geometry from the run data: where each bridge crosses, at what
 * skew, and how crooked its axis is there. Heights, edges and clearance are measured from the
 * drawn triangles by the road lint (road-lint.ts, `bridges`).
 */

/** A freeway carriageway a bridge can cross. */
export interface UnderRoad {
  id: string;
  /** 'connector' south of the Brookwood split, 'north' beyond it, 'i20' on the south band. */
  road: 'connector' | 'north' | 'i20';
  pts: P2[];
  /** Half the carriageway's drawn width, metres. */
  half: number;
  /** The under-road is itself a deck there (it may pass over the bridge, not under it). */
  deck?: boolean;
}

/** A run of an over-structure on one board. */
export interface OverRun {
  run: TransportRun;
  rail: boolean;
}

export interface Crossing {
  x: number;
  z: number;
  under: string;
  road: UnderRoad['road'];
  /** Angle between the deck axis and the under-road's normal, degrees (0 = square). */
  skewDeg: number;
  /** Width of the under-road measured along the deck axis, metres. */
  spanM: number;
  /** The deck axis's bearing there, degrees clockwise from north (scene -z). */
  bearingDeg: number;
  /** The under-road is a deck there. */
  deck: boolean;
}

export interface BridgeEntry {
  id: string;
  board: string;
  name: string;
  cls: string;
  rail: boolean;
  runs: TransportRun[];
  crossings: Crossing[];
  /** The sharpest bend of the deck axis at one vertex within the crossing corridor, degrees. */
  kinkDeg: number;
  /** Plan length of the deck runs (kind 'bridge'), metres. */
  deckM: number;
}

/** The Brookwood split: north of this the freeways are I-75 and I-85, not the Connector. */
export const CONNECTOR_NORTH_Z = -4650;
/** Crossings shallower than this are merges or parallel runs, not bridges. */
const MIN_CROSSING_DEG = 20;
const I20 = 'Ralph David Abernathy Freeway';

function ribbonHalf(r: Ribbon) {
  const widths = r.rows.map(q => Math.hypot(q.outer[0] - q.inner[0], q.outer[1] - q.inner[1]));
  return widths.reduce((a, b) => a + b, 0) / Math.max(1, widths.length) / 2;
}

/** The under-roads: Connector ribbons, and I-20 ways on any board that carries them. */
export function underRoads(boardRoads: TransportRun[][]): UnderRoad[] {
  const out: UnderRoad[] = ribbons.filter(r => r.kind !== 'tunnel').map(r => ({
    id: `ribbon:${r.id}`, road: r.pts.every(p => p[1] < CONNECTOR_NORTH_Z) ? 'north' : 'connector', pts: r.pts, half: ribbonHalf(r),
    deck: r.kind === 'bridge',
  }));
  const seen = new Set<string>();
  for (const roads of boardRoads)
    for (const run of roads) {
      if (run.cls !== 'motorway' || run.pts.length < 2) continue;
      const i20 = run.name === I20;
      if (!i20) continue;
      const key = run.pts.map(p => p.join(',')).join(';');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ id: `i20:${run.pts[0].map(Math.round).join(',')}`, road: 'i20', pts: run.pts, half: 7, deck: run.kind === 'bridge' });
    }
  return out;
}

/** Segment intersection: the point and the unit directions of both segments, or null. */
function cross(a: P2, b: P2, c: P2, d: P2) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const qx = c[0] - a[0], qz = c[1] - a[1];
  const t = (qx * sz - qz * sx) / den, u = (qx * rz - qz * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  const lr = Math.hypot(rx, rz), ls = Math.hypot(sx, sz);
  return { p: [a[0] + rx * t, a[1] + rz * t] as P2, r: [rx / lr, rz / lr] as P2, s: [sx / ls, sz / ls] as P2 };
}

/** Where a run's axis crosses each under-road, at a real angle. */
export function crossingsOf(pts: P2[], unders: UnderRoad[]): Crossing[] {
  const out: Crossing[] = [];
  for (const u of unders)
    for (let i = 1; i < pts.length; i++)
      for (let j = 1; j < u.pts.length; j++) {
        const hit = cross(pts[i - 1], pts[i], u.pts[j - 1], u.pts[j]);
        if (!hit) continue;
        const cos = Math.abs(hit.r[0] * hit.s[0] + hit.r[1] * hit.s[1]);
        const angle = Math.acos(Math.min(1, cos)) * 180 / Math.PI; // between the axes, 0..90
        if (angle < MIN_CROSSING_DEG) continue;
        const sin = Math.sin(angle * Math.PI / 180);
        const bearing = (Math.atan2(hit.r[0], -hit.r[1]) * 180 / Math.PI + 360) % 360;
        out.push({ x: hit.p[0], z: hit.p[1], under: u.id, road: u.road, skewDeg: 90 - angle, spanM: 2 * u.half / sin, bearingDeg: bearing, deck: !!u.deck });
      }
  return out;
}

/** The sharpest single-vertex bend of a polyline within `reach` metres of a point, degrees.
 * Vertices closer than 1 m to the previous one are merged first. */
export function kinkNear(pts: P2[], at: P2, reach: number) {
  const clean: P2[] = [];
  for (const p of pts) if (!clean.length || Math.hypot(p[0] - clean.at(-1)![0], p[1] - clean.at(-1)![1]) >= 1) clean.push(p);
  let worst = 0;
  for (let i = 1; i + 1 < clean.length; i++) {
    const [a, b, c] = [clean[i - 1], clean[i], clean[i + 1]];
    if (Math.hypot(b[0] - at[0], b[1] - at[1]) > reach) continue;
    const h1 = Math.atan2(b[1] - a[1], b[0] - a[0]), h2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    let d = Math.abs(h2 - h1) * 180 / Math.PI;
    if (d > 180) d = 360 - d;
    worst = Math.max(worst, d);
  }
  return worst;
}

const walkways = new Set(['footway', 'pedestrian', 'steps', 'path', 'cycleway']);

/**
 * Every bridge over the under-roads on these boards. Runs of one OSM way (same board, class and
 * name) whose crossings lie within 40 m are one bridge; a bridge cut by a board seam is listed on
 * each board it reaches, and the lint scores each board's part.
 */
export function inventory(boards: { board: string; roads: TransportRun[]; rail: TransportRun[] }[]): BridgeEntry[] {
  const unders = underRoads(boards.map(b => b.roads));
  const out: BridgeEntry[] = [];
  for (const { board, roads, rail } of boards) {
    const over: OverRun[] = [
      ...roads.filter(r => r.kind === 'bridge' && r.pts.length > 1).map(run => ({ run, rail: false })),
      ...rail.filter(r => r.kind === 'bridge' && r.pts.length > 1 && !r.replaced).map(run => ({ run, rail: true })),
    ];
    const groups: BridgeEntry[] = [];
    for (const { run, rail: isRail } of over) {
      // A carriageway never bridges itself or its merge partners: a motorway deck crossing a
      // ribbon of its own road (the same ribbon, or one that meets it at a node within 80 m of the
      // crossing) is a merge or diverge, not a bridge.
      const mine = run.cls === 'motorway' ? run.pts.slice(1).map((p, i) => matchRibbon(run.pts[i], p, run.sub === 'link')).filter(Boolean) as Ribbon[] : [];
      const merges = (c: Crossing) => {
        if (run.cls !== 'motorway') return false;
        if (run.name === I20 && c.under.startsWith('i20:')) return true;
        const r = ribbons.find(q => `ribbon:${q.id}` === c.under);
        if (!r) return false;
        if (mine.includes(r)) return true;
        const ends = (q: Ribbon) => [q.pts[0], q.pts.at(-1)!];
        return mine.some(m => ends(m).some(a => ends(r).some(b => a[0] === b[0] && a[1] === b[1] && Math.hypot(a[0] - c.x, a[1] - c.z) < 80)));
      };
      const crossings = crossingsOf(run.pts, unders).filter(c => !merges(c));
      if (!crossings.length) continue;
      const name = run.name ?? (walkways.has(run.cls) ? 'walk' : run.cls);
      const near = groups.find(g => g.name === name && g.cls === run.cls && g.rail === isRail &&
        g.crossings.some(c => crossings.some(d => Math.hypot(c.x - d.x, c.z - d.z) < 40)));
      if (near) { near.runs.push(run); near.crossings.push(...crossings); continue; }
      groups.push({ id: '', board, name, cls: run.cls, rail: isRail, runs: [run], crossings, kinkDeg: 0, deckM: 0 });
    }
    // A sidewalk or cycle way beside a street bridge is part of it: fold walk groups whose
    // crossings lie within 25 m of a road bridge's into that bridge.
    for (const w of groups.filter(g => g.name === 'walk')) {
      const host = groups.find(g => g !== w && g.name !== 'walk' && !g.rail && !walkways.has(g.cls) &&
        g.crossings.some(c => w.crossings.some(d => Math.hypot(c.x - d.x, c.z - d.z) < 25)));
      if (!host) continue;
      host.runs.push(...w.runs);
      host.crossings.push(...w.crossings);
      groups.splice(groups.indexOf(w), 1);
    }
    for (const g of groups) {
      // Beyond the Brookwood split the freeways are I-75 and I-85: out of this inventory's scope.
      if (g.crossings.every(c => c.road === 'north')) continue;
      // One crossing per under-road: the nearest to the group's centre.
      const cx = g.crossings.reduce((a, c) => a + c.x, 0) / g.crossings.length, cz = g.crossings.reduce((a, c) => a + c.z, 0) / g.crossings.length;
      const byUnder = new Map<string, Crossing>();
      for (const c of g.crossings) {
        const was = byUnder.get(c.under);
        if (!was || Math.hypot(c.x - cx, c.z - cz) < Math.hypot(was.x - cx, was.z - cz)) byUnder.set(c.under, c);
      }
      g.crossings = [...byUnder.values()];
      g.kinkDeg = Math.max(0, ...g.crossings.flatMap(c => g.runs.map(r => kinkNear(r.pts, [c.x, c.z], c.spanM / 2 + 20))));
      g.deckM = g.runs.reduce((a, r) => a + r.pts.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - r.pts[i][0], p[1] - r.pts[i][1]), 0), 0);
      g.id = `${board}:${g.rail ? 'rail' : 'road'}:${g.name}@${Math.round(cx)},${Math.round(cz)}`;
      out.push(g);
    }
  }
  return out;
}

/** Structural depth under the tread by drawing path (transport.ts fascia, street-bridges.ts,
 * junction-decks.ts, seventeenth-street.ts), metres. Walks are shallower. */
const DEPTH: Record<string, number> = { 'street-bridge': 0.8, junction: 0.85, seventeenth: 0.55, fitted: 0.95, profiled: 0.95, inferred: 0.95 };

type Built = { board: string; roads: TransportRun[]; rail: TransportRun[]; sceneZero: number;
  deckAt: (x: number, z: number, run: TransportRun) => number | null; source: (run: TransportRun) => string };

/** The drawn deck height every 2 m along a run's axis, where its tread is drawn. */
function profileOf(run: TransportRun, deckAt: Built['deckAt']) {
  const out: { s: number; y: number }[] = [];
  let s0 = 0;
  for (let i = 1; i < run.pts.length; i++) {
    const [a, b] = [run.pts[i - 1], run.pts[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0; t < len; t += 2) {
      const f = t / len, y = deckAt(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, run);
      if (y !== null) out.push({ s: s0 + t, y });
    }
    s0 += len;
  }
  return out;
}

/** The deepest dip below the lower of the highest points on either side, metres (a sag). */
export function sagOf(ys: number[]) {
  let worst = 0;
  const left = ys.map((_, i) => Math.max(...ys.slice(0, i + 1))), right = ys.map((_, i) => Math.max(...ys.slice(i)));
  ys.forEach((y, i) => { worst = Math.max(worst, Math.min(left[i], right[i]) - y); });
  return worst;
}

/** The largest change of grade between consecutive 10 m chords, percent. */
export function gradeBreakOf(profile: { s: number; y: number }[]) {
  const at = (s: number) => {
    const k = profile.findIndex(p => p.s >= s);
    if (k <= 0) return k === 0 ? profile[0].y : null;
    const p = profile[k - 1], q = profile[k];
    return q.s - p.s > 6 ? null : p.y + (q.y - p.y) * (s - p.s) / (q.s - p.s);
  };
  let worst = 0;
  const end = profile.at(-1)?.s ?? 0;
  for (let s = (profile[0]?.s ?? 0) + 10; s + 10 <= end; s += 2) {
    const [a, b, c] = [at(s - 10), at(s), at(s + 10)];
    if (a === null || b === null || c === null) continue;
    worst = Math.max(worst, Math.abs((c - b) - (b - a)) * 10);
  }
  return worst;
}

/** The inventory as the road lint scores it: road bridges only (rail decks have no deckAt). */
export function lintBridges(built: Built[]) {
  return inventory(built).filter(b => !b.rail).map(b => {
    const t = built.find(q => q.board === b.board && b.runs.every(r => q.roads.includes(r)))!;
    const roads = b.runs.filter(r => !walkways.has(r.cls));
    const decks = roads.length ? roads : b.runs;
    const ends = (run: TransportRun) => [run.pts[0], run.pts.at(-1)!];
    const landings = t.roads.filter(r => r.rampApproach && !decks.includes(r) &&
      decks.some(deck => deck.cls === r.cls && ends(deck).some(a =>
        ends(r).some(p => Math.hypot(a[0] - p[0], a[1] - p[1]) < .08))));
    const xs = b.runs.flatMap(r => r.pts.map(p => p[0])), zs = b.runs.flatMap(r => r.pts.map(p => p[1]));
    const profiles = decks.filter(r => r.kind === 'bridge').map(r => profileOf(r, t.deckAt)).filter(p => p.length > 2);
    return {
      id: b.id, board: b.board,
      levelAt: (x: number, z: number) => { for (const r of decks) { const y = t.deckAt(x, z, r); if (y !== null) return y; } return null; },
      landingAt: landings.length ? (x: number, z: number) => {
        for (const run of landings) {
          const y = t.deckAt(x, z, run);
          if (y !== null) return y;
        }
        return null;
      } : undefined,
      box: { minX: Math.min(...xs) - 20, maxX: Math.max(...xs) + 20, minZ: Math.min(...zs) - 20, maxZ: Math.max(...zs) + 20 },
      crossings: b.crossings.map(c => ({ x: c.x, z: c.z, spanM: c.spanM, deck: c.deck })),
      depthM: Math.max(...decks.map(r => DEPTH[t.source(r)] ?? 0.95)),
      sagM: +Math.max(0, ...profiles.map(p => sagOf(p.map(q => q.y)))).toFixed(2),
      gradeBreakPct: +Math.max(0, ...profiles.map(gradeBreakOf)).toFixed(1),
      kinkDeg: +b.kinkDeg.toFixed(1),
      // Deck ends that no other deck of this bridge continues: where a street meets the deck.
      ends: decks.filter(r => r.kind === 'bridge').flatMap(r => ([false, true] as const).flatMap(last => {
        const p = last ? r.pts.at(-1)! : r.pts[0], q = last ? r.pts.at(-2)! : r.pts[1];
        if (decks.some(o => o !== r && o.kind === 'bridge' && o.pts.some(v => Math.hypot(v[0] - p[0], v[1] - p[1]) < 0.5))) return [];
        const len = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
        return [{ x: p[0], z: p[1], dx: (p[0] - q[0]) / len, dz: (p[1] - q[1]) / len, width: r.crossSection?.width ?? roadWidth(r) }];
      })),
    };
  });
}
