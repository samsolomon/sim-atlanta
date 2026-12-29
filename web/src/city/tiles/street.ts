import type { TrafficCourse } from '../road-traffic';
import type { VRoad } from '../../vignette/world';
import { cost, type Selection, type Tier } from './selection';

// Hold profiles and the join (including distant trucks) through R16.
// Upgrade before sharp terrain competes for the remaining tree budget.
export function streetCost(tier: Tier, near: boolean) {
  return tier === 'low'
    ? cost(1024 ** 2, near ? 15_000 : 4_000, near ? 12 : 5)
    : cost(2 * 1024 ** 2, near ? 72_000 : 18_000, near ? 40 : 10);
}

export function reserveStreet(ledger: Selection, near: boolean) {
  return ledger.charge('street',streetCost(ledger.tier,near));
}

export interface StreetPlan {
  courses: TrafficCourse[];
  seed: number;
  ratio: number;
  target(): { x: number; z: number };
  revision(): number;
  height(x: number, z: number, road: VRoad): number | null;
}

// Keep these plan estimates stable as host rows mount and unmount.
// Calibrate the fractions against the density gate before opening roads.
export function streetPlan(layer: 'midtown' | 'connector', tier: Tier,
    inputs: Omit<StreetPlan,'seed' | 'ratio'>): StreetPlan {
  const arterial = layer === 'midtown';
  return { ...inputs, seed: arterial ? 61924 : 97153,
    ratio: tier === 'low' ? (arterial ? .03 : .02) : (arterial ? .08 : .04) };
}

// Direction and lane shares are inferred by the route owner. AADT is the
// reported corridor total and must be divided only once.
export function streetCourse(course: Omit<TrafficCourse,'dailyFlow'>, aadt: number, share: number) {
  if (!(aadt > 0 && Number.isFinite(aadt) && share > 0 && share <= 1)) throw Error('Invalid street flow');
  return { ...course, dailyFlow: aadt * share };
}

export const streetBounds = { minX: -1000, minZ: -11300, maxX: 3500, maxZ: -6500 };
// Eye distance controls projected body size. The outer fade uses target distance.
export function useDistantBody(distance: number, distant = false) {
  return distance > (distant ? 400 : 450);
}
export function streetFade(tier: Tier, distance: number, truck: boolean) {
  const limit = tier === 'low' ? 800 : 1200;
  return truck ? 1 : Math.max(0, Math.min(1, (limit-distance)/80));
}

// Both fleets share a draw. All three axle samples must be inside their
// own board, so the instance centre identifies a strip car even at the seam.
// Keep clipping the host against its moving perimeter as rows unload.
export function clipHostCars(material: import('three').Material) {
  const compile = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-street-clip';
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHostCar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHostCar = step(' +
        streetBounds.maxZ.toFixed(1) + ', instanceMatrix[3].z);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHostCar;')
      .replace('#include <clipping_planes_fragment>', 'if (vHostCar > 0.5) {\n#include <clipping_planes_fragment>\n}');
  };
}
