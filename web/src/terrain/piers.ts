import { runSync, type Build } from '../core/slice';
import * as THREE from 'three';
import { Line, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { roadWidth, type TransportRun } from './transport-data';

/**
 * Piers and bents (docs/road-kit.md, primitive 2): every elevated road deck stands on supports
 * at a regular spacing, square to the deck, clear of whatever passes beneath, reaching the
 * terrain. One rule for every ramp, flyover and street bridge; exact real pier positions are
 * not modelled (Sam), so the spacing is nominal by class and each station slides to the nearest
 * clear footprint.
 *
 * Every board's transport build registers its supports here (`setPiers`), and City draws them
 * all as one instanced unit box (`createPierMesh`): one draw call (no shadow pass), however
 * many boards are loaded, and no new program (the same unlit-colour Lambert instancing as the
 * street lamp posts).
 */

/** Nominal span between supports by class, metres (road kit, primitive 2). */
export const PIER_SPAN_M = { mainline: 40, link: 30, street: 25 } as const;
/** No support where the deck's underside is less than this above the ground under it. */
export const MIN_PIER_HEIGHT_M = 2.5;
/** A column: across the deck by along it, metres. A bent's cap beam is CAP_DEPTH_M deep. */
export const COLUMN_M = { across: 1.2, along: 1.6 } as const;
const CAP_DEPTH_M = 0.9;
/** Decks wider than this stand on a bent of several columns under a cap beam. */
const BENT_WIDTH_M = 12;
/** Supports keep this far from a deck's ends (the abutment carries the end). */
const END_CLEAR_M = 6;

export interface PierDeck {
  run: TransportRun;
  /** Scene y of the deck's tread at (x, z), or null off its tread. */
  deckAt(x: number, z: number): number | null;
  /** Pavement to the underside of the structure, metres. */
  depthM: number;
  /** Width of the drawn deck, metres. */
  widthM: number;
  span: number;
  /** A wide deck whose bent may stand without its middle column: two clear feet are enough (a rail
   * viaduct skewed over the Connector, whose axis lands on lanes everywhere). */
  anyFoot?: boolean;
}

export interface PierInputs {
  decks: PierDeck[];
  /** Scene y of the terrain at (x, z), or null in a void. */
  ground(x: number, z: number): number | null;
  /** Whether a column footprint centred at (x, z), long side along (dx, dz), is clear of every
   * lane, road, railway and lower deck (pier-clearance.ts). `deck` is the deck it carries. */
  clear(x: number, z: number, dx: number, dz: number, deck: PierDeck): boolean;
}

/** Nominal span for a deck run. */
export function spanFor(run: TransportRun) {
  if (run.cls === 'motorway') return run.sub === 'link' ? PIER_SPAN_M.link : PIER_SPAN_M.mainline;
  return PIER_SPAN_M.street;
}

/** The width transport.ts draws for a deck run that has no ribbon or inventory cross-section. */
export const deckWidthOf = (run: TransportRun) => run.crossSection?.width ?? roadWidth(run);

/**
 * Stations along a deck: from one end, the farthest clear station within [0.6, 1.0] of the
 * span after the last support (or the abutment), else the nearest clear one beyond it; none
 * within END_CLEAR_M of either end, and none on a deck no longer than one span.
 */
export function pierStations(length: number, span: number, ok: (s: number) => boolean) {
  return runSync(pierStationSteps(length, span, ok));
}

function* pierStationSteps(length: number, span: number, ok: (s: number) => boolean): Build<number[]> {
  const out: number[] = [];
  let last = 0, probes = 0;
  while (length - last > span) {
    let pick = -1;
    // The farthest clear station: search down from the span, stopping at the first clear one.
    const lo = last + 0.6 * span, hi = Math.min(last + span, length - END_CLEAR_M);
    for (let k = Math.floor(hi - lo); k >= 0; k--) {
      if (++probes % 8 === 0) yield 'pier search';
      const s = lo + k;
      if (ok(s)) { pick = s; break; }
    }
    if (pick < 0) for (let s = last + span + 1; s <= length - END_CLEAR_M; s += 1) {
      // A blocked footprint can send this search down the entire remaining deck.
      if (++probes % 8 === 0) yield 'pier search';
      if (ok(s)) { pick = s; break; }
    }
    if (pick < 0) break;
    out.push(pick);
    last = pick;
  }
  return out;
}

/** Column offsets across a deck of this width: one on the axis, or a bent of an odd count. */
export function columnOffsets(width: number) {
  if (width <= BENT_WIDTH_M) return [0];
  const count = 2 * Math.round(width / 18) + 1;
  return Array.from({ length: count }, (_, i) => (i / (count - 1) - 0.5) * (width - 3));
}

export interface Support { x: number; z: number; heading: number; top: number; embedM?: number; feet: { x: number; z: number; y: number }[]; capWidth: number;
  /** A shared bent's step up to the higher of two decks: a block on the cap under that deck. */
  pedestals?: { x: number; z: number; y0: number; y1: number }[] }

/** Every support for these decks. A bent needs its axial column clear; outer columns stand where
 * clear and the cap spans the rest (a hammerhead never hangs off one edge column). */
export function placePiers(inputs: PierInputs): Support[] {
  return runSync(placePierSteps(inputs));
}

export function* placePierSteps({ decks, ground, clear }: PierInputs): Build<Support[]> {
  const out: Support[] = [];
  for (const deck of decks) {
    const { run } = deck;
    const line = new Line(run.pts);
    if (line.length <= deck.span) continue;
    const offsets = columnOffsets(deck.widthM);
    const first = out.length;
    const at = (s: number, pair?: number[]): Support | null => {
      const p = line.at(s);
      const y = deck.deckAt(p.x, p.z);
      if (y === null) return null;
      const top = y - deck.depthM;
      const feet: Support['feet'] = [];
      for (const o of pair ?? offsets) {
        const x = p.x - p.dz * o, z = p.z + p.dx * o, g = ground(x, z);
        const ok = g !== null && top - g > MIN_PIER_HEIGHT_M && clear(x, z, p.dx, p.dz, deck);
        if (!ok && o === 0 && !deck.anyFoot) return null;
        if (ok) feet.push({ x, z, y: g! });
      }
      if ((pair || deck.anyFoot) && feet.length < 2) return null;
      if (run.pierLayout?.outerPair && offsets.length === 3 && feet.length === 3) feet.splice(1, 1);
      const capWidth = pair ? Math.max(deck.widthM - 1, 2 * Math.max(-pair[0], pair[1]) + COLUMN_M.across)
        : offsets.length > 1 ? deck.widthM - 1 : 0;
      // A deck cut at a board edge: the whole cap stays this side of it.
      if (run.pierMinZ !== undefined && p.z - Math.abs(p.dx) * capWidth / 2 - Math.abs(p.dz) * (COLUMN_M.along + 0.6) / 2 < run.pierMinZ) return null;
      return { x: p.x, z: p.z, heading: Math.atan2(p.dx, p.dz), top, feet, capWidth, embedM: run.pierLayout ? .08 : undefined };
    };
    // A carve can change the terrain between probes. Keep the accepted
    // footprint instead of sampling it again after a later yield.
    yield* pierStationSteps(line.length, deck.span, s => {
      const support = at(s);
      if (support) out.push(support);
      return !!support;
    });
    // Do not reset the slide at the next road crossing by making these the
    // starting point for the normal station search.
    for (const [s, left, right] of run.pierLayout?.straddles ?? []) {
      if (s < END_CLEAR_M || s > line.length - END_CLEAR_M) continue;
      const p = line.at(s);
      if (out.slice(first).some(q => Math.hypot(p.x - q.x, p.z - q.z) < .6 * deck.span)) continue;
      const support = at(s, [left, right]);
      if (support) out.push(support);
    }
    yield 'pier deck';
  }
  return shareBents(out, decks, ground, clear);
}

/** Two mainline decks running side by side closer than this (edge to edge) share bents, metres. */
const SHARED_GAP_M = 12;
/** Shared bents are on within these z (the south band), metres. */
const SHARED_FROM_Z = 700, SHARED_TO_Z = 1100;
/** A shared bent's cap carries both decks when their undersides differ by at most this, metres: the
 * cap sits under the lower deck and a pedestal (a short column on the cap) carries the higher. */
const SHARED_STEP_M = 4;

/**
 * Shared bents (road kit step 3; I-20's parallel decks): where two motorway decks run side by
 * side, the first deck's bents reach across under the second (a column under it, one cap across
 * both, a pedestal up to the higher deck), and the second deck's own supports within its span of
 * a shared bent go. Elsewhere each keeps its own. On at the I-20/Connector junction (the south
 * band, z 700-1100) for now; City-wide it would change every board's piers, a separate step.
 */
function shareBents(supports: Support[], decks: PierDeck[], ground: PierInputs['ground'], clear: PierInputs['clear']): Support[] {
  const inJunction = (d: PierDeck) => d.run.pts.every(p => p[1] >= SHARED_FROM_Z && p[1] <= SHARED_TO_Z);
  const mainline = decks.filter(d => d.run.cls === 'motorway' && inJunction(d));
  if (mainline.length < 2) return supports;
  const owner = new Map<Support, PierDeck>();
  let k = 0;
  for (const deck of decks) {
    const line = new Line(deck.run.pts);
    if (line.length <= deck.span) continue;
    // placePiers pushed each deck's supports in order; recover which deck each belongs to by
    // its plan point lying on the deck's axis.
    for (; k < supports.length; k++) {
      const sp = supports[k];
      const onAxis = deck.run.pts.some((b, i) => i > 0 && segDistP(sp.x, sp.z, deck.run.pts[i - 1], b) < 0.01);
      if (!onAxis) break;
      owner.set(sp, deck);
    }
  }
  const removed = new Set<Support>(), out: Support[] = [];
  for (const sp of supports) {
    const a = owner.get(sp);
    if (!a || !mainline.includes(a) || removed.has(sp)) { if (!removed.has(sp)) out.push(sp); continue; }
    let merged = sp;
    for (const b of mainline) {
      if (b === a) continue;
      // The nearest point of b's axis, square across a's heading.
      const ux = Math.sin(sp.heading), uz = Math.cos(sp.heading);
      let best: { x: number; z: number; d: number } | null = null;
      for (let i = 1; i < b.run.pts.length; i++) {
        const [p, q] = [b.run.pts[i - 1], b.run.pts[i]], ex = q[0] - p[0], ez = q[1] - p[1], el = Math.hypot(ex, ez) || 1;
        // Parallel enough to share a cap.
        if (Math.abs(ux * ex / el + uz * ez / el) < 0.97) continue;
        const t = Math.max(0, Math.min(1, ((sp.x - p[0]) * ex + (sp.z - p[1]) * ez) / (el * el)));
        const x = p[0] + ex * t, z = p[1] + ez * t, d = Math.hypot(x - sp.x, z - sp.z);
        if (!best || d < best.d) best = { x, z, d };
      }
      if (!best || best.d > (a.widthM + b.widthM) / 2 + SHARED_GAP_M || best.d < (a.widthM + b.widthM) / 2 - 1) continue;
      const y = b.deckAt(best.x, best.z);
      if (y === null) continue;
      const topB = y - b.depthM, g = ground(best.x, best.z);
      if (Math.abs(topB - sp.top) > SHARED_STEP_M || g === null || topB - g <= MIN_PIER_HEIGHT_M || !clear(best.x, best.z, ux, uz, b)) continue;
      // b's own supports along this bent's reach go.
      for (const other of supports) if (owner.get(other) === b && Math.hypot(other.x - best.x, other.z - best.z) < b.span / 2) removed.add(other);
      // The cap runs from a's outer edge to b's, so it is centred between those edges, not the axes
      // (decks of different widths).
      const vx = (best.x - sp.x) / (best.d || 1), vz = (best.z - sp.z) / (best.d || 1), shift = (b.widthM - a.widthM) / 4;
      const top = Math.min(sp.top, topB), mx = (sp.x + best.x) / 2 + vx * shift, mz = (sp.z + best.z) / 2 + vz * shift;
      const pedestals = [...(merged.pedestals ?? [])];
      if (sp.top - top > 0.05) pedestals.push({ x: sp.x, z: sp.z, y0: top, y1: sp.top });
      if (topB - top > 0.05) pedestals.push({ x: best.x, z: best.z, y0: top, y1: topB });
      merged = { x: mx, z: mz, heading: sp.heading, top, feet: [...merged.feet, { x: best.x, z: best.z, y: g }],
        capWidth: best.d + (a.widthM + b.widthM) / 2 - 1, pedestals };
      break;
    }
    out.push(merged);
  }
  return out.filter(sp => !removed.has(sp));
}

function segDistP(x: number, z: number, a: P2, b: P2) {
  const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
  return Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z);
}

