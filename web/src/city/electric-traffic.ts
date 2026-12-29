import { MODEL_Y_PAINTS, roadModelYTrafficGeometry } from '../vignette/road-model-y';
import { TAXI_PAINTS, roadRobotaxiGeometry } from '../vignette/road-robotaxi';
import { ELECTRIC_SUV_PAINTS, roadElectricSuvGeometry } from '../vignette/road-electric-suv';
import type { TrafficCourse } from './road-traffic';

export type ElectricKind = keyof typeof electricPaint;

const surface = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified']);

// Conservative convex interior of the December 2026 Waymo Atlanta service map.
// City metres from Five Points, ending at the northern board edge. Illustrative coverage.
const zone = [[-1500, 800], [-1600, -2800], [-2400, -6500], [2200, -6500], [3200, 800]];
const inZone = ([x, z]: number[]) => zone.every(([ax, az], i) => {
  const [bx, bz] = zone[(i + 1) % zone.length];
  return (bx - ax) * (z - az) - (bz - az) * (x - ax) >= 0;
});
export function robotaxiCourse(course: TrafficCourse) {
  return course.roads.length > 0 && course.roads.every(road => surface.has(road.cls) && road.sub !== 'link' &&
    road.pts.every(inZone)) && course.line.pts.every(inZone);
}

/** How many in twenty R2s wear each paint. Canyon Red is assumed, so it is the rarest (docs/road-electric-suv.md). */
const suvPaint = { silver: 3, white: 3, grey: 3, green: 4, blue: 3, forest: 1, borealis: 1, black: 1, red: 1 };
export const electricPaint = {
  electricSuv: Object.entries(suvPaint).flatMap(([name, n]) => Array<string>(n).fill(ELECTRIC_SUV_PAINTS[name].hex)),
  robotaxi: Object.values(TAXI_PAINTS),
  modelY: Object.values(MODEL_Y_PAINTS).map(p => p.hex),
};

// City bodies use the Lab silhouettes and lamps, with the same material attributes. The R2 has a close form for High.
export function electricTrafficGeometry(kind: ElectricKind, quality: 'low' | 'high' = 'low') {
  if (kind === 'modelY') return roadModelYTrafficGeometry();
  if (kind === 'robotaxi') return roadRobotaxiGeometry('#ffffff', { near: false });
  return roadElectricSuvGeometry(quality === 'high' ? { near: true } : { near: false, lean: true });
}
