import type { Build } from '../core/slice';
import type { Pattern, Stop, TimetableFile } from '../model/types';
import { ease, pointAt, type Schedule } from './engine';
import { feedEnd, projectedSource, serviceRuns, serviceRunsRegular, weekdayOf, type ServiceDay } from './time';

export interface BayGeometry {
  pose(lon: number, lat: number, heading: number, standing: boolean): BayPose | null;
  overlaps(a: BayPose, b: BayPose): boolean;
}

interface BayPose { x: number; z: number; a: number }
type Window = [start: number, end: number];
type Passage = { bay: number; window: Window };
type Wait = { bay: number; window: Window; id: string };
export type RunBayWork = (work: Build<void>) => void;
type Table = TimetableFile['timetables'][number];

function add(windows: Window[], start: number, end: number) {
  const last = windows.at(-1);
  if (last && last[1] >= start) last[1] = Math.max(last[1], end);
  else windows.push([start, end]);
}

function timeAt(distance: number, from: number, to: number, dep: number, arr: number) {
  if (distance <= from) return dep;
  if (distance >= to) return arr;
  let lo = 0, hi = 1;
  const fraction = (distance - from) / (to - from);
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < fraction) lo = mid;
    else hi = mid;
  }
  return dep + (lo + hi) / 2 * (arr - dep);
}

/** The longest uninterrupted part of a wait. Ties keep the earliest opening. */
function longest([start, end]: Window, blockers: Window[]): Window {
  const merged: Window[] = [];
  for (const [a, b] of blockers.filter(([a, b]) => a < end && b > start).sort((a, b) => a[0] - b[0])) {
    add(merged, Math.max(a, start), Math.min(b, end));
  }
  let best: Window = [end, end];
  let cursor = start;
  for (const [a, b] of merged) {
    if (a - cursor > best[1] - best[0]) best = [cursor, a];
    cursor = b;
  }
  if (end - cursor > best[1] - best[0]) best = [cursor, end];
  return best;
}

/** Work in path metres once per shape. Convert the occupied metres to timetable
 * seconds with the same interpolation used for bus positions. */
export class BayWindows {
  private readonly bays: { stop: Stop; pose: BayPose }[];
  private readonly tables: { table: Table; end: number; patterns: Passage[][]; waits: (Passage | undefined)[] }[] = [];
  private readonly compile: Build<void>;
  private requestedDay = 0;
  private working = false;
  private day = 0;
  private windows = new Map<string, Window>();

  constructor(schedule: Schedule, tables: Table[], stops: Stop[], private readonly geometry: BayGeometry,
    private readonly run: RunBayWork, private readonly signal?: AbortSignal) {
    this.bays = stops.flatMap(stop => {
      const pose = geometry.pose(stop.lon, stop.lat, 0, true);
      return pose ? [{ stop, pose }] : [];
    });
    this.compile = this.compilePatterns(schedule, tables);
  }

  private *compilePatterns(schedule: Schedule, tables: Table[]): Build<void> {
    const { bays, geometry } = this;
    const paths = new Map<string, Window[][]>();
    function* pathWindows(id: string): Build<Window[][]> {
      const cached = paths.get(id);
      if (cached) return cached;
      const windows: Window[][] = bays.map(() => []);
      paths.set(id, windows);
      const path = schedule.path(id);
      if (!path) return windows;
      // The snap allowance plus a bus footprint fits inside this coarse search.
      const pad = 0.0006;
      for (let i = 1; i < path.cum.length; i++) {
        if (i % 32 === 0) yield 'bus bay path';
        const x = path.coords[2 * i], y = path.coords[2 * i + 1];
        const a = path.coords[2 * i - 2], b = path.coords[2 * i - 1];
        if (!bays.some(({ stop }) => stop.lon >= Math.min(a, x) - pad && stop.lon <= Math.max(a, x) + pad &&
            stop.lat >= Math.min(b, y) - pad && stop.lat <= Math.max(b, y) + pad)) continue;
        const start = path.cum[i - 1], end = path.cum[i];
        const steps = Math.max(1, Math.ceil((end - start) / 0.5));
        for (let step = 0; step < steps; step++) {
          yield 'bus bay path';
          const lo = start + (end - start) * step / steps;
          const hi = start + (end - start) * (step + 1) / steps;
          const { lon, lat, heading } = pointAt(path, (lo + hi) / 2);
          const pose = geometry.pose(lon, lat, heading, false);
          if (!pose) continue;
          for (const [bay, model] of bays.entries()) {
            if (geometry.overlaps(model.pose, pose)) add(windows[bay], lo, hi);
          }
        }
      }
      return windows;
    };
    for (const table of tables) {
      const patterns: Passage[][] = [];
      const waits: (Passage | undefined)[] = [];
      for (const pattern of table.patterns) {
        const windows = yield* pathWindows(pattern.pathId);
        patterns.push(this.published(pattern, windows, geometry));
        const bay = bays.findIndex(({ stop }) => stop.id === pattern.stops.at(-1));
        waits.push(bay < 0 || pattern.layoverFrom == null ? undefined :
          { bay, window: [pattern.layoverFrom, pattern.dep.at(-1)!] });
        yield 'bus bay pattern';
      }
      this.tables.push({ table, end: feedEnd(table.services) || 99_991_231, patterns, waits });
    }
  }

