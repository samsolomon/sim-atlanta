import type * as THREE from 'three';
import { Box3, Vector3 } from 'three';
import { rng, type Line } from '../vignette/geom';
import { freewaySegmentDirection, freewayTrafficAt, type TrafficConditions } from './traffic-hours';

/** A stretch of a lane that carries cars. */
export interface FlowRun { line: Line; from: number; to: number }
/**
 * A car is at the place a driver gets to in (its start + the clock) seconds. With one speed towards Five Points and
 * one away from it, that time is `slow.inbound` x the inbound metres + `slow.outbound` x the others: one table of inbound
 * metres (`inbound`, every CELL_M along the run) serves every hour.
 */
export interface FlowTrack<Car extends { length: number }> {
  run: FlowRun; inbound: Float32Array; period: number; starts: Float64Array; cars: Car[]; pieces: Box3[] }
/** Metres between two points of a run's table, and points in one piece, which is culled whole. */
const CELL_M = 10, PIECE = 14;
/** Where a lane passes Five Points, inbound turns to outbound over this far each side. */
const BLEND_M = 1000;
/** Metres kept clear between two bumpers, whatever the draw of the gaps. */
export const FLOW_CLEAR = 3.5;
/** Two lanes closer than this, going the same way, are one piece of road: the later one carries no car there. Lanes
 * that meet at an angle need more, as a truck's tail is still across the join. */
const LANE = 2.6, ANGLED = 10, CELL = 7, BEND = 24;
const MPS = .44704;

/** The traffic of one minute, for each direction: seconds a metre and cars a metre. */
interface Minute { slow: [number, number]; cars: [number, number] }
/** The traffic around a moment. Linear between whole minutes of the scene clock, so it is a pure function of it. */
export class FlowHours {
  private readonly minutes = new Map<number, Minute>();
  slowIn = 0; slowOut = 0; seconds = 0;
  constructor(private readonly at: (now: Date, direction: 'inbound' | 'outbound') => TrafficConditions = freewayTrafficAt) {}
  set(clockMs: number) {
    this.seconds = clockMs / 1000;
    const { a, b, f } = this.pair(this.seconds);
    this.slowIn = a.slow[0] + (b.slow[0] - a.slow[0]) * f; this.slowOut = a.slow[1] + (b.slow[1] - a.slow[1]) * f;
  }
  /** Cars a second onto a run with these metres in each direction, so that its mean density is the hour's. */
  flow(seconds: number, inbound: number, outbound: number) {
    const { a, b, f } = this.pair(seconds), mix = (k: 'slow' | 'cars', i: 0 | 1) => a[k][i] + (b[k][i] - a[k][i]) * f;
    return (mix('cars', 0) * inbound + mix('cars', 1) * outbound) / (mix('slow', 0) * inbound + mix('slow', 1) * outbound);
  }
  private readonly out = { a: null as unknown as Minute, b: null as unknown as Minute, f: 0 };
  private pair(seconds: number) {
    const m = Math.floor(seconds / 60), out = this.out;
    out.a = this.minute(m); out.b = this.minute(m + 1); out.f = seconds / 60 - m;
    return out;
  }
  private minute(m: number) {
    let minute = this.minutes.get(m);
    if (!minute) {
      if (this.minutes.size > 400) this.minutes.clear();
      const now = new Date(m * 60000), i = this.at(now, 'inbound'), o = this.at(now, 'outbound');
      minute = { slow: [1 / (i.speedMph * MPS), 1 / (o.speedMph * MPS)], cars: [i.density / 1000, o.density / 1000] };
      this.minutes.set(m, minute);
    }
    return minute;
  }
}
/** The slowest speed (m/s) and the most cars a second the hours ask for, which size the pattern (tested). */
export const FLOW_SLOWEST = 21 * MPS, FLOW_MOST = .48;

/** A stretch (m) cut shorter than this carries no cars. A whole lane that short is a link, and does. */
export const SHORTEST = 60;
const SHORTEST_LINK = 30;

/**
 * The runs of each lane that no earlier lane covers, a lane a step. Links come last, so they cut no other lane. Lanes that only cross, over or under, keep their cars.
 */
