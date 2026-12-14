/**
 * Ghost-only North Line tunnel (PR B of ghost platforms, 2026-11-28). City draws the North Line
 * only where it's open, by its portal near Brookwood (city/midtown-marta-rail.ts), and drops cars
 * past the mouth. From the far side of Civic Center to that portal the line runs in tunnel
 * past North Avenue, Midtown and Arts Center. This module gives CityTrains an
 * alignment for that stretch, so its trains draw as #737's ghosts with their track window and their
 * stations' ghost platforms (city/ghost-stations.ts). It is never drawn as track.
 *
 * The centreline is a Red Line GTFS path's shape, hidden wherever it runs beside a mapped North
 * Line tunnel way (vehicle-follow.ts inMappedTunnel, the same claim follow makes). The depth is an
 * estimate, as Sam allowed: none of these stations has a sourced depth, so the track runs at the
 * schematic layer −2 depth (16 m) under the ground, easing up to 6 m at each end of the tunnel so a
 * train meets the drawn track (and downtown's tunnel) without a step.
 */
import { civicAxis } from './civic-center';
import type { RoutesFile } from '../model/types';
import { Line } from '../vignette/geom';
import type { Alignment } from '../vignette/world';
import type { PlaceholderAreaData } from './placeholder-data';
import { inMappedTunnel } from './vehicle-follow';

/** Estimated rail depth in the North Line tunnel (m below ground), and at its ends. */
export const NORTH_TUNNEL_DEPTH = 16;
export const NORTH_MOUTH_DEPTH = 6;
/** Over this far from each end the track eases between the two (m). */
export const NORTH_EASE = 150;
/** For this far inside each end the track holds that end's height exactly (a car length and a
 * margin: a car straddling the mouth or the join sits level with its other half), then eases (m). */
export const NORTH_HOLD = 28;
/** Over this far before the drawn North Line's mouth, the centreline eases onto its tracks (m). */
export const NORTH_MOUTH_BLEND = 150;
/** CityTrains draws a car 0.55 m above its alignment's elevation; the North Line drawer at its height. */
const CAR_LIFT = 0.55;

/** The drawn North Line's tunnel mouth (midtown-marta-rail.ts): both tracks, from the mouth outward. */
export interface NorthMouth { lines: readonly Line[]; y: (line: Line, s: number) => number }

/** Ground height (scene y) anywhere on the board, from the white placeholder's baked area grids. */
export function placeholderGround(areas: readonly PlaceholderAreaData[]) {
  return (x: number, z: number): number | null => {
    for (const { area, ground } of areas) {
      const b = area.bounds;
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
      const { cols, rows, step } = area.ground;
      const fc = Math.min(cols - 1, Math.max(0, (x - b.minX) / step)), fr = Math.min(rows - 1, Math.max(0, (z - b.minZ) / step));
      const c = Math.min(cols - 2, Math.floor(fc)), r = Math.min(rows - 2, Math.floor(fr));
      const tc = fc - c, tr = fr - r, at = (cc: number, rr: number) => ground[rr * cols + cc] / 10;
      return (at(c, r) * (1 - tc) + at(c + 1, r) * tc) * (1 - tr) + (at(c, r + 1) * (1 - tc) + at(c + 1, r + 1) * tc) * tr;
    }
    return null;
  };
}

/**
 * The North Line tunnel's ghost alignment north of `southZ` (downtown's train edge), or null if no
 * Red Line path runs there. `project` maps [lon, lat] to scene x, z; `ground` gives scene y.
 */
