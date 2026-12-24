import type { TrackJoin } from '../../src/terrain/track-join';
import { TRACK_RAIL_LIFT } from '../../src/terrain/track-bed';
import {
  MAX_GRADE, SOFFIT_CLEARANCE, NORTH_LINE, northLineDepths, northLinePiers, northLineProfile,
  type NorthLineProfile,
} from '../../src/city/midtown-marta-guideway';
import { distToLine, nearestOnLine } from '../../src/city/line-distance';
import { Line, type Builder } from '../../src/vignette/geom';

export interface RoadEnvelope {
  axis: Line;
  halfWidth: number;
  /** Highest pavement within this envelope, in the same datum as ground. */
  top: number;
}

export interface Median {
  tracks: [Line, Line];
  bridge: Line;
  roads: RoadEnvelope[];
  ground: (x: number, z: number) => number;
}

const slabToTread = 0.15;
const bearingLimit = 72; // study limit, before the existing span/28 depth cap

/** Synthetic median study with one continuous bridge and two fixed ground ends. */
export function medianProfile({ tracks, bridge, roads, ground }: Median) {
  for (const road of roads) {
    if (!Number.isFinite(road.halfWidth) || road.halfWidth <= 0 || !Number.isFinite(road.top))
      throw Error('Invalid road envelope');
  }
  for (const line of [...tracks, bridge, ...roads.map(r => r.axis)]) {
    if (!Number.isFinite(line.length) || line.length <= 0 || line.cum.some((s, i) => i > 0 && s <= line.cum[i - 1]))
      throw Error('Invalid or degenerate alignment');
  }
  if (tracks[0].length < 8) throw Error('Too short for bank samples');
  const profile = northLineProfile(tracks, [{ kind: 'bridge', cls: 'rail', name: NORTH_LINE, pts: bridge.pts }], ground);
  const { centre, height, target } = profile;
  // Bound each two-metre deck segment at both ends. Expand by one full
  // station step so a narrow skew ramp cannot disappear between samples.
  for (const c of centre) {
    for (const road of roads) {
      if (distToLine(road.axis, c.x, c.z) > road.halfWidth + c.half + 0.5 + 2) continue;
      if (!c.bridge) throw Error('Road intersects bank');
      c.clear = Math.max(c.clear ?? -Infinity, road.top);
    }
  }
  // Exclude the swept footprint of the widest bearing cap, including its corners.
  const piers = northLinePiers(profile, [], (x, z) =>
    roads.some(r => distToLine(r.axis, x, z) < r.halfWidth + Math.hypot(1.2, 2.2)));
  const first = centre.findIndex(c => c.bridge);
  const last = centre.map(c => c.bridge).lastIndexOf(true);
  if (first <= 0 || last >= centre.length - 1 || centre.slice(first, last + 1).some(c => !c.bridge))
    throw Error('Expected one bridge between banks');
  const supports = [first - 1, ...piers, last + 1];
  for (let i = 1; i < supports.length; i++) {
    if (centre[supports[i]].s - centre[supports[i - 1]].s > bearingLimit) throw Error('No clear pier site');
  }
  profile.depth = northLineDepths(profile, piers);
  // The inherited portal hood suppresses ground for its first six metres.
  // This study starts in the open, with no tunnel at either bank.
  centre.forEach((c, i) => {
    if (!Number.isFinite(target[i])) {
      target[i] = ground(c.x, c.z) + 0.13;
      height[i] = Math.max(height[i], target[i]);
    }
  });
  const ends = [height[0], height[height.length - 1]];
  centre.forEach((c, i) => {
    if (c.clear === null) return;
    target[i] = Math.max(target[i], c.clear + SOFFIT_CLEARANCE + slabToTread + profile.depth[i]);
    height[i] = Math.max(height[i], target[i]);
  });
  // Propagate each clearance constraint towards both banks. Leave the
  // North Line profile's ten percent grade margin for the shorter inner rail.
  function raise(i: number, j: number) {
    height[i] = Math.max(height[i], height[j] - 0.9 * MAX_GRADE * Math.abs(centre[i].s - centre[j].s));
  }
  for (let i = 1; i < height.length; i++) raise(i, i - 1);
  for (let i = height.length - 2; i >= 0; i--) raise(i, i + 1);
  if (height[0] > ends[0] + 1e-8 || height[height.length - 1] > ends[1] + 1e-8)
    throw Error('Infeasible grade at fixed end');
  // northLineProfile caches the initial heights per track. Read the solved
  // envelope directly so deck vertices and vehicle samples stay together.
  const station = (line: Line, u: number) => {
    const p = line.at(u);
    return line === tracks[0] ? u : nearestOnLine(tracks[0], p.x, p.z).s;
  };
  const at: NorthLineProfile['at'] = (line, u) => {
    const s = station(line, u);
    const f = Math.min(height.length - 1, Math.max(0, s / 2));
    const i = Math.min(height.length - 2, Math.floor(f));
    return height[i] + (height[i + 1] - height[i]) * (f - i);
  };
  // The original bridgeAt expects one mapped span per running track.
  // Our span is the shared median axis, 2.4 m away from either track.
  // Use the same abutment stations as the deck instead of testing whether
  // a rail is within 0.6 m of the axis and filling the opening with ballast.
  // The guideway emits one-metre samples and skips a ballast quad when
  // either end is on the bridge. On curves the second track meets each
  // abutment between samples. Round towards the deck to keep that quad.
  const start = centre[first - 1], end = centre[last + 1];
  const farStart = Math.ceil(nearestOnLine(tracks[1], start.x, start.z).s - 1e-8);
  const farEnd = Math.floor(nearestOnLine(tracks[1], end.x, end.z).s + 1e-8);
  const bridgeAt: NorthLineProfile['bridgeAt'] = (line, u) => line === tracks[0]
    ? u > start.s && u < end.s
    : u > farStart && u < farEnd;
  return { profile: { ...profile, at, bridgeAt }, piers };
}