export function* flowRunSteps(lanes: readonly { line: Line }[], shortest = SHORTEST): Generator<string, (FlowRun & { lane: number })[]> {
  // Points by grid cell as linked lists in flat arrays: a board has some 126,000.
  const heads = new Map<number, number>(), next: number[] = [], xs: number[] = [], zs: number[] = [], dx: number[] = [], dz: number[] = [];
  const runs: (FlowRun & { lane: number })[] = [], key = (a: number, b: number) => (a + 32768) * 65536 + b + 32768;
  const link = (lane: number) => lanes[lane].line.length <= shortest, order = [...lanes.keys()];
  for (const lane of [...order.filter(i => !link(i)), ...order.filter(link)]) {
    const { line } = lanes[lane], least = link(lane) ? SHORTEST_LINK : shortest;
    let from = -1, near = -1, met = false;
    const held: number[] = [], run: number[] = [], own: number[] = [];
    // Only a stretch that carries cars takes its place from the lanes after it.
    const keep = () => {
      for (let k = 0; k < own.length; k += 4) {
        const at = key(Math.floor(own[k] / CELL), Math.floor(own[k + 1] / CELL));
        next.push(heads.get(at) ?? -1); heads.set(at, xs.length);
        xs.push(own[k]); zs.push(own[k + 1]); dx.push(own[k + 2]); dz.push(own[k + 3]);
      }
    };
    const end = (to: number) => { if (from >= 0 && to - from > least) { runs.push({ line, from, to, lane }); for (const v of run) own.push(v); } from = -1; run.length = 0; };
    for (let s = 0; s < line.length; s += 2) {
      const p = line.at(s), a = Math.floor(p.x / CELL), b = Math.floor(p.z / CELL);
      let taken = false;
      for (let i = -1; i < 2 && !met; i++) for (let j = -1; j < 2 && !met; j++)
        for (let k = heads.get(key(a + i, b + j)) ?? -1; k >= 0; k = next[k]) {
          if (dx[k] * p.dx + dz[k] * p.dz <= .9) continue;
          const d = Math.hypot(xs[k] - p.x, zs[k] - p.z);
          if (d < LANE) { taken = met = true; break; }
          taken ||= d < LANE + ANGLED * Math.abs(dx[k] * p.dz - dz[k] * p.dx);
        }
      if (taken) {
        if (near < 0) near = s;
        // Two lanes side by side only look angled for a moment where both bend: that is no join.
        if (met || s - near > BEND) { end(near); held.length = 0; }
        else if (from >= 0) held.push(p.x, p.z, p.dx, p.dz);
        if (met) met = false, near = Math.min(near, s), held.length = 0;
        continue;
      }
      run.push(...held);
      held.length = 0; near = -1;
      if (from < 0) from = s;
      run.push(p.x, p.z, p.dx, p.dz);
    }
    end(near >= 0 && from >= 0 && line.length - near > BEND ? near : line.length);
    keep();
    yield 'lane flow runs';
  }
  return runs;
}
export function flowRuns(lanes: readonly { line: Line }[], shortest?: number) {
  const steps = flowRunSteps(lanes, shortest);
  for (;;) { const step = steps.next(); if (step.done) return step.value; }
}

/**
 * Cars on a run as a pattern in time, for good. It is a pure function of the clock, so a reload or a shifted clock gives
 * the same cars, and slow traffic bunches up by itself. Two cars of a run never overlap: the gap is at least the
 * time both need to clear a point at the slowest speed. Quieter hours leave cars out, and a car is in or out from the
 * moment it enters the run, so none goes or comes on the road.
 */
