/**
 * Station-built bodies for the work van, on the shared car parts: a lower body with wheel arches, a glazed cabin and four
 * wheels, described by a few side-view stations. Metres, +z forward, y up, centred on the length.
 * Each model adds its own nose, tail and trim in `details`.
 */
import { AMBER, BLACK as DARK, GLASS, HEAD, METAL, PAINT as BODY, TAIL, TRIM, carKit, mirror, packCar, wheel, type CarKit } from './car-parts';
import type { V } from './face-kit';

export { AMBER, BODY, DARK, GLASS, HEAD, METAL, TAIL, TRIM, mirror };

export interface SuvSpec {
  length: number;
  /** Axle stations, rear first. */
  axles: [number, number];
  tyreRadius: number;
  tyreWidth: number;
  rimRadius: number;
  /** Wheel-centre distance from the centre line. */
  wheelX: number;
  spokes: number;
  /** Lower edge of the body between the arches. */
  rocker: number;
  /** Lower body: z, half width, belt height, deck or hood height at the centre line. Rear first. */
  body: number[][];
  /** Cabin: z, half width at the belt, half width at the roof edge, roof height. Rear first. */
  cabin: number[][];
  /** Body-colour or black pillars across the side glass: from z, to z, colour. */
  pillars: [number, number, string][];
  /** Cabin spans whose top face is glass (rear window, windscreen). */
  screens: [number, number][];
  /** The body and cabin stations (by z) the Low form keeps. */
  low: { body: number[]; cabin: number[] };
  details(kit: CarKit, near: boolean, shape: SuvShape): void;
}

export interface SuvShape {
  half: number;
  /** [half width, belt, centre height] of the lower body at z. */
  body(z: number): number[];
  /** A point on the cabin's side face: t 0 at the belt, 1 at the roof edge. */
  side(z: number, t: number, s: number, out?: number): V;
}

function at(rows: number[][], z: number) {
  const i = rows.findIndex(row => row[0] >= z);
  if (i <= 0) return (i === 0 ? rows[0] : rows[rows.length - 1]).slice(1);
  const a = rows[i - 1], b = rows[i], t = (z - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * t);
}

