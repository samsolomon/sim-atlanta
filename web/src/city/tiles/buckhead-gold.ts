import { runSync } from '../../core/slice';
import { trackColours, simplifyRings, type RailDraw } from './buckhead-bores';
import type { P2 } from '../../vignette/geom';
import { TRACK_GAUGE } from '../../terrain/track-bed';
import { girderDepthFor, orientedBox } from '../midtown-marta-guideway';
import { datum } from './station-kit';
import { sweepRails } from '../rail-sweep';
import { branches, railSection } from './buckhead-track';

export const goldJoinZ = -9372;

// The visible tracks stop behind Lenox's portal faces. The signed route
// continues under the lid for the station outline, trains and Follow.
// Paired supports on the approach and a wider crosshead over the centre
// of the oblique highway crossing. The two adjacent spans are about 48 m.
const crossheads = [-9804, -9852, -9900];
const bridgeDepth = (z: number) => 1.45 + (girderDepthFor(48) - 1.45) *
  Math.max(0, Math.min(1, (-9780 - z) / 24, (z + 9922) / 22));

const limits = [
  // The outer ballast corner crosses the oblique dark face last.
  { bridge: -9921.648, mouth: -10057.2, exit: -10336 },
  { bridge: -9919.991, mouth: -10051, exit: -10324 },
] as const;

type Ground = (x: number, z: number) => number | null;
type PierClear = (x: number, z: number, dx: number, dz: number, halfAcross: number, halfAlong: number) => boolean;

export function goldRailRuns(side: 0 | 1) {
  const path = branches.GOLD[side];
  const section = (z: number) => {
    // At the east plane the two rails end at different z. Beyond the
    // shorter path, only this track's final chord is defined.
    if (z < branches.GOLD[1].at(-1)![1]) {
      const [x0, z0, h0] = path.at(-2)!;
      const [x1, z1, h1] = path.at(-1)!;
      const dx = x1 - x0, dz = z1 - z0, t = (z - z0) / dz;
      const distance = Math.hypot(dx, dz);
      const bed = h0 + (h1 - h0) * t - datum;
      return { x: x0 + dx * t, z, bed, head: bed + .07, dx: dx / distance, dz: dz / distance };
    }
    const { left, right } = railSection('GOLD', z);
    return side === 0 ? left : right;
  };
  const clip = (north: number, south: number): P2[] => {
    const stations = new Set([north, south]);
    for (const z of [...path.map(([, z]) => z), -9780, ...crossheads]) {
      if (z > north && z < south) stations.add(z);
    }
    return [...stations].sort((a, b) => a - b).map(z => [section(z).x, z]);
  };
  const { bridge, mouth, exit } = limits[side];
  const edge = path.at(-1)![1];
  return { section, bridge: clip(bridge, goldJoinZ), visible: [clip(mouth, goldJoinZ), clip(edge, exit)] };
}

/** Append to the North Line batch. All forms use the same signed elevations. */
export function drawBuckheadGold(body: RailDraw, form: 'far' | 'low' | 'high', ground: Ground, clearPier: PierClear, mask = -1) {
  for (const side of [0, 1] as const) {
    const { section, bridge, visible } = goldRailRuns(side);
    drawGoldTread(body, form, section, visible, side);
    if (form === 'far') continue;

    // Simple concrete girders below each track. Keep the seam open and
    // step the webs in from the exposed edge of the deck.
    const ring = (z: number, sign: number, width: number, drop: number) => {
      const p = section(z);
      return [p.x + sign * width / Math.abs(p.dz), p.bed - drop, z];
    };
    for (let i = 1; i < bridge.length; i++) {
      const a = bridge[i - 1][1], b = bridge[i][1];
      const da = bridgeDepth(a), db = bridgeDepth(b);
      for (const sign of [-1, 1]) {
        const corners = [ring(a, sign, 1.6, 0), ring(b, sign, 1.6, 0),
          ring(b, sign, 1.12, db), ring(a, sign, 1.12, da)];
        if (sign < 0) corners.reverse();
        body.quad(corners[0], corners[1], corners[2], corners[3], '#a29d91');
      }
      body.quad(ring(a, -1, 1.12, da), ring(a, 1, 1.12, da),
        ring(b, 1, 1.12, db), ring(b, -1, 1.12, db), '#827f77');
    }
  }

  if (form === 'far') return;
  for (const [i,z] of supports.entries()) {
    if (!(mask & (1 << i))) continue;
    const { left, right, at, dx, dz, overRoad, feet } = supportAt(z);
    const shafts = feet.map(({offset,u,v}) => {
      const corners = [-.65, .65].flatMap(a => [-.8, .8].map(b => ground(u - dz * a + dx * b, v + dx * a + dz * b)));
      const bottom = corners.every(h => h !== null) ? Math.min(...corners as number[]) : null;
      return { offset, u, v, bottom };
    });
    const soffit = Math.min(left.bed, right.bed) - bridgeDepth(z);
    const beamBottom = soffit - (overRoad || freightSpans.has(z) ? .85 : .55);
    if (shafts.some(({ u, v, bottom }) => bottom === null || bottom >= beamBottom - .4 || !clearPier(u, v, dx, dz, .65, .8))) continue;
    for (const { u, v, bottom } of shafts) {
      orientedBox(body, u, v, dx, dz, bottom! - .4, beamBottom + .04, .8, .65, '#a29d91');
    }
    const midpoint = (shafts[0].offset + shafts[1].offset) / 2;
    const half = (shafts[1].offset - shafts[0].offset) / 2 + .85;
    const [u, v] = at(midpoint);
    orientedBox(body, u, v, dx, dz, beamBottom, soffit + .17, .94, half, '#aea99e');
  }
}

