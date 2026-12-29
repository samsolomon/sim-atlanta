import type { GroundYield } from '../../terrain/surface';
import { CAR_FLOOR, CAR_WIDTH } from '../../vignette/cq400';
import type { Face, Gain } from './lindbergh';

// Shared parts for the two stations north of Lindbergh. Everything is
// written through the North Line's face callback, so it joins that batch.

export type V3 = [number, number, number];
export interface RailPoint { x: number; z: number; bed: number; head: number; dx: number; dz: number }
/** Supplied by the track. Heights are scene y. Left is west of northbound. */
export type RailSection = (route: 'RED' | 'GOLD', z: number) => { left: RailPoint; right: RailPoint };
/** A constant, or a height that follows the station's length. */
export type Level = number | ((u: number) => number);

export const datum = 323.8;
export const lip = CAR_WIDTH / 2 + .13;
export const soffit = 4.9;
export const nearM = 800;

/** Enter the detailed form at 800 m from the island, leave it at 900 m. */
export function stationForm(distance: number, previous: 'near' | 'far' = 'far'): 'near' | 'far' {
  return distance < (previous === 'near' ? nearM + 100 : nearM) ? 'near' : 'far';
}

/** u runs along the platform, v across it, y is scene height. */
export function stationFrame(x: number, z: number, bearing: number) {
  const a = bearing * Math.PI / 180, tx = Math.sin(a), tz = -Math.cos(a);
  return {
    at: (u: number, v: number, y: number): V3 => [x + u * tx - v * tz, y, z + u * tz + v * tx],
    local: (px: number, pz: number): [number, number] =>
      [(px - x) * tx + (pz - z) * tz, -(px - x) * tz + (pz - z) * tx],
  };
}
export type Frame = ReturnType<typeof stationFrame>;

/** Each running track on the station's own normal section. The rails are
 * read at the z where that track crosses u, never paired by chainage. */
export function railLocator(route: 'RED' | 'GOLD', rail: RailSection, frame: Frame) {
  return (u: number) => (['left', 'right'] as const).map(side => {
    // A track up to 16 m off the axis crosses the section within 16 m of it.
    const centre = frame.at(u, 0, 0)[2];
    let lo = centre - 16, hi = centre + 16;
    const off = (z: number) => {
      const p = rail(route, z)[side];
      return frame.local(p.x, p.z)[0] - u;
    };
    const sign = Math.sign(off(hi) - off(lo));
    if (!sign || off(lo) * sign > 0 || off(hi) * sign < 0) throw Error('Station track section');
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (off(mid) * sign < 0) lo = mid; else hi = mid;
    }
    const p = rail(route, (lo + hi) / 2)[side];
    return { ...p, v: frame.local(p.x, p.z)[1] };
  }).sort((a, b) => a.v - b.v);
}