  private published(pattern: Pattern, paths: Window[][], geometry: BayGeometry): Passage[] {
    const passages: Passage[] = [];
    for (const [bay, { pose }] of this.bays.entries()) {
      const windows: Window[] = [];
      for (let i = 0; i < pattern.stops.length; i++) {
        const dep = i === pattern.stops.length - 1 ? pattern.layoverFrom ?? pattern.dep[i] : pattern.dep[i];
        const berth = this.bays.find(({ stop }) => stop.id === pattern.stops[i]);
        const from = pattern.dist[i], to = pattern.dist[i + 1];
        const arr = pattern.arr[i + 1];
        const at = pattern.arr[i];
        const stand = berth ? geometry.overlaps(pose, berth.pose) : paths[bay].some(([a, b]) => a <= from && from <= b);
        if (stand) add(windows, at, dep);
        if (i === pattern.stops.length - 1) break;
        for (const [a, b] of paths[bay]) {
          if (b < from || a > to) continue;
          // Pad movement around snap seams, within the published leg. A
          // stand hands its position to the inferred wait without a gap.
          const enter = Math.max(dep, timeAt(a, from, to, dep, arr) - 0.5);
          const leave = from === to ? arr : Math.min(arr, timeAt(b, from, to, dep, arr) + 0.5);
          add(windows, enter, leave);
        }
      }
      for (const window of windows) passages.push({ bay, window });
    }
    return passages;
  }

  private *build(targetDay: number): Build<Map<string, Window> | undefined> {
    const windows = new Map<string, Window>();
    const midnight = Date.UTC(Math.floor(targetDay / 10000), Math.floor(targetDay / 100) % 100 - 1, targetDay % 100);
    const blockers: Window[][] = this.bays.map(() => []);
    const waits: Wait[] = [];
    for (let offset = -2; offset <= 1; offset++) {
      const date = new Date(midnight + offset * 86_400_000);
      const ymd = date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
      const service = { ymd, weekday: weekdayOf(ymd) };
      for (const { table, end, patterns, waits: inferred } of this.tables) {
        const source = projectedSource(service, end);
        const runs = table.services.map(s => ymd > end ? serviceRunsRegular(s, source) : serviceRuns(s, source));
        for (const [pi, si, start] of table.trips) {
          if (this.requestedDay !== targetDay || this.signal?.aborted) return;
          yield 'bus bay service';
          if (!runs[si]) continue;
          const time = start + 86400 * offset;
          for (const { bay, window: [a, b] } of patterns[pi]) blockers[bay].push([time + a, time + b]);
          const wait = inferred[pi];
          if (wait) waits.push({ bay: wait.bay, id: `${table.feed}:trip:${pi}-${start}-${ymd}`,
            window: [time + wait.window[0], time + wait.window[1]] });
        }
      }
    }
    waits.sort((a, b) => a.window[0] - b.window[0] || a.id.localeCompare(b.id));
    for (const { bay, window, id } of waits) {
      if (this.requestedDay !== targetDay || this.signal?.aborted) return;
      const visible = longest(window, blockers[bay]);
      windows.set(id, visible);
      if (visible[0] < visible[1]) {
        for (const [i, { pose }] of this.bays.entries()) {
          if (this.geometry.overlaps(pose, this.bays[bay].pose)) blockers[i].push(visible);
        }
      }
      yield 'bus bay wait';
    }
    return windows;
  }

  private *prepare(): Build<void> {
    try {
      for (const step of this.compile) {
        if (this.signal?.aborted) return;
        yield step;
      }
      while (!this.signal?.aborted && this.requestedDay !== this.day) {
        const day = this.requestedDay;
        const windows = yield* this.build(day);
        // A scrub while planning must never publish the obsolete service day.
        if (!windows || day !== this.requestedDay || this.signal?.aborted) continue;
        this.day = day;
        this.windows = windows;
      }
    } finally {
      this.working = false;
    }
  }

  requestDay(day: ServiceDay) {
    if (this.signal?.aborted) return;
    this.requestedDay = day.ymd;
    if (this.day !== day.ymd && !this.working) {
      this.working = true;
      this.run(this.prepare());
    }
  }

  shows(day: ServiceDay, id: string, priority: boolean) {
    if (this.signal?.aborted || !this.day) return false;
    const window = this.windows.get(id);
    if (day.ymd === this.day) return priority || !window || (day.secs >= window[0] && day.secs < window[1]);
    // Trip IDs include their service date. A previous map covers adjacent days,
    // but a distant scrub cannot use it to admit any wait missing from the map.
    if (!window) return false;
    const utc = (ymd: number) => Date.UTC(Math.floor(ymd / 10000), Math.floor(ymd / 100) % 100 - 1, ymd % 100);
    const elapsed = day.secs + (utc(day.ymd) - utc(this.day)) / 1000;
    return priority || (elapsed >= window[0] && elapsed < window[1]);
  }
}
