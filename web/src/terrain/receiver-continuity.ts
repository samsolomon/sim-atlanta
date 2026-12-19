import type { P2 } from '../vignette/geom';

/** Plan gap and vertical step to the nearest point of the actual receiving
 * way, including a toe landing part-way along a segment. Both heights use
 * scene metres. No support must never pass as a zero-height step. */
export function receiverContinuity(toe: P2, receiver: readonly P2[], treadY: number | null,
  groundAt: (x: number,z: number) => number | null) {
  let gapM = Infinity, stepM = Infinity;
  for (let i = 1; i < receiver.length; i++) {
    const [x,z] = receiver[i-1], dx = receiver[i][0]-x, dz = receiver[i][1]-z;
    const f = Math.max(0, Math.min(1, ((toe[0]-x)*dx+(toe[1]-z)*dz)/(dx*dx+dz*dz || 1)));
    const px = x+dx*f, pz = z+dz*f;
    const gap = Math.hypot(toe[0]-px,toe[1]-pz);
    if (gap >= gapM) continue;
    gapM = gap;
    const h = groundAt(px,pz);
    stepM = treadY === null || h === null ? Infinity : Math.abs(treadY-h);
  }
  return {gapM,stepM};
}
