/**
 * Ghost platforms (Sam, 2026-11-28): the below-grade stations on the board, drawn in #737's ghost
 * look wherever a ghost train is near them. Layout and depth come from docs/underground-stations.json
 * (city/fixtures/underground-stations.json is its compact form; a test keeps them in step). Depth is
 * estimated: a ghost train's track descends gradually from each tunnel mouth to the station's
 * platform level and stays under ground between stations. At island stations the two tracks part to
 * the mapped spacing. Both happen only in tunnel, held for a car length inside every mouth, so the
 * drawn track and the cars at a portal never move. Ambient: no tier label (Key and About say so).
 */
import { CAR_LENGTH } from '../vignette/cq400';
import type { RoutesFile } from '../model/types';
import type { Berth } from './trains';
import type { Alignment } from '../vignette/world';
import { MARTA_TRACK_OFFSET } from '../vignette/world';

export type PlatformLayout = 'island' | 'side' | 'combined';
/** One below-grade platform level, as the fixture holds it. */
export interface StationLevel {
  slug: string;
  name: string;
  level: string;
  lines: string[];
  layout: PlatformLayout;
  /** [lon, lat] of the platform's centre, and its axis bearing (degrees clockwise from north). */
  centre: [number, number];
  bearing: number;
  lengthM: number;
  /** Mapped width of the whole platform level (rough under ground), or null. */
  widthM: number | null;
  /** Rail depth below the ground (m), estimated, or null to keep City's schematic profile there. */
  depthM: number | null;
  /** Mapped spacing of the two track centres at the platform (m), or null. */
  trackSpacingM: number | null;
  /** GTFS stop ids served at this level. */
  stops: string[];
}

type Research = {
  stations: {
    slug: string; name: string; scope: string;
    levels: {
      name: string; lines: string[];
      layout: { value: string };
      platform_length_m: { recommended: { value: number } };
      platform_width_m?: { value: number[] | null } | null;
      gtfs_stops?: { id: string }[];
      depth_m?: { value: number | number[] | null } | null;
      geometry: { centre_lonlat: [number, number]; bearing_deg: number; osm_track_spacing_m?: number | null };
    }[];
  }[];
};

/** The fixture's records from the research file: on-board stations only. */
export function deriveStations(research: Research): StationLevel[] {
  const out: StationLevel[] = [];
  for (const s of research.stations) {
    if (s.scope !== 'on_board') continue;
    for (const l of s.levels) {
      const kind = l.layout.value.trim().split(/[\s:]/)[0];
      const layout: PlatformLayout = kind === 'combined' ? 'combined' : kind === 'side' ? 'side' : 'island';
      const depth = l.depth_m?.value;
      out.push({
        slug: s.slug, name: s.name, level: l.name, lines: l.lines, layout,
        centre: l.geometry.centre_lonlat, bearing: l.geometry.bearing_deg,
        lengthM: l.platform_length_m.recommended.value,
        widthM: l.platform_width_m?.value?.[0] ?? null,
        depthM: depth == null ? null : Array.isArray(depth) ? depth.reduce((a, b) => a + b, 0) / depth.length : depth,
        trackSpacingM: l.geometry.osm_track_spacing_m ?? null,
        stops: (l.gtfs_stops ?? []).map(g => g.id),
      });
    }
    // A lower level with no sourced depth sits one level (6 m, estimated) under the level above it:
    // Five Points' north-south level, so it doesn't fall away toward Peachtree Center's 36.6 m.
    const mine = out.filter(o => o.slug === s.slug);
    for (let i = 1; i < mine.length; i++) if (mine[i].depthM == null && mine[i - 1].depthM != null) mine[i].depthM = mine[i - 1].depthM! + LEVEL_STEP_M;
  }
  return out;
}

/** Estimated vertical step between two platform levels of one station (m). */
export const LEVEL_STEP_M = 6;

/** Track centres apart at an island (a 3.2 m car each side plus clearance, around the island). */
export const ISLAND_MIN_SPACING = 7.4;
/** Side platforms' narrowest drawn width. */
export const SIDE_MIN_WIDTH = 2.5;
/** Over this far beyond a platform's end the tracks part or close (smoothstep). */
export const SPREAD_RAMP = 80;
/** Ramp from a held mouth to the full depth or spread. */
export const MOUTH_RAMP = 40;