export function northGhostAlignment(rf: Pick<RoutesFile, 'paths'>, project: (lon: number, lat: number) => [number, number],
  ground: (x: number, z: number) => number | null, southZ: number, mouth?: NorthMouth, southY?: number): Alignment | null {
  // The longest Red Line path: its shape spans the whole line through Midtown.
  const path = rf.paths.filter(p => p.routeId === 'marta:route:RED').sort((a, b) => b.cum[b.cum.length - 1] - a.cum[a.cum.length - 1])[0];
  if (!path) return null;
  const pts: [number, number][] = [];
  for (let i = 0; i < path.coords.length / 2; i++) pts.push(project(path.coords[2 * i], path.coords[2 * i + 1]));
  // Run south to north (z decreasing), the stretch north of downtown's edge that touches mapped tunnel.
  if (pts[0][1] < pts[pts.length - 1][1]) pts.reverse();
  const inside = pts.map(([x, z]) => z < southZ && inMappedTunnel(x, z));
  let first = inside.indexOf(true);
  const last = inside.lastIndexOf(true);
  if (first < 0 || last - first < 2) return null;
  // Start exactly at southZ, where downtown's tunnel stops, so the two alignments meet.
  if (first > 0 && pts[first - 1][1] >= southZ) {
    const [ax, az] = pts[first - 1], [bx, bz] = pts[first], u = (az - southZ) / (az - bz || 1);
    pts[first - 1] = [ax + (bx - ax) * u, southZ];
    first--;
  }
  // Past the portal a little way, open: a consist clearing the mouth keeps locating here, so its
  // cars still in the tunnel keep their ghosts (beyond the mouth the North Line draws them).
  let run: [number, number][];
  let portal = 0;
  // With the drawn North Line's mouth, the tunnel ends on its tracks: the GTFS shape eases sideways
  // onto their centreline before the mouth, and past it runs on that centreline.
  const centre = mouth && mouth.lines.length === 2 ? (s: number): [number, number] => {
    const a = mouth.lines[0].at(Math.min(s, mouth.lines[0].length)), b = mouth.lines[1].at(Math.min(s, mouth.lines[1].length));
    return [(a.x + b.x) / 2, (a.z + b.z) / 2];
  } : null;
  if (centre) {
    const [mx, mz] = centre(0);
    // The mouth's foot on the shape: the shape runs to it, shifted sideways onto the mouth.
    let seg = first, ft = 0, best = Infinity;
    for (let i = first; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.min(1, Math.max(0, ((mx - ax) * dx + (mz - az) * dz) / l2));
      const d = Math.hypot(ax + dx * t - mx, az + dz * t - mz);
      if (d < best) { best = d; seg = i; ft = t; }
    }
    const fx = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * ft, fz = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * ft;
    const ox = mx - fx, oz = mz - fz;
    // The shape back from the foot, every 10 m or closer, each point shifted by the eased offset.
    const back: [number, number, number][] = [[fx, fz, 0]];
    let d = 0, px = fx, pz = fz;
    for (let i = seg; i >= first; i--) {
      const [qx, qz] = pts[i], l = Math.hypot(qx - px, qz - pz), n = Math.max(1, Math.ceil(l / 10));
      for (let k = 1; k <= n; k++) back.push([px + (qx - px) * k / n, pz + (qz - pz) * k / n, d + l * k / n]);
      d += l; px = qx; pz = qz;
    }
    run = back.reverse().filter((q, k, a) => k === 0 || Math.hypot(q[0] - a[k - 1][0], q[1] - a[k - 1][1]) > 0.01).map(([x, z, b]) => {
      const t = Math.max(0, 1 - b / NORTH_MOUTH_BLEND), w = t * t * (3 - 2 * t);
      return [x + ox * w, z + oz * w] as [number, number];
    });
    // A vertex just short of the mouth along the way out would fold the line back: drop it.
    const [dx0, dz0] = [centre(10)[0] - mx, centre(10)[1] - mz];
    while (run.length > 1 && (run[run.length - 2][0] - mx) * dx0 + (run[run.length - 2][1] - mz) * dz0 > 0) run.splice(run.length - 2, 1);
    for (let k = 1; k < run.length; k++) portal += Math.hypot(run[k][0] - run[k - 1][0], run[k][1] - run[k - 1][1]);
    for (let d = 10; d <= 250; d += 10) run.push(centre(d));
  } else {
    let end = last, beyond = 0;
    while (end + 1 < pts.length && beyond < 250) { beyond += Math.hypot(pts[end + 1][0] - pts[end][0], pts[end + 1][1] - pts[end][1]); end++; }
    run = pts.slice(first, end + 1);
    for (let i = first; i < last; i++) portal += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  // Both registered shapes hand off to this single Red shape. Ease back
  // from their common centre, including for cars straddling the seam.
  if (southZ < -1464 && southZ >= -1560) {
    for (const p of run) {
      const t = Math.min(1, Math.max(0, (southZ - p[1] - NORTH_HOLD) / NORTH_EASE));
      if (t === 1) break;
      p[0] += (civicAxis(p[1]) - p[0]) * (1 - t * t * (3 - 2 * t));
    }
  }
  const line = new Line(run);
  // Ground every 10 m, smoothed, with the last known value carried over gaps.
  const step = 10, n = Math.ceil(line.length / step) + 1;
  const raw = new Float64Array(n);
  let known = 0;
  for (let i = 0; i < n; i++) {
    const p = line.at(Math.min(i * step, line.length));
    const y = ground(p.x, p.z);
    if (y !== null) known = y;
    raw[i] = y ?? known;
  }
  const ref = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0, w = 0;
    for (let k = -5; k <= 5; k++) { const j = i + k; if (j >= 0 && j < n) { sum += raw[j]; w++; } }
    ref[i] = sum / w;
  }
  const at = (a: Float64Array, s: number) => {
    const f = Math.min(n - 1, Math.max(0, s / step)), i = Math.min(n - 2, Math.floor(f));
    return n < 2 ? a[0] : a[i] + (a[i + 1] - a[i]) * (f - i);
  };
  const depth = (s: number) => {
    const d = Math.max(0, Math.min(s, portal - s));
    const t = Math.min(1, Math.max(0, d / NORTH_EASE)), u = t * t * (3 - 2 * t);
    return NORTH_MOUTH_DEPTH + (NORTH_TUNNEL_DEPTH - NORTH_MOUTH_DEPTH) * u;
  };
  const base = (s: number) => at(ref, s) - depth(s);
  // At the drawn mouth, the drawer's own car height (less CityTrains' lift), eased in over the last
  // stretch of tunnel; past the mouth, the drawer's height along its tracks.
  const drawnY = mouth && centre ? (d: number) => (mouth.y(mouth.lines[0], Math.max(0.05, d)) + mouth.y(mouth.lines[1], Math.max(0.05, d))) / 2 - CAR_LIFT : null;
  // At the south end, where downtown's tunnel stops (`southY`, its track height there), the same ease.
  const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
  // Held at each end's height itself (not a lift added to the ground-following estimate) for
  // NORTH_HOLD, then eased: a car straddling the mouth sits on the drawer's level, however the hill rises.
  const elev = (s: number) => {
    if (drawnY && s >= portal) return drawnY(s - portal);
    let y = base(s);
    if (drawnY) y += (drawnY(0) - y) * ease((s - (portal - NORTH_HOLD - NORTH_EASE)) / NORTH_EASE);
    if (southY !== undefined) y += (southY - y) * (1 - ease((s - NORTH_HOLD) / NORTH_EASE));
    return y;
  };
  return {
    line,
    elev,
    referenceY: s => at(ref, s),
    // Tunnel up to the portal, open past it; never drawn as track or cars, only ghosted (CityTrains
    // checks ghostOnly).
    openToSky: s => s > portal,
    ghostOnly: true,
  } as Alignment & { ghostOnly: true };
}