export function kit(face: Face, frame: Frame) {
  const h = (y: Level, u: number) => typeof y === 'number' ? y : y(u);
  /** Wind every face away from a point inside its solid. Then start it at
   * a corner whose first three points span an area, because those are all
   * the batch reads for a normal. A pyramid slope repeats its tip, and a
   * ramp's side its foot. */
  function out(inside: V3, a: V3, b: V3, c: V3, d: V3, colour: string, gain: Gain = 0) {
    const area = (o: V3, p: V3, q: V3, r: V3) => {
      const [m, n] = [[p, o], [r, q]].map(([s, t]) => s.map((k, i) => k - t[i]));
      return [m[1] * n[2] - m[2] * n[1], m[2] * n[0] - m[0] * n[2], m[0] * n[1] - m[1] * n[0]];
    };
    let order = [0, 1, 2, 3];
    const at = [a, b, c, d];
    // The diagonals give a direction even when two corners meet.
    if (area(a, c, b, d).reduce((s, k, i) => s + k * (a[i] - inside[i]), 0) < 0) order = [1, 0, 3, 2];
    for (let i = 0; i < 4; i++) {
      const [p, q, r] = order.map(k => at[k]);
      if (Math.hypot(...area(p, q, p, r)) > 1e-6) break;
      order = [...order.slice(1), order[0]];
    }
    const [p, q, r, t] = order.map(k => at[k]);
    face(p, q, r, t, colour, typeof gain === 'number' ? gain : order.map(k => gain[k]) as typeof gain);
  }
  /** Sides, top and optional soffit of a prism on any four plan corners. */
  function prism(ring: [number, number][], y0: Level, y1: Level, colour: string,
    o: { top?: string | false; under?: boolean; gain?: Gain; sides?: number[] } = {}) {
    const low = ring.map(([u, v]) => frame.at(u, v, h(y0, u))), high = ring.map(([u, v]) => frame.at(u, v, h(y1, u)));
    const all = [...low, ...high];
    const inside = [0, 1, 2].map(i => all.reduce((s, p) => s + p[i], 0) / 8) as V3;
    for (const i of o.sides ?? [0, 1, 2, 3]) {
      const j = (i + 1) % 4;
      out(inside, low[i], low[j], high[j], high[i], colour, o.gain);
    }
    if (o.top !== false) out(inside, high[0], high[1], high[2], high[3], o.top ?? colour, o.gain);
    if (o.under) out(inside, low[0], low[1], low[2], low[3], colour, o.gain);
  }
  const box = (u0: number, u1: number, v0: number, v1: number, y0: Level, y1: Level, colour: string,
    o?: Parameters<typeof prism>[4]) => prism([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], y0, y1, colour, o);
  /** A horizontal sheet, lit from below or lying on a floor. */
  const sheet = (u0: number, u1: number, v0: number, v1: number, y: Level, colour: string, gain: Gain = 0) =>
    out(frame.at((u0 + u1) / 2, (v0 + v1) / 2, h(y, (u0 + u1) / 2) - 1),
      frame.at(u0, v0, h(y, u0)), frame.at(u1, v0, h(y, u1)), frame.at(u1, v1, h(y, u1)), frame.at(u0, v1, h(y, u0)), colour, gain);
  /** A vertical panel between two plan points. */
  const panel = (a: [number, number], b: [number, number], y0: Level, y1: Level, colour: string, gain: Gain = 0) =>
    face(frame.at(...a, h(y0, a[0])), frame.at(...b, h(y0, b[0])), frame.at(...b, h(y1, b[0])), frame.at(...a, h(y1, a[0])), colour, gain);
  /** Four slopes to a point, on a lit clerestory when it has a height. */
  function pyramid(u: number, v: number, half: number, y: number, clerestory: number, rise: number, roof: string, glass: string) {
    if (clerestory) box(u - half + .7, u + half - .7, v - half + .7, v + half - .7, y, y + clerestory, glass, { top: false, gain: 5 });
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => frame.at(u + a * half, v + b * half, y + clerestory));
    const tip = frame.at(u, v, y + clerestory + rise), inside = frame.at(u, v, y + clerestory);
    for (let i = 0; i < 4; i++) out(inside, ring[i], ring[(i + 1) % 4], tip, tip, roof);
  }
  /** Barrel along u or v. Its springing line sits at y. */
  function vault(axis: 'u' | 'v', a: number, b: number, centre: number, radius: number, rise: number, y: number,
    segments: number, colour: string, o: { ends?: string; ribs?: number; rib?: string; gain?: number } = {}) {
    const at = (along: number, i: number, grow = 0): V3 => {
      const t = i * Math.PI / segments, across = centre - (radius + grow) * Math.cos(t), up = y + (rise + grow) * Math.sin(t);
      return axis === 'u' ? frame.at(along, across, up) : frame.at(across, along, up);
    };
    const mid = (a + b) / 2, inside = axis === 'u' ? frame.at(mid, centre, y) : frame.at(centre, mid, y);
    for (let i = 0; i < segments; i++) {
      out(inside, at(a, i), at(b, i), at(b, i + 1), at(a, i + 1), colour, o.gain);
      for (let k = 0; k < (o.ribs ?? 0); k++) {
        const s = a + (b - a) * k / (o.ribs! - 1) - .12;
        out(inside, at(s, i, .1), at(s + .24, i, .1), at(s + .24, i + 1, .1), at(s, i + 1, .1), o.rib!);
      }
      if (o.ends) for (const end of [a, b]) {
        const hub = axis === 'u' ? frame.at(end, centre, y) : frame.at(centre, end, y);
        // The end is flat, so one face takes two segments of the fan.
        if (i % 2 === 0) out(inside, hub, at(end, i), at(end, i + 1), at(end, i + 2), o.ends, 4);
      }
    }
  }
  /** Twin box heads on a slim mast, as at both stations. */
  function lamp(u: number, v: number, y: number, height: number, across: boolean, mast: string, high: boolean) {
    const bar = (l: number, w: number, y0: number, y1: number, colour: string, o?: Parameters<typeof prism>[4]) =>
      across ? box(u - w, u + w, v - l, v + l, y0, y1, colour, o) : box(u - l, u + l, v - w, v + w, y0, y1, colour, o);
    box(u - .1, u + .1, v - .1, v + .1, y, y + height, mast, { top: false });
    bar(1.5, .1, y + height, y + height + .16, mast, { sides: high ? undefined : across ? [1, 3] : [0, 2] });
    for (const s of [-1, 1]) {
      const [cu, cv] = across ? [u, v + s * 1.5] : [u + s * 1.5, v];
      // The rim is lit like the Lindbergh heads. The cap stays dark.
      if (high) box(cu - .32, cu + .32, cv - .32, cv + .32, y + height - .1, y + height + .2, '#fff0cf', { top: false, gain: 40 });
      // Low has no rim, so its cap sits on the arm just above the light.
      sheet(cu - .32, cu + .32, cv - .32, cv + .32, y + height + (high ? .2 : -.08), mast);
      sheet(cu - .4, cu + .4, cv - .4, cv + .4, y + height - .12, '#fff0cf', 60);
    }
  }
  return { out, prism, box, sheet, panel, pyramid, vault, lamp };
}
export type Kit = ReturnType<typeof kit>;

