import { runSync, type Build } from '../core/slice';
import { pointInRing, type Builder, type P2 } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import { PAL } from '../vignette/world';
import { gores, mix, ribbons, type Ribbon, type Section } from './connector-corridor';
import { someConnectorLane } from './connector-paint';
import { clip } from './cutting';
import type { TerrainCity } from './transport-data';

/** Distances are between inside lane stripes, before the two inside shoulders. */
const MEDIAN_DISTANCE_M = 12;
const MEDIAN_LEVEL_M = .6;
const BASE_HALF_M = .36;
const TOP_HALF_M = .17;
export const MEDIAN_HEIGHT_M = .84;
const SAMPLE_M = 4;
/** Transport puts 1.8 m of shoulder outside each freeway lane edge. A wider gap
 * between two elevated inside stripes is a void between separate decks. */
const FUSED_DECK_M = 3.6;

type Box = TerrainCity['bounds'];
type Edge = { ribbon: Ribbon; a: Section; b: Section; tx: number; tz: number };
type Row = { a: P2; b: P2; x: number; z: number; nx: number; nz: number; other: Ribbon };
export function medianRowAt(a: Row, b: Row, t: number): Row {
  return {
    a: mix(a.a, b.a, t), b: mix(a.b, b.b, t),
    x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
    nx: a.nx + (b.nx - a.nx) * t, nz: a.nz + (b.nz - a.nz) * t,
    other: t < .5 ? a.other : b.other,
  };
}
export type MedianSpan = { owner: Ribbon; a: Row; b: Row };
export type MedianDeckAt = (ribbon: Ribbon, edge: P2) => number | null;

const opposing = new PlacementIndex<Edge>(16);
const goreIndex = new PlacementIndex<P2[]>(16);
for (const gore of gores) goreIndex.add(gore.ring, gore.ring);

const mainline = ribbons.filter(r => !r.link && !r.hov && r.lanes >= 2 && r.kind !== 'tunnel');
// Choose one sweep for each pair. The Connector's southbound and I-20's eastbound ways are
// monotone in their route's dominant axis, even where a short piece drifts the other way in z.
const sweepsMedian = (r: Ribbon) => {
  const axis = r.road === 'I-20' ? 0 : 1;
  return r.pts.at(-1)![axis] > r.pts[0][axis];
};
function* edges(ribbon: Ribbon): Generator<Edge> {
  for (let i = 1; i < ribbon.rows.length; i++) {
    const a = ribbon.rows[i - 1], b = ribbon.rows[i];
    const dx = b.inner[0] - a.inner[0], dz = b.inner[1] - a.inner[1];
    const length = Math.hypot(dx, dz);
    if (length > .001) yield { ribbon, a, b, tx: dx / length, tz: dz / length };
  }
}
const sweeps = mainline.filter(sweepsMedian).map(ribbon => {
  const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const { inner: [x, z] } of ribbon.rows) {
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minZ = Math.min(box.minZ, z);
    box.maxZ = Math.max(box.maxZ, z);
  }
  return { ribbon, box };
});
for (const r of mainline) {
  if (sweepsMedian(r)) continue;
  for (const e of edges(r)) opposing.add(e, [e.a.inner, e.b.inner], MEDIAN_DISTANCE_M);
}