export function suvFaces(spec: SuvSpec, near: boolean) {
  const kit = carKit(near);
  const half = spec.length / 2;
  const { axles, tyreRadius, rocker } = spec;
  const arch = tyreRadius + .045;
  const shape: SuvShape = {
    half,
    body: z => at(spec.body, z),
    side(z, t, s, out = 0) {
      const [base, top, height] = at(spec.cabin, z);
      const [, belt] = at(spec.body, z);
      return [s * (base + (top - base) * t + out), belt + (height - .035 - belt) * t, z];
    },
  };

  // Lower body. Even angles concentrate stations where the arch turns down to the rocker.
  const turns = near ? Array.from({ length: 9 }, (_, i) => Math.cos(i * Math.PI / 8)) : [-1, -.86, -.45, .45, .86, 1];
  const stations = [...new Set([
    ...spec.body.map(row => row[0]).filter(z => near || spec.low.body.includes(z)),
    ...axles.flatMap(axle => turns.map(u => axle + arch * u)),
  ])].filter(z => z >= -half && z <= half).sort((a, b) => a - b);
  const opening = (z: number) => Math.max(rocker, ...axles.map(axle => {
    const u = Math.abs(z - axle) / arch;
    return u >= 1 ? rocker : tyreRadius + arch * Math.pow(1 - u ** 4, .4);
  }));
  // Centre, shoulder, belt, crease, cladding top, opening, inner floor.
  const ring = (z: number, s: number): V[] => {
    const [w, belt, top] = shape.body(z);
    const low = opening(z);
    const clad = Math.min(belt - .12, Math.max(low + .075, rocker + .17));
    if (!near) return [[0, top, z], [s * w * .975, belt, z], [s * w * .995, clad, z], [s * (w - .012), Math.min(low, clad - .01), z]];
    return [
      [0, top, z], [s * w * .84, top - .008, z], [s * w * .975, belt, z],
      [s * w, Math.max(clad, belt - .24), z], [s * w * .992, clad, z],
      [s * (w - .012), Math.min(low, clad - .01), z], [s * .60, Math.min(low, clad - .01), z],
    ];
  };
  const cladFrom = near ? 5 : 3;
  const cabinFrom = spec.cabin[0][0], cabinTo = spec.cabin[spec.cabin.length - 1][0];
  for (const s of [-1, 1]) {
    for (let i = 1; i < stations.length; i++) {
      const a = ring(stations[i - 1], s), b = ring(stations[i], s);
      const mid = (stations[i - 1] + stations[i]) / 2;
      // The deck wholly under the cabin is never seen. A strip that runs out past it is kept.
      const covered = stations[i - 1] >= cabinFrom && stations[i] <= cabinTo;
      for (let j = covered ? 2 : 1; j < a.length; j++)
        kit.panel([a[j - 1], b[j - 1], b[j], a[j]], j >= cladFrom ? TRIM : BODY, [0, j === 6 ? 1.2 : .7, mid]);
    }
    for (const z of [-half, half]) {
      const r = ring(z, s);
      for (let j = 1; j < r.length; j++)
        kit.panel([r[j - 1], r[j], [0, r[j][1], z], [0, r[j - 1][1], z]], j >= cladFrom ? TRIM : BODY, [0, .7, 0]);
    }
  }
  // Undertray and inner wheel housings close the sightline through the arches.
  if (near) {
    kit.box(0, rocker - .03, 0, 1.2, .06, spec.length - .3, DARK);
    for (const axle of axles) kit.box(0, tyreRadius + .2, axle, 1.2, .5, arch * 2, DARK);
  } else kit.box(0, tyreRadius + .1, 0, 1.2, .5, spec.length - .5, DARK);

  // Cabin.
  const cuts = [...new Set([
    ...spec.cabin.map(row => row[0]).filter(z => near || spec.low.cabin.includes(z)),
    ...spec.pillars.filter(p => near || p[2] === BODY).flatMap(([from, to]) => [from, to]),
    ...spec.screens.flat(),
  ])].filter(z => z >= cabinFrom && z <= cabinTo).sort((a, b) => a - b);
  const cabinRing = (z: number, s: number): V[] => {
    const [base, , height] = at(spec.cabin, z);
    const [, belt] = shape.body(z);
    if (!near) return [[s * base, belt - .02, z], shape.side(z, .92, s), [0, height, z]];
    return [
      [s * base, belt - .02, z], shape.side(z, .07, s), shape.side(z, .9, s),
      shape.side(z, 1, s, -.012), [0, height, z],
    ];
  };
  for (const s of [-1, 1]) {
    for (let i = 1; i < cuts.length; i++) {
      const a = cabinRing(cuts[i - 1], s), b = cabinRing(cuts[i], s);
      const mid = (cuts[i - 1] + cuts[i]) / 2;
      const pillar = spec.pillars.find(([from, to]) => mid > from && mid < to);
      const screen = spec.screens.some(([from, to]) => mid > from && mid < to);
      const flank = pillar ? pillar[2] : GLASS, top = screen ? GLASS : BODY;
      const colours = near ? [BODY, flank, BODY, top] : [flank, top];
      for (let j = 1; j < a.length; j++)
        kit.panel([a[j - 1], b[j - 1], b[j], a[j]], colours[j - 1], [0, 1.1, mid]);
    }
  }

  // Close both cabin ends. Raked glass leaves a step there, open into the cabin: at the hatch, and at
  // the cowl between the hood and the foot of the windscreen.
  for (const z of [cabinFrom, cabinTo]) for (const s of [-1, 1]) {
    const r = cabinRing(z, s);
    for (let j = 1; j < r.length; j++)
      kit.panel([r[j - 1], r[j], [0, r[j][1], z], [0, r[j - 1][1], z]], BODY, [0, 1.1, 0]);
  }

  const tyre = { r: tyreRadius, w: spec.tyreWidth, rim: spec.rimRadius, spokes: spec.spokes };
  for (const s of [-1, 1]) for (const axle of axles) wheel(kit, s * spec.wheelX, axle, tyre);
  spec.details(kit, near, shape);
  return kit;
}

export function suvGeometry(spec: SuvSpec, { near = true } = {}) {
  return packCar(suvFaces(spec, near));
}