/** The island between two boarding lips. Its edges follow each track. */
export function island(k: Kit, locate: ReturnType<typeof railLocator>, half: number, cuts: number[],
  paving: (u: number) => string, lights: number[] = [], litEdges = true) {
  // A pool of 2.1 under each lamp, falling to about .25 halfway between.
  // Lindbergh peaks at 5.15 on darker tile. These pavers are pale.
  const light = (u: number) => 2.1 / (1 + (Math.min(...lights.map(l => Math.abs(u - l))) / 1.4) ** 2);
  const sorted = (n: number[]) => [...new Set([-half, ...n.filter(u => Math.abs(u) < half), half])].sort((a, b) => a - b);
  const stations = sorted(cuts).map(u => {
    const [a, b] = locate(u);
    return { u, a: a.v + lip, b: b.v - lip, bed: (a.bed + b.bed) / 2, top: (a.head + b.head) / 2 + CAR_FLOOR };
  });
  // Split the paving under each lamp and halfway to the next, on the same
  // chords as the sides, so a pool can end without opening a seam.
  const pools = lights.flatMap((l, i) => i ? [(l + lights[i - 1]) / 2, l] : [l]);
  for (let i = 1; i < stations.length; i++) {
    const s = stations[i - 1], t = stations[i];
    const mix = (p: 'a' | 'b' | 'bed' | 'top', u: number) => s[p] + (t[p] - s[p]) * (u - s.u) / (t.u - s.u);
    const y = (p: 'bed' | 'top') => (u: number) => mix(p, u);
    const ring = (u: number, e: number, from: 'a' | 'b', w0: number, to: 'a' | 'b', w1: number): [number, number][] =>
      [[u, mix(from, u) + w0], [e, mix(from, e) + w0], [e, mix(to, e) + w1], [u, mix(to, u) + w1]];
    const lit = (u: number, e: number): Gain => lights.length ? [light(u), light(e), light(e), light(u)] : 0;
    k.prism(ring(s.u, t.u, 'a', 0, 'b', 0), y('bed'), y('top'), '#b7b2a5', { top: false, sides: [0, 2, ...i === 1 ? [3] : [], ...i === stations.length - 1 ? [1] : []] });
    const parts = [s.u, ...pools.filter(u => u > s.u + .3 && u < t.u - .3), t.u];
    const edge = (u: number, e: number, gain: Gain) => {
      k.prism(ring(u, e, 'a', 0, 'a', .45), y('bed'), y('top'), '#e4e0d2', { sides: [], gain });
      k.prism(ring(u, e, 'b', 0, 'b', -.45), y('bed'), y('top'), '#e4e0d2', { sides: [], gain });
    };
    for (let j = 1; j < parts.length; j++) {
      const [u, e] = [parts[j - 1], parts[j]];
      k.prism(ring(u, e, 'a', .45, 'b', -.45), y('bed'), y('top'), paving((s.u + t.u) / 2), { sides: [], gain: lit(u, e) });
      if (litEdges) edge(u, e, lit(u, e));
    }
    // Low keeps its long edge strips at one even level.
    if (!litEdges) edge(s.u, t.u, lights.length ? .5 : 0);
  }
  return stations;
}

/** Hold a strip of ground under a surface. The floor is that surface
 * itself, sampled at the queried point, never a constant drop. */
export function strip(frame: Frame, u0: number, u1: number, v0: number, v1: number, floor: (u: number) => number): GroundYield {
  const ring = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => {
    const [x, , z] = frame.at(u, v, 0);
    return [x, z] as [number, number];
  });
  return { ring, floor: (x, z) => floor(Math.max(u0, Math.min(u1, frame.local(x, z)[0]))) };
}

/** One normal per face from its first three corners, as the North Line
 * batch computes it. A repeated corner among those three leaves none. */
export function batchNormals(position: ArrayLike<number>) {
  const normal = new Float32Array(position.length);
  for (let i = 0; i < position.length; i += 12) {
    const p = [0, 1, 2].map(k => position[i + 3 + k] - position[i + k]), q = [0, 1, 2].map(k => position[i + 6 + k] - position[i + k]);
    const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...n) || 1;
    for (let k = 0; k < 12; k++) normal[i + k] = n[k % 3] / l;
  }
  return normal;
}

/** One indexed copy, as the North Line batch stores it. */
export function collect(draw: (face: Face) => void) {
  const position: number[] = [], colour: string[] = [], index: number[] = [];
  const lamps: { first: number; gain: Gain }[] = [];
  draw((a, b, c, d, tint, gain = 0) => {
    const i = colour.length;
    position.push(...a, ...b, ...c, ...d);
    colour.push(tint, tint, tint, tint);
    if (gain) lamps.push({ first: i, gain });
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  });
  return { position, colour, index, lamps, triangles: index.length / 3 };
}
