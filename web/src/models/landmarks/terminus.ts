import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import type { VBuilding } from '../../vignette/world';
import type { P2 } from '../../vignette/geom';

// Metres in the tower grid. +u runs east-northeast along Peachtree; +v runs south-southeast.
export const TERMINUS_FRAME = { origin: [1843, -10153] as P2, axis: [.9148, -.4039] as P2 };
const rect = (west: number, north: number, east: number, south: number): P2[] =>
  [[west, north], [east, north], [east, south], [west, south]];

export const TERMINUS_PLANS = {
  hundred: rect(-19, 67.7, 30, 116.3),
  twoHundred: rect(-21.6, -113.2, 41, -74.8),
  residence: rect(-23.6, -46.5, 8, 11),
  garage: rect(-23.6, -50.8, 33.5, 43.2),
};

/** Height relative to the 309.7 m Peachtree sidewalk datum, from the 2018 3DEP return clusters. */
export const TERMINUS_LEVELS = {
  hundredGlass: 117.3,
  hundredCrown: 147.9,
  twoHundredGlass: 97.3,
  twoHundredCrown: 111.8,
  residence: 108,
  garage: 41,
};

const officeGlass = ['#526f82', '#5a788b', '#638197', '#577589'];
const darkGlass = ['#375869', '#406477', '#496c7e'];
const stone = '#a99f8c';
const roof = '#757a79';

