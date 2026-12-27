import { sweepRails } from '../../src/city/rail-sweep';
import { Builder } from '../../src/vignette/geom';
import { gauge } from './turnout';

// Local metres (x, south). Mapped NX and all four legs, rounded to cm.
// The two through roads straighten in the platform study. The shared
// array endpoints are the switch nodes. No Armour lead in this graph.
type Point = readonly [number, number];
type Line = readonly Point[];
const a: Point = [-6.31,119.61], b: Point = [4.95,120.24];
const c: Point = [-96.04,552.92], d: Point = [-93.85,570.03];
const n: Point = [-1.64,202.44], s: Point = [-64.52,485.93];
export const mains: Line[] = [
  [[-6,-140],[-6,94.5],a,[-6.39,126.81],[-6.43,131.64],[-6.52,132.94],[-6.61,143.4],
    [-6.73,165.84],[-7.03,209.25],[-7.94,241.45],[-11.85,286.26],[-18.33,328.19],
    [-32.06,378.92],[-50.54,438.27],c,[-100.22,564.68],[-110.14,589.5]],
  [[6.3,-140],[6.3,94.5],b,[5.06,125.93],[4.93,159.86],[5.2,194.99],[5.23,198.55],
    [3.38,245.44],[.65,284.82],[-2.81,308.54],[-6.41,329.01],[-12.2,355.56],
    [-16.96,376.29],[-38.19,435.75],d,[-101.83,588.72]],
];
export const pocket: Record<number, Line> = {
  429222946: [n,[-1.69,243.53],[-3,270.92],[-5.57,288.21],[-9.91,314.92],[-11.83,325.53],
    [-16.46,346.53],[-22.77,371.36],[-30.9,396.61],[-43.76,431.91],s],
  429222947: [s,[-78.8,524.67],d],
  429222948: [s,c],
  429222949: [a,[-5.84,127.2],[-5.34,132.29],[-5.25,136.62],[-3.5,164.48],n],
  429222950: [b,[4.52,126.08],[1.89,161.62],n],
};

// Select a physical path by ports only. No direction, service or face
// is assigned. Both throats may be crossed in either direction.
export function pocketPath(north: 0 | 1, south: 0 | 1) {
  const enter = pocket[429222949 + north], leave = pocket[429222948 - south];
  return [...mains[north].slice(0, mains[north].indexOf(enter[0])), ...enter,
    ...pocket[429222946].slice(1), ...leave.slice(1), ...mains[south].slice(mains[south].indexOf(leave.at(-1)!) + 1)];
}

// Fit the turnout kit's strip union to the measured bends. Interpolate
// offset rings at common z cuts so crossing rails share one top face.
export function pocketRails(low: boolean, bare: boolean) {
  const body = new Builder();
  const lines = bare ? mains : [...mains, ...Object.values(pocket)];
  sweepRails(body,lines,gauge,low);
  return body;
}