/** Instance matrices for supports: one scaled unit box per column and per cap beam. */
export function supportMatrices(supports: Support[]) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const out: number[] = [];
  const box = (x: number, y0: number, y1: number, z: number, across: number, along: number, heading: number) => {
    q.setFromAxisAngle(up, heading);
    m.compose(new THREE.Vector3(x, (y0 + y1) / 2, z), q, new THREE.Vector3(across, y1 - y0, along));
    out.push(...m.elements);
  };
  for (const sp of supports) {
    const capped = sp.capWidth > 0;
    const colTop = capped ? sp.top - CAP_DEPTH_M : sp.top;
    for (const f of sp.feet) box(f.x, f.y - (sp.embedM ?? 0.3), colTop, f.z, COLUMN_M.across, COLUMN_M.along, sp.heading);
    if (capped) box(sp.x, colTop, sp.top, sp.z, sp.capWidth, COLUMN_M.along + 0.6, sp.heading);
    for (const p of sp.pedestals ?? []) box(p.x, p.y0, p.y1, p.z, COLUMN_M.across * 2, COLUMN_M.along + 0.6, sp.heading);
  }
  return new Float32Array(out);
}

/** Supports registered by each board's transport build, keyed by its board data. */
const boards = new Map<object, Float32Array>();
const listeners = new Set<() => void>();
const leads = new WeakSet<object>();
/** Register a board's supports; `lead` draws them before every other board's (downtown's). */
export function setPiers(owner: object, matrices: Float32Array, lead = false) { if (lead) leads.add(owner); boards.set(owner, matrices); for (const f of listeners) f(); }
export function clearPiers(owner: object) { if (boards.delete(owner)) for (const f of listeners) f(); }