function medianRow(e: Edge, t: number): Row | null {
  const a = mix(e.a.inner, e.b.inner, t), outer = mix(e.a.outer, e.b.outer, t);
  const vx = a[0] - outer[0], vz = a[1] - outer[1], w = Math.hypot(vx, vz);
  if (!w) return null;
  let best: Row | null = null, distance = MEDIAN_DISTANCE_M;
  for (const o of opposing.at(...a)) {
    if (o.ribbon.road !== e.ribbon.road || e.tx * o.tx + e.tz * o.tz > -.87) continue;
    const dx = o.b.inner[0] - o.a.inner[0], dz = o.b.inner[1] - o.a.inner[1];
    const f = Math.max(0, Math.min(1, ((a[0] - o.a.inner[0]) * dx + (a[1] - o.a.inner[1]) * dz) / (dx * dx + dz * dz)));
    const b = mix(o.a.inner, o.b.inner, f), bx = b[0] - a[0], bz = b[1] - a[1];
    const across = (bx * vx + bz * vz) / w;
    const d = Math.hypot(bx, bz);
    if (d > distance || across < -.08 || Math.abs(bx * e.tx + bz * e.tz) > Math.max(.6, d * .45)) continue;
    const q = mix(o.a.outer, o.b.outer, f);
    if ((q[0] - b[0]) * vx + (q[1] - b[1]) * vz <= 0) continue;
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    // A ramp or gore between the two through carriageways owns this pavement.
    if (someConnectorLane(x, z, .35, undefined, r =>
      r !== e.ribbon && r !== o.ribbon && (r.kind === e.ribbon.kind || r.kind === o.ribbon.kind)) ||
      goreIndex.at(x, z).some(ring => pointInRing(x, z, ring))) continue;
    best = { a, b, x, z, nx: vx / w, nz: vz / w, other: o.ribbon };
    distance = d;
  }
  return best;
}

/** Scan world-space edges before clipping. The same source rows service both sides of a board
 * boundary, including the source segment that straddles it. */
export function* medianSpans(box: Box): Generator<MedianSpan> {
  const pad = MEDIAN_DISTANCE_M + BASE_HALF_M;
  for (const { ribbon, box: way } of sweeps) {
    if (way.maxX < box.minX - pad || way.minX > box.maxX + pad ||
        way.maxZ < box.minZ - pad || way.minZ > box.maxZ + pad) continue;
    for (const e of edges(ribbon)) {
      const a = e.a.inner, b = e.b.inner;
      if (Math.max(a[0], b[0]) < box.minX - pad || Math.min(a[0], b[0]) > box.maxX + pad ||
          Math.max(a[1], b[1]) < box.minZ - pad || Math.min(a[1], b[1]) > box.maxZ + pad) continue;
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / SAMPLE_M);
      let previous = medianRow(e, 0);
      for (let i = 1; i <= n; i++) {
        const next = medianRow(e, i / n);
        if (previous && next) yield { owner: ribbon, a: previous, b: next };
        previous = next;
      }
    }
  }
}

/** Slab transitions and split levels are decided by the actual two carriageway seats. */
export function medianSeat(span: MedianSpan, row: Row, ground: number | null, seat: MedianDeckAt) {
  const left = seat(span.owner, row.a), right = seat(row.other, row.b);
  if (left === null && right === null) return ground;
  if (left === null || right === null) {
    const deck = left ?? right!;
    // A deck toe still on the formation can meet an at-grade carriageway. Seat the
    // divider on that formation, including under the last metre of shoulder fill.
    return ground !== null && Math.abs(deck - ground) < 1.5 ? ground : null;
  }
  const delta = Math.abs(left - right);
  if (delta <= MEDIAN_LEVEL_M && Math.hypot(row.a[0] - row.b[0], row.a[1] - row.b[1]) <= FUSED_DECK_M) {
    return Math.max(left, right);
  }
  // Both carriageways can still be on formation at staggered deck toes. Once either
  // deck rises off the formation, only the shared tread of a fused deck carries a wall.
  return ground !== null && Math.max(Math.abs(left - ground), Math.abs(right - ground), delta) < 1.5 ? ground : null;
}

type Station = Row & { y: number };
const clamp = (f: number, min: number, max: number) => Math.max(min, Math.min(max, f));
const section = (p: Station) => [
  [-BASE_HALF_M, -.12], [-TOP_HALF_M, MEDIAN_HEIGHT_M],
  [TOP_HALF_M, MEDIAN_HEIGHT_M], [BASE_HALF_M, -.12],
].map(([d, h]) => [p.x + p.nx * d, p.y + h, p.z + p.nz * d]);

/** Keep bends, grade breaks and seam-adjacent stations. On level tangents many rows share one
 * concrete prism; there is no separate draw or bottom face. */
export function drawFreewayMedians(...args: Parameters<typeof drawFreewayMediansSteps>) { runSync(drawFreewayMediansSteps(...args)); }

