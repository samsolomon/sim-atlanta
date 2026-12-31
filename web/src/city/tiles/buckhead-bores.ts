import { sweepRails } from '../rail-sweep';
import type { Builder } from '../../vignette/geom';
import { branches, railSection, type Branch } from './buckhead-track';

export const SOUTH_HOOD_BACK = -7761;
export const NORTH_GRADE_TIE = -8106;
export const CANTERBURY_START = -8640;
export const GOLD_JOIN = -9372;
export const RED_JOIN = -9372;
export const TRACK_GAUGE = 1.435;
export const BALLAST_HALF = 1.6;
export const RAIL_LIFT = .07;
export const trackColours = {
  farBed: '#98958c', formation: '#968c77', concrete: '#aaa498', soffit: '#716e68',
};

export type RailDraw = Pick<Builder, 'quad'>;
export type GroundAt = (x: number, z: number) => number | null;
type Side = 0 | 1;
export type TrackRing = ReturnType<typeof railSection>['left'];
type Point = (offset: number, lift: number) => number[];

export function trackRing(branch: Branch, side: Side, z: number) {
  const section = railSection(branch, z);
  return side === 0 ? section.left : section.right;
}

export function ringPoint(ring: TrackRing, offset: number, lift: number) {
  return [ring.x + offset / Math.abs(ring.dz), ring.bed + lift, ring.z];
}

/** Preserve every change in the signed alignment and add only structure boundaries. */
export function trackRings(branch: Branch, side: Side, from: number, to: number, breaks: readonly number[] = []) {
  const interior = branches[branch][side].map(p => p[1]).concat(breaks).filter(z => from > z && z > to);
  return [from, ...new Set(interior.sort((a, b) => b - a)), to].map(z => trackRing(branch, side, z));
}

export function band(body: RailDraw, a: Point, b: Point, left: number, right: number, lift: number, colour: string) {
  body.quad(a(left, lift), a(right, lift), b(right, lift), b(left, lift), colour);
}

export function wall(body: RailDraw, a: Point, b: Point, offset: number, low: number, high: number, colour: string) {
  body.quad(a(offset, high), b(offset, high), b(offset, low), a(offset, low), colour);
}

export function drawTrack(body: RailDraw, rings: readonly TrackRing[], detail: 'far' | 'low' | 'high',
    far = {sideways:.22, maxRun:70}) {
  // Only the open ribbon can take longer chords. The switch keeps every cut.
  if (detail === 'far') rings = simplifyRings(rings, far.sideways, .12, far.maxRun);
  const sections = rings.map((ring, i) => {
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)];
    return { ring, scale: Math.hypot(1, (a.x - b.x) / (a.z - b.z)) };
  });
  const at = new Map(sections.map(section => [section.ring.z, section]));
  function point([x, y, z]: number[]) {
    const section = at.get(z);
    if (section) return ringPoint(section.ring, (x - section.ring.x) / section.scale, RAIL_LIFT + y);
    // The kit emits sleepers between rings. Interpolate the same two
    // sections that carry the ballast under each sleeper.
    const i = sections.findIndex(p => p.ring.z < z);
    const [a, b] = [sections[i - 1], sections[i]];
    const t = (z - a.ring.z) / (b.ring.z - a.ring.z);
    const mix = (u: number, v: number) => u + (v - u) * t;
    const centre = mix(a.ring.x, b.ring.x);
    const offset = (x - centre) / mix(a.scale, b.scale);
    const width = mix(1 / Math.abs(a.ring.dz), 1 / Math.abs(b.ring.dz));
    return [centre + offset * width, mix(a.ring.bed, b.ring.bed) + RAIL_LIFT + y, z];
  }
  // Both branches use the same gauge, ballast, sleeper spacing and colours.
  // At the signed rings, substitute the fixture's tangent for the sweep tangent.
  const axis = rings.map(p => [p.x, p.z] as const).reverse();
  sweepRails({ quad(a, b, c, d, colour) {
    if (detail === 'far' && a[1] !== -RAIL_LIFT) return;
    body.quad(point(a), point(b), point(c), point(d), detail === 'far' ? trackColours.farBed : colour);
  }}, [axis], TRACK_GAUGE, detail !== 'high');
}

