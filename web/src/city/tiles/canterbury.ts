import { sweepRails } from '../rail-sweep';
import {
  BALLAST_HALF, CANTERBURY_START, drawTrack, GOLD_JOIN, RED_JOIN, ringPoint, trackColours, simplifyRings, trackRing, trackRings,
  TRACK_GAUGE, RAIL_LIFT, type GroundAt, type RailDraw, type TrackRing,
} from './buckhead-bores';
import type { Branch } from './buckhead-track';

const SWITCH_END = -8750;
const DECK_START = [-8770.11, -8845.56] as const;
const GIRDER = 1.45;
const DECK_HALF = 3;
const PARAPET_THICKNESS = .25;
const JOIN_INSIDE_HALF = 2.85;
const concrete = '#aaa498';

export function drawCanterbury(body: RailDraw, detail: 'far' | 'low' | 'high', groundAt?: GroundAt) {
  for (const side of [0, 1] as const) {
    drawSwitch(body, side, detail, groundAt);
    for (const branch of ['RED', 'GOLD'] as const) {
      const end = branch === 'RED' ? RED_JOIN : GOLD_JOIN;
      const deckStart = branch === 'RED' ? DECK_START[side] : undefined;
      const breaks = deckStart === undefined ? [] : [deckStart, -9290, -9340];
      const sections = trackRings(branch, side, SWITCH_END, end, breaks);
      const rings = detail === 'far' ? sections : simplifyRings(sections, .045, .035, 36, breaks);
      drawTrack(body, rings, detail);
      if (detail !== 'far') drawFormation(body, rings, branch, side, groundAt);
    }
    if (groundAt && detail !== 'far') drawPiers(body, side, groundAt);
  }
  if (detail !== 'far') drawCrossFrames(body, groundAt);
}

function drawSwitch(body: RailDraw, side: 0 | 1, detail: 'far' | 'low' | 'high', groundAt?: GroundAt) {
  const gold = trackRings('GOLD', side, CANTERBURY_START, SWITCH_END);
  const red = trackRings('RED', side, CANTERBURY_START, SWITCH_END);
  const common = new Map(gold.map(p => [p.z, [p.x, p.z] as const]));
  const lines = [gold, red].map(rings => rings.map(p => {
    const q = common.get(p.z);
    return q?.[0] === p.x ? q : [p.x, p.z] as const;
  }).reverse());
  const endScales = [gold, red].map(rings => {
    const [p, q] = rings.slice(-2);
    return Math.hypot(1, (p.x - q.x) / (p.z - q.z));
  });
  const [p, q] = gold;
  const startScale = Math.hypot(1, (p.x - q.x) / (p.z - q.z));
  sweepRails({ quad(a, b, c, d, colour) {
    if (detail === 'far' && a[1] !== -.07) return;
    const point = ([x, y, z]: number[]) => {
      // Check rails stretch across multiple kit cuts and can land outside the fork section.
      const g = trackRing('GOLD', side, z), r = trackRing('RED', side, z);
      const onGold = Math.abs(x - g.x) <= Math.abs(x - r.x);
      const ring = onGold ? g : r;
      const scale = z === CANTERBURY_START ? startScale : z === SWITCH_END ? endScales[onGold ? 0 : 1] : undefined;
      return scale === undefined ? [x, ring.head + y, z] : ringPoint(ring, (x - ring.x) / scale, RAIL_LIFT + y);
    };
    const [left, nextLeft, nextRight, right] = [a, b, c, d].map(point);
    body.quad(left, nextLeft, nextRight, right, detail === 'far' ? trackColours.farBed : colour);
    // Follow only the exposed edges of the swept ballast union through each fork.
    if (groundAt && detail !== 'far' && a[1] === -RAIL_LIFT) {
      formationReturn(body, left, nextLeft, groundAt, true);
      formationReturn(body, nextRight, right, groundAt, true);
    }
  }}, lines, TRACK_GAUGE, detail !== 'high');
}