export function drawFarGold(body: RailDraw) {
  for (const side of [0, 1] as const) {
    const { section, visible } = goldRailRuns(side);
    drawGoldTread(body, 'far', section, visible, side);
  }
}

function drawGoldTread(body: RailDraw, form: 'far' | 'low' | 'high',
    section: ReturnType<typeof goldRailRuns>['section'], visible: P2[][], side: 0 | 1) {
  for (const points of visible) {
    // Simplify south to north like Canterbury, then restore sweep order.
    // Each portal and the oblique east cut remain exact endpoints.
    const run: P2[] = form === 'far'
      ? simplifyRings(points.map(([, z]) => section(z)).reverse(), .22, .12, 70)
        .reverse().map(p => [p.x, p.z])
      : points;
    const sweepScale = new Map(run.map(([, z], i) => {
      const [a, b] = [run[Math.max(0, i - 1)], run[Math.min(run.length - 1, i + 1)]];
      return [z, Math.hypot(1, (b[0] - a[0]) / (b[1] - a[1]))];
    }));
    sweepRails({
      quad(a, b, c, d, colour) {
        const lift = a[1] + .07;
        if (form === 'far' && lift !== 0) return;
        // Keep the shared one-metre High cadence up to the last complete sleeper.
        if (lift > 0 && lift < .07 && [a, b, c, d].some(([x]) => x >= 3500)) return;
        const point = ([x, , z]: number[]) => {
          const p = section(z);
          const scale = sweepScale.get(z);
          if (!scale) return [x, p.bed + lift, z];
          const offset = (x - p.x) / scale;
          // Use the signed fixture tangent on every ring so the ballast
          // meets both the web edge and the adjacent owner at the seam.
          if (p.x === 3500) return [3500, p.bed + lift, z + offset / Math.abs(p.dx)];
          return [p.x + offset / Math.abs(p.dz), p.bed + lift, z];
        };
        const [leftNear, leftFar, rightFar, rightNear] = [point(a), point(b), point(c), point(d)];
        body.quad(leftNear, leftFar, rightFar, rightNear, form === 'far' ? trackColours.farBed : colour);
        if (lift !== 0 || form === 'far' || (a[2] + b[2]) / 2 >= limits[side].bridge) return;
        // Seat the tread at the 0.20 m cut beneath the open approaches.
        // The girder emits its own webs south of this formation.
        const foot = ([x, y, z]: number[]) => [x, y - .23, z];
        body.quad(leftFar, leftNear, foot(leftNear), foot(leftFar), '#756b5a');
        body.quad(rightNear, rightFar, foot(rightFar), foot(rightNear), '#756b5a');
      },
    }, [run], TRACK_GAUGE, form !== 'high');
  }
}

const supports = [...Array.from({length:17},(_,i)=>goldJoinZ-(i+1)*24), ...crossheads];

const freightSpans = new Map([
  [-9540,[-14,3]], [-9564,[-11,4]], [-9588,[-7,7]], [-9612,[-4,11]], [-9636,[-3,14]],
]);

function supportAt(z: number) {
  const { left, right } = railSection('GOLD', z);
  const x = (left.x + right.x) / 2;
  // Make the crosshead transverse to both tracks, even though the
  // nominal support station is recorded as a constant-z section.
  const tangent = Math.hypot(left.dx + right.dx, left.dz + right.dz);
  const dx = (left.dx + right.dx) / tangent, dz = (left.dz + right.dz) / tangent;
  const at = (offset: number) => [x - dz * offset, z + dx * offset] as const;
  const overRoad = z === -9852;
  // The two freight mains run obliquely below five consecutive caps.
  // Straddle both rather than dropping the ordinary shafts on the tracks.
  const offsets = freightSpans.get(z) ?? (overRoad ? [-7.4,5.4] : [-2.4,2.4]);
  const feet = offsets.map(offset => {
    const [u,v] = at(offset);
    return {offset,u,v};
  });
  return {left,right,at,dx,dz,overRoad,feet};
}

// One bit per cap. A cap is safe only when both feet clear the road and rail.
export function goldSupportMask(clear: PierClear) {
  return runSync(goldSupportSteps(clear));
}

export function* goldSupportSteps(clear: PierClear) {
  let mask = 0;
  for (const [i,z] of supports.entries()) {
    const {feet,dx,dz} = supportAt(z);
    if (feet.every(({u,v})=>clear(u,v,dx,dz,.65,.8))) mask |= 1 << i;
    if (i % 4 === 3) yield 'Gold supports';
  }
  return mask;
}