export function createTerminus(low: boolean) {
  const site: VBuilding = { id: 'lab:terminus', rings: [rect(-27, -116, 44, 119)], h: null, floors: null };
  const shell = localLandmarkShell([site], site, 'Terminus', [0, 0], [1, 0], [], 0, 0)!;
  const { body, lights, prism } = shell;
  const { hundred, twoHundred, residence, garage } = TERMINUS_PLANS;
  const h = TERMINUS_LEVELS;

  function cladding(plan: P2[], base: number, top: number, rows: number, kind: 'office' | 'home' | 'lobby') {
    const home = kind === 'home';
    const lobby = kind === 'lobby';
    for (let i = 0; i < plan.length; i++) {
      shell.facade(plan[i], plan[(i + 1) % plan.length], base, top, rows,
        lobby ? 4 : home ? 5.7 : low ? 7.5 : 4,
        home ? .83 : lobby ? .81 : .91, home ? .82 : .94,
        home || lobby ? darkGlass : officeGlass, lobby ? .6 : home ? .11 : .075);
    }
  }

  // Terminus 100: low street canopy, full-height glazed square and a diagonal lantern screen.
  prism(hundred, 0, 8, stone, roof, { wall: surfaces.stucco() });
  cladding(hundred, .65, 7.8, 1, 'lobby');
  prism(rect(-20.5, 111, 31.5, 118), 7.4, 8, '#bebdb4', '#929995');
  prism(hundred, 8, h.hundredGlass, '#8fa5af', '#425b67');
  cladding(hundred, 8, h.hundredGlass, 26, 'office');

  // Ridge end points follow the narrow SW-to-NE cluster of roof returns. The two folded
  // fritted screens continue down towards opposing corners, over the primary curtain wall.
  const [nw, ne, se, sw] = hundred;
  const at = ([x, z]: P2, y: number) => [x, y, z];
  const ridge = (left: P2, right: P2, foot: P2) => {
    const top = h.hundredCrown;
    const peak = (t: number) => at([left[0] + (right[0] - left[0]) * t, left[1] + (right[1] - left[1]) * t], top);
    const bottom = (t: number) => {
      const a = peak(t);
      return [foot[0] + (a[0] - foot[0]) * .58, h.hundredGlass, foot[1] + (a[2] - foot[1]) * .58];
    };
    const count = low ? 12 : 24;
    for (let i = 0; i < count; i++) {
      const start = i / count, end = (i + 1) / count, inset = .07 / count;
      body.quad(bottom(start), peak(start), peak(start + inset), bottom(start + inset), '#79949e');
      lights.quad(bottom(start + inset), peak(start + inset), peak(end), bottom(end),
        i % 3 === 0 ? '#8eacaf' : '#6f939f');
    }
  };
  ridge(ne, sw, se);
  ridge(sw, ne, nw);
  // The perimeter scrims make the roof diagonal visible from either street. Their upright
  // mullions run to the diagonal cap, with the white slit continuing down the curtain wall.
  for (let i = 0; i < hundred.length; i++) {
    const a = hundred[i], b = hundred[(i + 1) % hundred.length];
    const tall = i % 2 === 1;
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    const lip = (t: number, y: number) => [a[0] + t * dx + .16 * dz / length, y, a[1] + t * dz - .16 * dx / length];
    const ceiling = (t: number) => h.hundredGlass + (h.hundredCrown - h.hundredGlass) * (tall ? 1 - t : t);
    const columns = low ? 12 : 22;
    const glass = i === 0 || i === 2 ? lights : body;
    for (let j = 0; j < columns; j++) {
      const start = j / columns, end = (j + 1) / columns, inset = .12 / columns;
      const y = h.hundredGlass;
      const t = start + inset;
      body.quad(lip(start, y), lip(start, ceiling(start)), lip(t, ceiling(t)), lip(t, y), '#7892a0');
      glass.quad(lip(t, y), lip(t, ceiling(t)), lip(end, ceiling(end)), lip(end, y),
        j % 3 === 0 ? '#7595a8' : '#5d8197');
    }
    if (i !== 0 && i !== 2) continue;
    const high = tall ? 0 : 1, lowEnd = 1 - high, inset = tall ? .008 : -.008;
    lights.quad(lip(high, h.hundredCrown), lip(high + inset, h.hundredCrown - .5),
      lip(lowEnd - inset, 58), lip(lowEnd, 58), '#8da4a7');
  }

  // 10 Terminus Place: a single garage plate. The roof garden occupies the exposed part of
  // the plate and the condominium's glazing continues down to the Piedmont entrance.
  const deck = [
    [8, -50.8], [33.5, -46.5], [33.5, 37.2], [29, 43.2], [-18.6, 43.2], [-23.6, 37.2],
    [-23.6, 11], [8, 11],
  ] satisfies P2[];
  prism(deck, -2.2, h.garage, '#a9a99e', '#87857a', { wall: surfaces.stucco() });
  for (let i = 0; i < 6; i++) {
    shell.facade(deck[i], deck[i + 1], 5, 40, 10, low ? 9 : 5, .78, .35, ['#536167', '#49565a'], 0);
  }
  prism(rect(16, -5, 24, 9), 41, 41.18, '#63898f', '#43848b');
  const pavilion = rect(10, 10, 24, 17);
  prism(pavilion, 41, 44.8, stone, '#c7c5bb', { wall: surfaces.stucco() });
  cladding(pavilion, 41, 44.5, 1, 'lobby');
  prism(rect(9, 9, 25, 18), 44.6, 45.2, '#c5beb1', roof);
  prism(residence, -1.2, h.garage, '#a8a79d', roof, { wall: surfaces.stucco() });
  cladding(residence, 1.4, 8, 1, 'lobby');
  shell.facade(residence[3], residence[0], 8, h.garage, 9, low ? 7 : 4, .63, .48, darkGlass, 0);
  prism(residence, h.garage, 101.8, '#9ba9ae', roof);
  cladding(residence, h.garage, 101.6, 19, 'home');
  prism(rect(-18, -42, 4, -23), 101.8, h.residence, '#a3a8a4', '#777f7e');
  // Recessed balcony stacks. Slab noses sit proud of the windows along Piedmont Road.
  for (let i = 0; i < 17; i += low ? 2 : 1) {
    const y = 42 + i * 3.3;
    for (const z of [-35, -16, 2]) {
      prism(rect(-25, z - 3.1, -23.55, z + 3.1), y, y + .2, '#b0b2a9', '#777e7b');
    }
  }

  // Terminus 200: the north glass wing is lower than the long, pale south cap.
  const t200Base = twoHundred;
  const northWing = rect(-21.6, -113.2, 41, -96);
  const southWing = rect(-21.6, -96, 41, -74.8);
  prism(t200Base, -2.5, 7, stone, '#8b999a', { wall: surfaces.stucco() });
  cladding(t200Base, -.2, 6.8, 1, 'lobby');
  prism(rect(-20, -75, 40, -70.8), 4.6, 5.2, '#b7bcb5', '#9ea9a6');
  prism(northWing, 7, h.twoHundredGlass, '#7f9ba7', '#64747d');
  prism(southWing, 7, 102, '#9eafb6', '#617584');
  for (const [i, wing] of [northWing, southWing].entries()) {
    for (const edge of i ? [1, 2, 3] : [0, 1, 3]) {
      shell.facade(wing[edge], wing[(edge + 1) % 4], 7, i ? 101.8 : h.twoHundredGlass,
        24, low ? 8 : 4, .90, .84, officeGlass, .065);
    }
  }
  const cap = rect(-15, -94, 35, -78.5);
  prism(cap, 102, h.twoHundredCrown, '#7c9cab', '#6e858c');
  shell.facade(cap[2], cap[3], 102, h.twoHundredCrown, 1, low ? 7 : 3, .88, .92, officeGlass, 0);
  return shell.finish('#f6d5a3', .48);
}
