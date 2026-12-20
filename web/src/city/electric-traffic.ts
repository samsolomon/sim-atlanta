import { faceKit, packFaces, type V } from '../vignette/face-kit';
import { type TrafficCourse } from './road-traffic';

export type ElectricKind = 'crossover' | 'electricSuv' | 'robotaxi';

const surface = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified']);

// Conservative convex interior of the December 2026 Waymo Atlanta service map.
// City metres from Five Points, ending at the northern board edge. Illustrative coverage.
const zone = [[-1500, 800], [-1600, -2800], [-2400, -6900], [2200, -6900], [3200, 800]];
const inZone = ([x, z]: number[]) => zone.every(([ax, az], i) => {
  const [bx, bz] = zone[(i + 1) % zone.length];
  return (bx - ax) * (z - az) - (bz - az) * (x - ax) >= 0;
});
export function robotaxiCourse(course: TrafficCourse) {
  return course.roads.length > 0 && course.roads.every(road => surface.has(road.cls) && road.sub !== 'link' &&
    road.pts.every(inZone)) && course.line.pts.every(inZone);
}

export const electricPaint = {
  crossover: ['#e9e9e7', '#8a9097', '#1c1d20', '#a3322b', '#2d4f7c'],
  electricSuv: ['#b9c3c7', '#677260', '#edf0ed', '#536675', '#54585c', '#28292b'],
  robotaxi: ['#e9eeed', '#b6bec3', '#c7b69e'],
};

// Reduced City bodies use the Lab silhouettes and lamps, with the same material attributes.
export function electricTrafficGeometry(kind: ElectricKind) {
  const kit = faceKit();
  const crossover = kind === 'crossover', taxi = kind === 'robotaxi';
  const length = crossover ? 4.79 : taxi ? 4.688 : 4.722;
  const half = length / 2;
  const width = crossover ? .955 : taxi ? .997 : .973;
  const sill = crossover ? 1.04 : taxi ? 1.23 : 1.19;
  const roof = crossover ? 1.624 : taxi ? 1.78 : 1.70;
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
    cabin(-half + .14, width * .72, crossover ? sill + .035 : roof - .12),
    cabin(crossover ? -.46 : -1.65, width * .75, roof - .017),
    cabin(crossover ? .16 : .63, width * .74, roof),
    cabin(taxi ? 1.62 : 1.19, width * .72, sill + .035),
  ], glass);
  if (taxi) kit.box(0, 1.84, -.05, .96, .124, .66, '#cbcfcf');
  const radius = crossover ? .36 : .40;
  for (const side of [-1, 1]) {
    for (const z of [-1.43, 1.43]) {
      const x = side * (width - .075);
      kit.round(x, radius, z, 'x', [[-side * .085, radius], [side * .085, radius]], dark, 8);
      kit.round(x, radius, z, 'x', [[side * .087, radius * .57], [side * .092, radius * .57]], '#a9aeb1', 7);
    }
  }
  kit.lamp(0, sill - .13, half + .003, taxi ? .99 : width * 1.5, .034, 'z', front);
  kit.lamp(0, sill - .064, -half - .003, width * 1.5, .037, '-z', rear);
  if (!taxi && !crossover) for (const x of [-.52, .52]) {
    kit.lamp(x, sill - .13, half + .006, .10, .214, 'z', front);
  }
  return packFaces(kit.faces, c => c === body ? 0 : c === front ? 1 : c === rear ? 2 : c === glass ? 3 : 4, body);
}