/** A station level placed on one alignment, in its path metres. */
export interface PlacedStation {
  station: StationLevel;
  /** Platform centre and half length along the alignment. */
  s: number;
  half: number;
  /** Track centres apart along the platform. */
  spacing: number;
  /** Island width (0 for side platforms) and each side platform's width (0 for an island). */
  island: number;
  side: number;
  /** Rail height at the platform (scene y), or null to keep the profile. */
  railY: number | null;
}

/** What a ghost needs from an alignment: its estimated rail height and each track's offset. */
export interface GhostProfile {
  stations: PlacedStation[];
  /** Rail height for a ghost at s (scene y in the alignment's space). */
  elev(s: number): number;
  /** Half the distance between the two track centres at s. */
  half(s: number): number;
}

const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** The alignment's hidden spans (sampled every `step` m), as [start, end] pairs. */
export function hiddenSpans(al: Alignment, hidden: (s: number) => boolean, step = 4) {
  const spans: [number, number][] = [];
  let start: number | null = null;
  for (let s = 0; s <= al.line.length + step; s += step) {
    const h = s <= al.line.length && hidden(s);
    if (h && start === null) start = s;
    if (!h && start !== null) { spans.push([start, Math.min(s - step, al.line.length)]); start = null; }
  }
  return spans;
}

/** The nearest point on the alignment to (x, z): its path distance, distance and heading. */
function nearest(al: Alignment, x: number, z: number) {
  const pts = al.line.pts;
  let best = { s: 0, d: Infinity, dx: 0, dz: 0 };
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const ex = bx - ax, ez = bz - az, len2 = ex * ex + ez * ez;
    if (!len2) continue;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / len2));
    const d = Math.hypot(x - ax - t * ex, z - az - t * ez);
    if (d < best.d) { const len = Math.sqrt(len2); best = { s: al.line.cum[i] + t * len, d, dx: ex / len, dz: ez / len }; }
  }
  return best;
}

/**
 * The ghost profile of one alignment: the stations on it (within 20 m of their centre, along their
 * axis), and estimated rail height and track spacing. `project` maps [lon, lat] to scene x, z;
 * `hidden` says where a ghost may show (trains.ts ghostHidden).
 */
export function ghostProfile(al: Alignment, stations: readonly StationLevel[], project: (lon: number, lat: number) => [number, number],
  hidden: (s: number) => boolean): GhostProfile {
  const placed: PlacedStation[] = [];
  for (const st of stations) {
    const [x, z] = project(st.centre[0], st.centre[1]);
    const n = nearest(al, x, z);
    if (n.d > 20) continue;
    // The axis must run with the alignment (both ways count): bearing is clockwise from north, −z.
    const b = st.bearing * Math.PI / 180, ax = Math.sin(b), az = -Math.cos(b);
    if (Math.abs(ax * n.dx + az * n.dz) < Math.cos(25 * Math.PI / 180)) continue;
    const islandish = st.layout !== 'side';
    const spacing = islandish ? Math.max(ISLAND_MIN_SPACING, st.trackSpacingM ?? 0) : 2 * MARTA_TRACK_OFFSET;
    const island = islandish ? spacing - 3.4 : 0;
    const side = st.layout === 'island' ? 0
      : Math.max(SIDE_MIN_WIDTH, st.widthM != null ? (st.widthM - (islandish ? spacing + 3.4 : 2 * MARTA_TRACK_OFFSET + 3.4)) / 2 : SIDE_MIN_WIDTH);
    const ref = al.referenceY?.(n.s) ?? 0;
    placed.push({ station: st, s: n.s, half: st.lengthM / 2, spacing, island, side, railY: st.depthM == null ? null : ref - st.depthM });
  }
  placed.sort((p, q) => p.s - q.s);
  const spans = hiddenSpans(al, hidden);
  // Per hidden span, height knots: held at a car length inside each mouth, then each station's level.
  const knots = spans.map(([a, e]) => {
    const k: [number, number][] = [];
    const inA = a + CAR_LENGTH, inE = e - CAR_LENGTH;
    if (inA >= inE) return { a, e, k };
    // Level along each platform of known depth, clamped clear of the held zone at a mouth (Five
    // Points' upper platform reaches almost to the Gulch mouth). A span with none keeps its profile.
    const mid: [number, number][] = [];
    for (const p of placed) {
      if (p.railY === null) continue;
      const p0 = Math.max(p.s - p.half, inA + 10), p1 = Math.min(p.s + p.half, inE - 10);
      if (p1 > p0) mid.push([p0, p.railY], [p1, p.railY]);
    }
    if (mid.length) k.push([inA, al.elev(inA)], ...mid, [inE, al.elev(inE)]);
    return { a, e, k };
  });
  const into = (s: number) => {
    for (const { a, e } of knots) if (s >= a && s <= e) return Math.min(s - a, e - s);
    return -1;
  };
  return {
    stations: placed,
    elev(s) {
      for (const { a, e, k } of knots) {
        if (s < a || s > e || k.length < 2 || s <= k[0][0] || s >= k[k.length - 1][0]) continue;
        for (let i = 0; i + 1 < k.length; i++) {
          const [s0, y0] = k[i], [s1, y1] = k[i + 1];
          if (s >= s0 && s <= s1) {
            // Never above the schematic profile in tunnel: the estimate only takes a track deeper.
            const y = s1 > s0 ? y0 + (y1 - y0) * (s - s0) / (s1 - s0) : y0;
            return Math.min(al.elev(s), y);
          }
        }
      }
      return al.elev(s);
    },
    half(s) {
      const d = into(s);
      if (d < 0) return MARTA_TRACK_OFFSET;
      const held = smooth((d - CAR_LENGTH) / MOUTH_RAMP);
      let spread = 0;
      for (const p of placed) {
        const beyond = Math.abs(s - p.s) - p.half;
        spread = Math.max(spread, (p.spacing / 2 - MARTA_TRACK_OFFSET) * (1 - smooth(beyond / SPREAD_RAMP)));
      }
      return MARTA_TRACK_OFFSET + spread * held;
    },
  };
}