/** drawFreewayMedians as a build that yields every few spans (same quads, same order). */
export function* drawFreewayMediansSteps(box: Box, ground: (x: number, z: number) => number | null, seat: MedianDeckAt, builder: Pick<Builder, 'quad' | 'tri'>): Build<void> {
  const at = (s: MedianSpan, p: Row) => {
    const y = medianSeat(s, p, ground(clamp(p.x, box.minX, box.maxX), clamp(p.z, box.minZ, box.maxZ)), seat);
    return y === null ? null : { ...p, y };
  };
  const nearEdge = (p: Station) =>
    Math.min(p.x - box.minX, box.maxX - p.x, p.z - box.minZ, box.maxZ - p.z) < SAMPLE_M * 2;
  const dist = (a: Station, b: Station) => Math.hypot(a.x - b.x, a.z - b.z);
  const emit = (a: Station, b: Station) => {
    const left = section(a), right = section(b);
    const interior = [...left, ...right].every(([x, , z]) =>
      x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ);
    if (interior) {
      for (let j = 0; j < 3; j++) builder.quad(left[j + 1], left[j], right[j], right[j + 1], PAL.concrete);
      return;
    }
    for (let j = 0; j < 3; j++) {
      const poly = clip([left[j + 1], left[j], right[j], right[j + 1]], box);
      for (let k = 2; k < poly.length; k++) builder.tri([...poly[0]], [...poly[k - 1]], [...poly[k]], PAL.concrete);
    }
  };
  let run: Station[] = [];
  const flush = () => {
    let start = 0;
    for (let i = 2; i <= run.length; i++) {
      const a = run[start], b = run[i];
      if (b && !nearEdge(a) && !nearEdge(b) && dist(a, b) <= 40) {
        const vx = b.x - a.x, vz = b.z - a.z, length2 = vx * vx + vz * vz;
        if (length2 > 0 && run.slice(start + 1, i).every(p => {
          const t = ((p.x - a.x) * vx + (p.z - a.z) * vz) / length2;
          return Math.abs(p.y - (a.y + (b.y - a.y) * t)) < .06 &&
            Math.hypot(p.x - a.x - t * vx, p.z - a.z - t * vz) < .06;
        })) continue;
      }
      emit(a, run[i - 1]);
      start = i - 1;
    }
    run = [];
  };
  function add(span: MedianSpan, start: Row, end: Row, a: Station | null, b: Station | null, depth: number) {
    if (depth > 0) {
      const mid = medianRowAt(start, end, .5), middle = at(span, mid);
      if ((middle && a && b && Math.abs(middle.y - (a.y + b.y) / 2) > .09) ||
          Boolean(middle) !== Boolean(a) || Boolean(middle) !== Boolean(b)) {
        add(span, start, mid, a, middle, depth - 1);
        add(span, mid, end, middle, b, depth - 1);
        return;
      }
    }
    if (!!a !== !!b) {
      let valid = a ? 0 : 1, invalid = a ? 1 : 0, last = (a ?? b)!;
      for (let i = 0; i < 6; i++) {
        const t = (valid + invalid) / 2, p = at(span, medianRowAt(start, end, t));
        if (p) { valid = t; last = p; } else invalid = t;
      }
      if (a) b = last; else a = last;
    }
    if (!a || !b || dist(a, b) < .01) { flush(); return; }
    const previous = run.at(-1);
    if (previous && (dist(previous, a) > .01 || Math.abs(previous.y - a.y) > .04)) flush();
    if (!run.length) run.push(a);
    run.push(b);
  }
  let spans = 0;
  for (const span of medianSpans(box)) {
    if (++spans % 16 === 0) yield 'transport medians';
    if (Math.max(span.a.x, span.b.x) < box.minX - BASE_HALF_M ||
        Math.min(span.a.x, span.b.x) > box.maxX + BASE_HALF_M ||
        Math.max(span.a.z, span.b.z) < box.minZ - BASE_HALF_M ||
        Math.min(span.a.z, span.b.z) > box.maxZ + BASE_HALF_M) continue;
    add(span, span.a, span.b, at(span, span.a), at(span, span.b), 3);
  }
  flush();
}