/**
 * The City-level support mesh: every registered support as one InstancedMesh of a unit box. It
 * refits whenever a board registers or drops its supports. Call dispose() when City goes.
 */
export function createPierMesh(template?: THREE.Material) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  // A clone of an existing instanced material (the street lamp posts') keeps every setting that
  // keys a shader program, clipping included, so the supports compile nothing new; only the
  // colour (a uniform) changes.
  const material = (template?.clone() as THREE.MeshLambertMaterial | undefined) ?? new THREE.MeshLambertMaterial();
  material.color = new THREE.Color(PAL.concreteDark);
  // City clips its scenery to the board with four planes (city.ts clipScenery), and every
  // instanced program it compiles carries them. Four planes that clip nothing give the supports
  // the same program key (and shadow-depth key) instead of a new pair.
  material.clippingPlanes = [0, 1, 2, 3].map(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
  material.clipShadows = true;
  let mesh = new THREE.InstancedMesh(geometry, material, 1);
  const group = new THREE.Group();
  group.name = 'Bridge supports';
  const refit = () => {
    // The leading board's (downtown's) first, then the rest as they registered: the order every
    // build drew in before downtown's stages ran in tasks (city.ts), when another board's supports
    // could register first. Where two boards' supports coincide, the order picks which one shows.
    const all = [...boards].sort(([a], [b]) => Number(leads.has(b)) - Number(leads.has(a))).map(([, m]) => m);
    const count = all.reduce((n, a) => n + a.length / 16, 0);
    if (count > mesh.instanceMatrix.count) {
      group.remove(mesh);
      mesh.dispose();
      mesh = new THREE.InstancedMesh(geometry, mesh.material, Math.ceil(count * 1.25));
    }
    let k = 0;
    for (const a of all) { (mesh.instanceMatrix.array as Float32Array).set(a, k * 16); k += a.length / 16; }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = 'Bridge piers';
    // Supports receive shadows but cast none: casting compiles one more shadow-depth program
    // (test:perf sweep, 2026-11-28), and the budget allows none.
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
    if (!mesh.parent) group.add(mesh);
    mesh.visible = count > 0;
  };
  listeners.add(refit);
  refit();
  return { group, get mesh() { return mesh; }, dispose() { listeners.delete(refit); group.removeFromParent(); mesh.dispose(); geometry.dispose(); (mesh.material as THREE.Material).dispose(); } };
}

/** Helpers for transport.ts: a plan point's distance along a polyline, for tests. */
export const pointAt = (pts: P2[], s: number) => new Line(pts).at(s);
