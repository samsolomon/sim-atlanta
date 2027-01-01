import { runSync } from '../../core/slice';
import { nsRoute } from './buckhead-ns-line';
import { goldSupportSteps } from './buckhead-gold';
import { branches } from './buckhead-track';
import { mains } from './north-track';
import type { StripRoad } from './strip-road';

// The road releases its vertex arrays on upload. Test each proposed
// footing during assembly, while the complete near index is available.
type Pavement = Pick<StripRoad, 'clearFootprint'>;

export function freightClearance(road?: Pavement) {
  return clearance([...mains.map(m => m.pts), ...branches.RED, ...branches.GOLD],road);
}

export function goldClearance(road?: Pavement) {
  return runSync(goldClearanceSteps(road));
}

export function goldClearanceSteps(road?: Pavement) {
  return goldSupportSteps(clearance([...branches.RED,...nsRoute.map(r=>r.points)],road));
}

function clearance(paths: readonly (readonly (readonly number[])[])[], road?: Pavement) {
  return (x: number, z: number, dx: number, dz: number, across: number, along: number) => {
    const radius = Math.hypot(across, along) + 2.2;
    for (const path of paths) for (let i = 1; i < path.length; i++) {
      const [a,b] = path[i-1], [c,d] = path[i];
      if (Math.max(b,d) < z-radius || Math.min(b,d) > z+radius) continue;
      const u = c-a, v = d-b;
      const t = Math.max(0, Math.min(1, ((x-a)*u+(z-b)*v)/(u*u+v*v || 1)));
      if (Math.hypot(a+t*u-x,b+t*v-z) < radius) return false;
    }
    return road?.clearFootprint(x,z,dx,dz,across,along) ?? false;
  };
}