/** Nearest s on a path to a scene point (as east-rail.ts, which loads with the east area). */
function sOnPath(path: RoutesFile['paths'][number], project: (lon: number, lat: number) => [number, number], [x, z]: [number, number]) {
  let best = { d: Infinity, s: 0 };
  for (let i = 0; i + 1 < path.cum.length; i++) {
    const [ax, az] = project(path.coords[2 * i], path.coords[2 * i + 1]);
    const [bx, bz] = project(path.coords[2 * i + 2], path.coords[2 * i + 3]);
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    if (!l2) continue;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2));
    const d = Math.hypot(ax + t * dx - x, az + t * dz - z);
    if (d < best.d) best = { d, s: path.cum[i] + t * (path.cum[i + 1] - path.cum[i]) };
  }
  return best;
}

/**
 * Berths at ghost platforms (trains.ts berthShift): where the timetable stops each path's trains at a
 * station whose mapped platform lies apart from the GTFS stop (Peachtree Center's stop is about 150 m
 * south of its platform's centre), a scheduled consist is drawn inside the platform. Timetable
 * positions only; live ones are drawn as reported.
 */
export function stationBerths(rf: Pick<RoutesFile, 'paths'>, project: (lon: number, lat: number) => [number, number],
  stations: readonly StationLevel[], stopDistances: (pathId: string, stopId: string) => number[]) {
  const out = new Map<string, Berth[]>();
  for (const path of rf.paths) {
    for (const st of stations) {
      if (!st.stops.length) continue;
      const [cx, cz] = project(st.centre[0], st.centre[1]);
      const b = st.bearing * Math.PI / 180, ax = Math.sin(b) * st.lengthM / 2, az = -Math.cos(b) * st.lengthM / 2;
      const e0 = sOnPath(path, project, [cx - ax, cz - az]), e1 = sOnPath(path, project, [cx + ax, cz + az]);
      if (e0.d > 20 || e1.d > 20) continue;
      const p0 = Math.min(e0.s, e1.s), p1 = Math.max(e0.s, e1.s);
      if (p1 - p0 < 100) continue;
      const at = st.stops.flatMap(id => stopDistances(path.id, id)).filter(s => s > p0 - 250 && s < p1 + 250);
      if (!at.length) continue;
      out.set(path.id, [...(out.get(path.id) ?? []), ...at.map(stopS => ({ stopS, p0, p1 }))]);
    }
  }
  return out;
}
