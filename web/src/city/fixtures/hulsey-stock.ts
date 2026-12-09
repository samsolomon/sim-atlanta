import type { ContainerRow, ParkedString } from '../yard-kit';
import type { P2 } from '../../vignette/geom';

// End couplers and stack-row extents traced on the February 2026 aerial.
// See docs/landmarks/hulsey-yard.md for the count and height uncertainty.
export const siding = {
  way: 'osm:way:9260640', orientation: 'forward', tier: 'illustrative', car: 'autorack', start: 283, end: 1335, count: 37,
} as const satisfies ParkedString;

const row = (x: number, z0: number, z1: number, heights: ContainerRow['heights']): ContainerRow =>
  ({ start: [x, z0], end: [x, z1], heights, feet: 53, tier: 'illustrative' });

export const stacks: ContainerRow[] = [
  // The aerial supplies the six band extents. Individual tiers and vacancies are illustrative.
  row(3182, 101, 140, [1,1,2,2,2,3,2,1,0,1,2,2,2,1,1]),
  row(3223, 39.6, 140, [
    2,2,1,1,2,3,3,2,2,2,1,0,1,1,2,2,3,2,2,1,
    2,2,2,3,3,2,1,1,0,2,3,2,2,2,1,2,2,1,1]),
  row(3244, 29.8, 107.2, [
    1,2,2,1,1,0,2,2,3,3,2,2,2,1,2,
    3,2,2,2,1,1,2,2,2,3,2,1,0,1,1]),
  row(3266, 27.1, 107.2, [
    1,2,2,2,3,2,2,1,1,2,2,1,2,2,3,3,
    3,2,2,1,0,1,2,2,1,2,1,2,2,1,2]),
  row(3328, 15.6, 109, [
    2,2,2,3,3,2,2,1,1,0,1,2,2,2,3,2,2,1,
    2,2,2,1,1,2,3,2,1,2,2,2,3,2,2,1,1,2]),
  row(3347, 16.5, 109, [
    1,1,0,1,2,2,2,2,3,3,2,2,3,2,2,1,1,1,
    2,2,2,3,2,2,1,0,1,1,2,2,3,3,2,2,2,1]),
  { start: [3266, 8.5], end: [3268.5, 8.5], heights: [1], feet: 40, tier: 'illustrative' },
];

export const apron: P2[] = [
  [2178,230], [2229,228], [2754,65], [3168,-40], [3444,-186], [3507,-229],
  [3507,-24], [3363,2], [3356,110], [3242,111], [3236,142], [3169,142],
  [2789,123], [2619,162], [2295,278], [2192,279],
];

export const southFence: P2[][] = [
  [[2789,124],[3000,134],[3151,142]], [[3189,143],[3235,143]],
  [[3243,112],[3354,112]],
];

// West-facing 2023 photograph: two paired-head poles along the loading lane.
export const mastBases: P2[] = [[2307,257], [2400,223]];