export function formationReturn(body: RailDraw, a: number[], b: number[], groundAt: GroundAt, fit = false) {
  const foot = ([x, y, z]: number[]) => [x, Math.min(y - .12, groundAt(x, z) ?? y - .12) - .08, z];
  const mix = (u: number[], v: number[], t: number) => u.map((p, k) => p + t * (v[k] - p));
  const draw = (start: number[], end: number[], bottom: number[], nextBottom: number[]) => {
    // An edge can cross several terrain triangles between its ballast vertices.
    // Subdivide only the return where its straight foot would expose a gap.
    const samples = fit ? Math.ceil(Math.hypot(end[0] - start[0], end[2] - start[2]) / .25) : 0;
    for (let i = 1; i < samples; i++) {
      const t = i / samples;
      const [x, y, z] = mix(bottom, nextBottom, t);
      if (y <= (groundAt(x, z) ?? Infinity) - .025) continue;
      const mid = mix(start, end, .5), midFoot = foot(mid);
      draw(start, mid, bottom, midFoot);
      draw(mid, end, midFoot, nextBottom);
      return;
    }
    body.quad(start, end, nextBottom, bottom, trackColours.formation);
  };
  draw(a, b, foot(a), foot(b));
}

function drawFormation(body: RailDraw, rings: TrackRing[], branch: Branch, side: 0 | 1, groundAt?: GroundAt) {
  const partition = DECK_START[side];
  for (let i = 1; i < rings.length; i++) {
    const [p, q] = [rings[i - 1], rings[i]];
    const a = (u: number, y: number) => ringPoint(p, u, y);
    const b = (u: number, y: number) => ringPoint(q, u, y);
    if (branch === 'RED' && p.z <= partition) {
      drawRedSpan(body, p, q, side);
    } else if (groundAt) {
      // Follow the bake on the abutment approaches and on the low Gold bank.
      for (const sign of [-1, 1]) {
        const offset = sign * BALLAST_HALF;
        formationReturn(body, a(offset, 0), b(offset, 0), groundAt);
      }
    }
  }
  if (branch === 'RED' && groundAt) {
    const ring = rings.find(p => p.z === partition)!;
    const a = ringPoint(ring, -DECK_HALF, 0), b = ringPoint(ring, DECK_HALF, 0);
    const foot = ([x, y, z]: number[]) => [x, Math.min(y - GIRDER, groundAt(x, z) ?? y - GIRDER) - .08, z];
    body.quad(a, b, foot(b), foot(a), concrete);
  }
}

function drawPiers(body: RailDraw, side: 0 | 1, groundAt: GroundAt) {
  // Inferred pier spacing. Omit the Gold crossing and the motorway zone
  // here. Their support locations require a road-clearance check on the bake.
  const stations = side === 0 ? [-8800, -8825, -8850, -8875, -8900, -8925, -8950, -8975]
    : [-8880, -8910, -8940, -8970, -9000, -9030, -9060, -9090];
  drawRedPiers(body, side, groundAt, stations);
}

export function drawRedPiers(body: RailDraw, side: 0 | 1, groundAt: GroundAt, stations: number[]) {
  for (const z of stations) {
    const ring = trackRing('RED', side, z), top = ring.bed - GIRDER;
    const corners = [[-1, -.75], [1, -.75], [1, .75], [-1, .75]].map(([u, v]) => [
      ring.x - ring.dz * u + ring.dx * v, z + ring.dx * u + ring.dz * v,
    ]);
    const ground = corners.map(([x, z]) => groundAt(x, z) ?? Infinity);
    if (Math.max(...ground) > top - .25) continue;
    const floor = Math.min(...ground) - .2;
    for (let i = 0; i < corners.length; i++) {
      const [x, z] = corners[i], [u, v] = corners[(i + 1) % corners.length];
      body.quad([x, top, z], [u, top, v], [u, floor, v], [x, floor, z], concrete);
    }
  }
}

