import type { Builder, P2 } from '../../vignette/geom';
import { TRACK_GAUGE } from '../../terrain/track-bed';
import { orientedBox } from '../midtown-marta-guideway';
import { datum } from './station-kit';
import { sweepRails } from '../rail-sweep';
import { branches, railSection } from './buckhead-track';

export const goldJoinZ = -9372;

// The visible tracks stop behind Lenox's portal faces. The signed route
// continues under the lid for the station outline, trains and Follow.
const limits = [
  { bridge: -9921.648, mouth: -10057, exit: -10336 },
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
  const clip = (north: number, south: number): P2[] => [
    [section(north).x, north],
    ...path.filter(([, z]) => z > north && z < south).reverse().map(([x, z]): P2 => [x, z]),
    [section(south).x, south],
  ];
  const { bridge, mouth, exit } = limits[side];
  const edge = path.at(-1)![1];
  return { section, bridge: clip(bridge, goldJoinZ), visible: [clip(mouth, goldJoinZ), clip(edge, exit)] };
}

/** Append to the North Line batch. All forms use the same signed elevations. */
export function drawBuckheadGold(body: Builder, form: 'far' | 'low' | 'high', ground: Ground, clearPier: PierClear) {
  for (const side of [0, 1] as const) {
    const { section, bridge, visible } = goldRailRuns(side);
    const join = section(goldJoinZ);
    for (const run of visible) {
      sweepRails({
        quad(a, b, c, d, colour) {
          const lift = a[1] + .07;
          if (form === 'far' && lift !== 0) return;
          // A tie on the final chord may straddle the board cut.
          if (lift > 0 && lift < .07 && [a, b, c, d].some(([x]) => x >= 3500)) return;
          const point = ([x, , z]: number[]) => {
            const p = section(z);
            if (z === goldJoinZ) {
              const endpoint = run.at(-2)!;
              const sweepScale = Math.hypot(1, (join.x - endpoint[0]) / (join.z - endpoint[1]));
              x = join.x + ((x - join.x) / sweepScale) / Math.abs(join.dz);
            }
            if (p.x === 3500) {
              // An oblique section at the strip's east plane. Hold the
              // signed gauge while keeping every end vertex on x = 3500.
              const chord = run[1];
              const scale = Math.hypot(1, (chord[0] - p.x) / (chord[1] - p.z));
              return [3500, p.bed + lift, z + (x - p.x) / scale / Math.abs(p.dx)];
            }
            return [x, p.bed + lift, z];
          };
          body.quad(point(a), point(b), point(c), point(d), colour);
        },
      }, [run], TRACK_GAUGE, form !== 'high');
    }

    // Simple concrete girders below each track. Keep the seam open and
    // step the webs in from the exposed edge of the deck.
    const depth = 1.45;
    const ring = (z: number, sign: number, width: number, drop: number) => {
      const p = section(z);
      return [p.x + sign * width / Math.abs(p.dz), p.bed - drop, z];
    };
    for (let i = 1; i < bridge.length; i++) {
      const a = bridge[i - 1][1], b = bridge[i][1];
      for (const sign of [-1, 1]) {
        const corners = [ring(a, sign, 1.6, 0), ring(b, sign, 1.6, 0),
          ring(b, sign, 1.12, depth), ring(a, sign, 1.12, depth)];
        if (sign < 0) corners.reverse();
        body.quad(corners[0], corners[1], corners[2], corners[3], '#a29d91');
      }
      body.quad(ring(a, -1, 1.12, depth), ring(a, 1, 1.12, depth),
        ring(b, 1, 1.12, depth), ring(b, -1, 1.12, depth), '#827f77');
    }
    if (form === 'far') continue;
    // Keep the whole base out of the drawn lanes and rail swept envelope.
    // The integration caller supplies the obstacles from its mounted geometry.
    let last = goldJoinZ;
    for (let z = goldJoinZ - 24; z > limits[side].bridge + 8; z -= 2) {
      if (last - z < 24) continue;
      const p = section(z);
      if (!clearPier(p.x, p.z, p.dx, p.dz, .65, .75)) continue;
      const bottom = ground(p.x, p.z);
      if (bottom === null || p.bed - depth - bottom < 1) continue;
      orientedBox(body, p.x, p.z, p.dx, p.dz, bottom - .4, p.bed - depth + .03, .75, .65, '#a29d91');
      last = z;
    }
  }
}