/** Deck-edge parapets. Low keeps only the two-sided outer silhouette.
 * Emit into the caller's concrete batch, without a separate material. */
export function medianBarriers(body: Builder,
  profile: NorthLineProfile, tier: 'high' | 'low') {
  const colour = '#b3afa1';
  const { centre, height } = profile;
  for (const side of [-1, 1]) {
    const section = (i: number) => {
      const c = centre[i];
      const point = (inset: number, rise: number) => {
        const o = side * (c.half + 0.5 - inset);
        return [c.x + c.nx * o, height[i] - slabToTread + rise, c.z + c.nz * o];
      };
      return [point(0, 0), point(0, 1.05), point(0.18, 1.05), point(0.32, 0)];
    };
    for (let i = 1; i < centre.length; i++) {
      if (!centre[i - 1].bridge && !centre[i].bridge) continue;
      const a = section(i - 1), b = section(i);
      body.quad(a[0], b[0], b[1], a[1], colour);
      if (tier === 'low') continue;
      body.quad(a[1], b[1], b[2], a[2], colour);
      body.quad(a[2], b[2], b[3], a[3], colour);
      if (!centre[i - 1].bridge) body.quad(a[0], a[1], a[2], a[3], colour);
      if (!centre[i].bridge) body.quad(b[0], b[1], b[2], b[3], colour);
    }
  }
}

/** A square end for the adjacent row kit. North Line draws the rail at
 * tread + 7 cm, while the row kit draws it at bed + 9 cm. Match steel. */
export function medianRowJoin(profile: NorthLineProfile, line: Line, end: 'start' | 'end'): TrackJoin {
  const s = end === 'start' ? 0 : line.length;
  const p = line.at(s);
  const axis = Math.abs(p.dx) >= Math.abs(p.dz) ? 0 : 1;
  const sign = Math.sign(axis === 0 ? p.dx : p.dz);
  return {
    at: [p.x, p.z], axis,
    across: sign * (axis === 0 ? p.dx : -p.dz),
    skew: sign * (axis === 0 ? -p.dz : p.dx),
    bed: profile.at(line, s) + 0.07 - TRACK_RAIL_LIFT,
  };
}