/** The surveyed cross-beam pair ties the Red decks over Gold. The beam
 * depth and support offsets are inferred, as in the Canterbury study. */
function drawCrossFrames(body: RailDraw, groundAt?: GroundAt) {
  for (const [z, drop, outsideWest] of [[-9115.2, .87, true], [-9150.76, .35, false]] as const) {
    const west = trackRing('RED', 0, z), east = trackRing('RED', 1, z);
    const goldWest = trackRing('GOLD', 0, z), goldEast = trackRing('GOLD', 1, z);
    const leftLeg = Math.min(west.x, goldWest.x) - 3.3;
    const centreLeg = goldEast.x + 3.55;
    const y = west.bed - drop;
    box(body, outsideWest ? leftLeg - .75 : west.x - 1.4, east.x + 1.4, z, 1.9, y - 1, y);
    if (!groundAt) continue;
    const legs = outsideWest ? [leftLeg, centreLeg, east.x] : [centreLeg, east.x];
    for (const x of legs) {
      const feet = [-.75, .75].flatMap(u => [-.75, .75].map(v => groundAt(x + u, z + v) ?? Infinity));
      if (Math.max(...feet) < y - 1) box(body, x - .75, x + .75, z, 1.5, Math.min(...feet) - .25, y - 1);
    }
  }
}

function box(body: RailDraw, left: number, right: number, z: number, depth: number, bottom: number, top: number) {
  const corners = [[left, z + depth / 2], [right, z + depth / 2], [right, z - depth / 2], [left, z - depth / 2]];
  const ring = (y: number) => corners.map(([x, z]) => [x, y, z]);
  const [a, b] = [ring(top), ring(bottom)];
  body.quad(a[0], a[1], a[2], a[3], '#b3afa1');
  body.quad(b[3], b[2], b[1], b[0], trackColours.soffit);
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    body.quad(a[k], a[i], b[i], b[k], concrete);
  }
}

// The northern extension continues the inside taper as the tracks converge.
export function drawRedSpan(body: RailDraw, p: TrackRing, q: TrackRing, side: 0 | 1) {
  const a = (u: number, y: number) => ringPoint(p, u, y);
  const b = (u: number, y: number) => ringPoint(q, u, y);
  const section = (ring: TrackRing, sign: number) => {
    const outside = side === 0 ? sign < 0 : sign > 0;
    const parapet = outside ? 1.5 : side === 0 ? .6 : .5;
    const taper = Math.max(0, Math.min(1, (-9290 - ring.z) / 50));
    const inside = ring.z >= RED_JOIN ? DECK_HALF - taper * (DECK_HALF - JOIN_INSIDE_HALF)
      : JOIN_INSIDE_HALF - .2 * Math.min(1, (RED_JOIN - ring.z) / 50);
    const edge = outside ? DECK_HALF : inside;
    return {
      top: ringPoint(ring, sign * edge, parapet),
      cap: ringPoint(ring, sign * (edge - PARAPET_THICKNESS), parapet),
      walk: ringPoint(ring, sign * (edge - PARAPET_THICKNESS), 0),
      underside: ringPoint(ring, sign * edge, -GIRDER),
    };
  };
  const left = section(p, -1), right = section(p, 1);
  const nextLeft = section(q, -1), nextRight = section(q, 1);
  body.quad(nextLeft.underside, nextRight.underside, right.underside, left.underside, trackColours.soffit);
  for (const [sign, start, end] of [[-1, left, nextLeft], [1, right, nextRight]] as const) {
    body.quad(a(sign * BALLAST_HALF, 0), start.walk, end.walk, b(sign * BALLAST_HALF, 0), concrete);
    body.quad(start.top, end.top, end.cap, start.cap, '#d8d2bf');
    body.quad(start.top, end.top, end.underside, start.underside, concrete);
    body.quad(end.cap, start.cap, start.walk, end.walk, '#908b82');
  }
}