export function flowTrack<Car extends { length: number; threshold: number }>(run: FlowRun, seed: number, car: (random: () => number) => Car,
  at: (s: number) => { x: number; z: number } = s => run.line.at(s), height: readonly [number, number] = [-1e3, 1e3], margin = 13): FlowTrack<Car> {
  const random = rng(seed), length = run.to - run.from, n = Math.max(1, Math.ceil(length / CELL_M)), cell = length / n;
  const inbound = new Float32Array(n + 1), reach = Math.round(BLEND_M / CELL_M), towards: number[] = [0];
  // Direction of every cell of the whole line, then its mean over BLEND_M each side.
  const all = Math.max(1, Math.round(run.line.length / CELL_M)), step = run.line.length / all;
  for (let i = 0; i < all; i++) {
    const a = at(i * step), from = [a.x, a.z] as const, b = at((i + 1) * step);
    towards.push(towards[i] + (freewaySegmentDirection(from, [b.x, b.z]) === 'inbound' ? 1 : 0));
  }
  for (let i = 0; i < n; i++) {
    const c = Math.min(all - 1, Math.floor((run.from + (i + .5) * cell) / step)), lo = Math.max(0, c - reach), hi = Math.min(all, c + reach + 1);
    inbound[i + 1] = inbound[i] + (towards[hi] - towards[lo]) / (hi - lo) * cell;
  }
  const headway = 1 / FLOW_MOST, count = Math.ceil(length / FLOW_SLOWEST / headway) + 1, period = count * headway;
  const cars = Array.from({ length: count }, () => car(random));
  const need = cars.map((c, i) => ((c.length + cars[(i + count - 1) % count].length) / 2 + FLOW_CLEAR) / FLOW_SLOWEST);
  const extra = cars.map(() => -Math.log(1 - random() * .95));
  const wanted = need.reduce((a, b) => a + b, 0), spare = extra.reduce((a, b) => a + b, 0);
  // A few trucks on a short run can need longer than its share of time: it then comes round a little later.
  const round = Math.max(period, wanted * 1.1), room = round - wanted;
  const starts = new Float64Array(count), turn = random() * round;
  let t = turn;
  for (let i = 0; i < count; i++) { starts[i] = t; t += need[(i + 1) % count] + extra[i] / spare * room; }
  for (let i = 0; i < count; i++) starts[i] %= round;
  // Sorted again after the turn: a rotation, and the cars go with their starts.
  const first = starts.indexOf(starts.reduce((a, b) => Math.min(a, b)));
  const order = cars.map((_, i) => (i + first) % count);
  const pieces: Box3[] = [];
  for (let k = 0; k < n; k += PIECE) {
    const box = new Box3();
    for (let i = k; i <= Math.min(n, k + PIECE); i++) { const p = at(run.from + i * cell); box.expandByPoint(POINT.set(p.x, 0, p.z)); }
    box.min.set(box.min.x - margin, height[0], box.min.z - margin); box.max.set(box.max.x + margin, height[1], box.max.z + margin);
    pieces.push(box);
  }
  return { run, inbound, period: round, starts: starts.map((_, i) => starts[order[i]]), cars: order.map(i => cars[i]), pieces };
}
const POINT = new Vector3();

/** Calls `put` with each car that may be in view at the moment `hours` is set to, and its place on the line in metres. */
export function eachFlowCar<Car extends { length: number; threshold: number }>(track: FlowTrack<Car>, hours: FlowHours, view: THREE.Frustum | undefined, put: (car: Car, s: number) => void) {
  const { starts, period, pieces, inbound, cars, run } = track, n = starts.length, last = inbound.length - 1, cell = (run.to - run.from) / last;
  const { slowIn, slowOut, seconds } = hours, a = (slowIn - slowOut), b = slowOut * cell, totalIn = inbound[last], totalOut = run.to - run.from - totalIn;
  const phase = ((seconds % period) + period) % period;
  for (let p = 0; p < pieces.length; p++) {
    if (view && !view.intersectsBox(pieces[p])) continue;
    // The cars of a piece are one run of starts, perhaps wrapped past the last.
    let j = p * PIECE;
    const end = Math.min(last, j + PIECE), from = a * inbound[j] + b * j, to = a * inbound[end] + b * end;
    let i = lower(starts, from >= phase ? from - phase : from - phase + period);
    for (let k = 0; k < n; k++, i++) {
      if (i === n) i = 0;
      let at = starts[i] + phase;
      if (at >= period) at -= period;
      if (at < from || at >= to) break;
      const car = cars[i];
      if (car.threshold * FLOW_MOST >= hours.flow(seconds - at, totalIn, totalOut)) continue;
      while (j < end - 1 && a * inbound[j + 1] + b * (j + 1) <= at) j++;
      const t0 = a * inbound[j] + b * j, t1 = a * inbound[j + 1] + b * (j + 1);
      put(car, run.from + (j + (at - t0) / (t1 - t0)) * cell);
    }
  }
}
function lower(a: Float64Array, v: number) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; }