// Keep exact endpoints. The near detail also checks both edges because a
// preserved centreline alone does not bound the error through a bend.
export function simplifyRings(rings: readonly TrackRing[], sideways: number, vertical: number, maxRun: number, protectedZ: readonly number[] = []) {
  const result = [rings[0]];
  for (let i = 0; i < rings.length - 1;) {
    const a = rings[i];
    let end = i + 1;
    while (end + 1 < rings.length) {
      const b = rings[end + 1];
      if (a.z - b.z > maxRun || protectedZ.includes(rings[end].z)) break;
      if (rings.slice(i + 1, end + 1).some(p => {
        const t = (p.z - a.z) / (b.z - a.z);
        const centreError = p.x - a.x - (b.x - a.x) * t;
        const scaleA = 1 / Math.abs(a.dz), scaleB = 1 / Math.abs(b.dz);
        const edgeError = 3 * Math.abs(1 / Math.abs(p.dz) - scaleA - (scaleB - scaleA) * t);
        return Math.abs(centreError) + edgeError > sideways ||
          Math.abs(p.bed - a.bed - (b.bed - a.bed) * t) > vertical;
      })) break;
      end++;
    }
    result.push(rings[end]);
    i = end;
  }
  return result;
}

// Individual mapped OSM tunnel and bridge endpoints (west, east).
export const NORTH_PORTALS = [-8106.221, -8106.633] as const;
// Match the solid/outline transition to these virtual occluders inside the lips.
export const NORTH_PORTAL_BACKS = [NORTH_PORTALS[0] + 1, NORTH_PORTALS[1] + 1] as const;
export const NORTH_PORTAL_BACKDROP = '#101116';
const BRIDGE_STARTS = [-8253.121, -8247.25] as const;
const BRIDGE_ENDS = [-8286.469, -8282.076] as const;
const BRIDGE_HALF = 2.25;
const BRIDGE_DEPTH = 1.45;
const PORTAL_DEPTH = 7;
const PORTAL_WINGS = 15;
const CLEAR_HALF = 2.36;
const OUTER_HALF = 2.48;
const CLEAR_HEIGHT = 5.12;
const CROWN = 5.84;

/** The south mouths and hoods are the existing staggered Lindbergh structures.
 * This continuation owns the bed behind those hoods and the two north openings. */
export function drawBuckheadBores(body: RailDraw, detail: 'far' | 'low' | 'high', groundAt?: GroundAt) {
  for (const side of [0, 1] as const) {
    const mouth = NORTH_PORTALS[side], portalBack = mouth + PORTAL_DEPTH;
    const bridgeStart = BRIDGE_STARTS[side], bridgeEnd = BRIDGE_ENDS[side];
    if (detail !== 'far') {
      drawTrack(body, trackRings('GOLD', side, SOUTH_HOOD_BACK, mouth, [portalBack, -8040]), 'low');
      drawNorthPortal(body, side);
    }
    const openRings = trackRings('GOLD', side, mouth, CANTERBURY_START, [bridgeStart, bridgeEnd]);
    drawTrack(body, openRings, detail);
    if (detail === 'far') continue;
    for (let i = 1; i < openRings.length; i++) {
      const [p, q] = [openRings[i - 1], openRings[i]];
      const a: Point = (u, y) => ringPoint(p, u, y), b: Point = (u, y) => ringPoint(q, u, y);
      const bridge = p.z <= bridgeStart && q.z >= bridgeEnd;
      if (bridge) {
        for (const sign of [-1, 1]) {
          const inner = sign * BALLAST_HALF, outer = sign * BRIDGE_HALF;
          band(body, a, b, Math.min(inner, outer), Math.max(inner, outer), 0, trackColours.concrete);
          wall(body, a, b, outer, -BRIDGE_DEPTH, 0, trackColours.concrete);
        }
        band(body, b, a, -BRIDGE_HALF, BRIDGE_HALF, -BRIDGE_DEPTH, trackColours.soffit);
        if (groundAt && p.z === bridgeStart) drawAbutment(body, a, groundAt);
        if (groundAt && q.z === bridgeEnd) drawAbutment(body, b, groundAt);
      } else if (groundAt) {
        for (const offset of [-BALLAST_HALF, BALLAST_HALF]) {
          const foot = (v: number[]) => [v[0], Math.min(v[1] - .12, groundAt(v[0], v[2]) ?? v[1] - .12) - .08, v[2]];
          const p = a(offset, 0), q = b(offset, 0);
          body.quad(p, q, foot(q), foot(p), trackColours.formation);
        }
      }
    }
  }
}

