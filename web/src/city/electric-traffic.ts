import { roadModelYTrafficGeometry } from '../vignette/road-model-y';
import { faceKit, packFaces, type V } from '../vignette/face-kit';
import { TAXI_PAINTS, roadRobotaxiGeometry } from '../vignette/road-robotaxi';
import { R2_LENGTH, R2_PAINTS } from '../vignette/road-r2-like';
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

export const electricPaint = {
  electricSuv: Object.values(R2_PAINTS),
  robotaxi: Object.values(TAXI_PAINTS),
  modelY: ['#f2f3f3', '#24262b', '#70777e', '#254662', '#831a29'],
};

// Reduced City bodies use the Lab silhouettes and lamps, with the same material attributes.
export function electricTrafficGeometry(kind: ElectricKind) {
  if (kind === 'modelY') return roadModelYTrafficGeometry();
  if (kind === 'robotaxi') return roadRobotaxiGeometry('#ffffff', { near: false });
  const kit = faceKit();
  const half = R2_LENGTH / 2;
  const width = .973, sill = 1.19, roof = 1.70;
  const body = '#ffffff', glass = '#233443', dark = '#272b30';
  const front = '#faf8ec', rear = '#ca252d';
  const hull = ([z, w]: number[]): V[] => [
    [-w * .82, .30, z], [w * .82, .30, z], [w, .53, z],
    [w * .93, sill, z], [-w * .93, sill, z], [-w, .53, z],
  ];
  kit.skin([[-half, width * .83], [-half + .22, width], [half - .24, width],
    [half, width * .82]].map(hull), body);
  const cabin = (z: number, w: number, h: number): V[] => [
    [-width * .89, sill - .01, z], [width * .89, sill - .01, z],
    [w, h, z], [-w, h, z],
  ];
  kit.skin([
    cabin(-half + .14, width * .72, roof - .12),
    cabin(-1.65, width * .75, roof - .017),
    cabin(.63, width * .74, roof),
    cabin(1.19, width * .72, sill + .035),
  ], glass);
  const radius = .40;
  for (const side of [-1, 1]) {
    for (const z of [-1.43, 1.43]) {
      const x = side * (width - .075);
      kit.round(x, radius, z, 'x', [[-side * .085, radius], [side * .085, radius]], dark, 8);
      kit.round(x, radius, z, 'x', [[side * .087, radius * .57], [side * .092, radius * .57]], '#a9aeb1', 7);
    }
  }
  kit.lamp(0, sill - .13, half + .003, width * 1.5, .034, 'z', front);
  kit.lamp(0, sill - .064, -half - .003, width * 1.5, .037, '-z', rear);
  for (const x of [-.52, .52]) kit.lamp(x, sill - .13, half + .006, .10, .214, 'z', front);
  return packFaces(kit.faces, c => c === body ? 0 : c === front ? 1 : c === rear ? 2 : c === glass ? 3 : 4, body);
}