function drawAbutment(body: RailDraw, section: Point, groundAt: GroundAt) {
  const a = section(-BRIDGE_HALF, 0), b = section(BRIDGE_HALF, 0);
  const foot = ([x, y, z]: number[]) => [x, Math.min(y - BRIDGE_DEPTH, groundAt(x, z) ?? y - BRIDGE_DEPTH) - .12, z];
  body.quad(a, b, foot(b), foot(a), trackColours.concrete);
}

function drawNorthPortal(body: RailDraw, side: Side) {
  const section = (z: number): Point => {
    const ring = trackRing('GOLD', side, z);
    const pair = railSection('GOLD', z);
    const centre = (pair.left.x + pair.right.x) / 2;
    return (u, y) => {
      if ((side === 0 ? u : -u) < CLEAR_HALF) return ringPoint(ring, u, y);
      // A shared centre pier fits the two envelopes where independent jambs overlap.
      const inset = Math.abs(u) === CLEAR_HALF ? .065 : 0;
      return [centre + (side === 0 ? -inset : inset), ring.bed + y, z];
    };
  };
  const mouth = NORTH_PORTALS[side];
  const front = section(mouth), back = section(mouth + PORTAL_DEPTH);
  const wing = section(mouth - PORTAL_WINGS);
  const concrete = '#aaa498', shadow = '#343234';
  const inset = section(NORTH_PORTAL_BACKS[side]);
  // The baked hill rises into the recess. Hide it behind the visual transition
  // plane, as at Lindbergh, while the graded track keeps running underneath.
  body.quad(inset(-CLEAR_HALF, -.3), inset(CLEAR_HALF, -.3),
    inset(CLEAR_HALF, CLEAR_HEIGHT), inset(-CLEAR_HALF, CLEAR_HEIGHT), NORTH_PORTAL_BACKDROP);
  band(body, front, back, -OUTER_HALF, OUTER_HALF, CROWN, concrete);
  band(body, back, front, -CLEAR_HALF, CLEAR_HALF, CLEAR_HEIGHT, shadow);
  body.quad(front(-OUTER_HALF, CLEAR_HEIGHT), front(OUTER_HALF, CLEAR_HEIGHT),
    front(OUTER_HALF, CROWN), front(-OUTER_HALF, CROWN), concrete);
  for (const sign of [-1, 1]) {
    const inner = sign * CLEAR_HALF, outer = sign * OUTER_HALF;
    wall(body, back, front, inner, -.3, CLEAR_HEIGHT, shadow);
    const isOuter = side === 0 ? sign < 0 : sign > 0;
    if (isOuter) wall(body, front, back, outer, -.3, CROWN, concrete);
    body.quad(front(inner, -.3), front(outer, -.3), front(outer, CLEAR_HEIGHT), front(inner, CLEAR_HEIGHT), concrete);
    if (!isOuter) continue;
    body.quad(front(inner, -.3), front(inner, CLEAR_HEIGHT), wing(outer, .36), wing(outer, -.3), concrete);
    body.quad(front(inner, CLEAR_HEIGHT), front(outer, CLEAR_HEIGHT), wing(outer + sign * .16, .36), wing(outer, .36), '#c3baaa');
    body.quad(front(outer, CLEAR_HEIGHT), front(outer, -.3), wing(outer + sign * .16, -.3), wing(outer + sign * .16, .36), concrete);
  }
}
