import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import type { VBuilding } from '../../vignette/world';
import { rng, type P2 } from '../../vignette/geom';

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
  hundredDiagonalToe: 68,
  twoHundredGlass: 97.3,
  twoHundredCrown: 111.8,
  residence: 108,
  garage: 41,
};

const officeGlass = ['#526f82', '#5a788b', '#638197', '#577589'];
const darkGlass = ['#375869', '#406477', '#496c7e'];
const stone = '#a99f8c';
const roof = '#757a79';

/** The occupied triangular wings sit upright beside the sloped mechanical screens. */
function drawHundredCrown(shell: NonNullable<ReturnType<typeof localLandmarkShell>>, low: boolean) {
  const { body, lights, prism, facade } = shell;
  const ring = TERMINUS_PLANS.hundred;
  const { hundredDiagonalToe: toe, hundredCrown: crest, hundredGlass: boxRoof } = TERMINUS_LEVELS;
  const at = ([x, z]: P2, y: number) => [x, y, z];
  const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const random = rng(100);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const aHigh = i % 2 === 1;
    const high = aHigh ? a : b;
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const face = (t: number, y: number, offset: number) => {
      const [x, z] = mix(a, b, t);
      return [x + offset * (b[1] - a[1]) / span, y, z - offset * (b[0] - a[0]) / span];
    };
    const head = (t: number) => toe + (crest - toe) * (aHigh ? 1 - t : t);
    body.tri(at(a, toe), at(high, crest), at(b, toe), '#a1b2bb');

    // Keep the same horizontal floor and mullion rhythm as the curtain wall below the toe.
    const bays = Math.round(span / (low ? 7.5 : 4));
    const rows = 19;
    const pitch = (crest - toe) / rows;
    for (let row = 0; row < rows; row++) {
      const sill = toe + (row + .03) * pitch;
      const top = sill + .94 * pitch;
      const tSill = (sill - toe) / (crest - toe);
      for (let bay = 0; bay < bays; bay++) {
        const l = Math.max((bay + .045) / bays, aHigh ? 0 : tSill);
        const r = Math.min((bay + .955) / bays, aHigh ? 1 - tSill : 1);
        if (l >= r) continue;
        const glass = random() < .05 ? lights : body;
        const color = officeGlass[Math.floor(random() * officeGlass.length)];
        const upperL = Math.min(top, head(l));
        const upperR = Math.min(top, head(r));
        if (upperL > sill + 1e-6 && upperR > sill + 1e-6) {
          glass.quad(face(l, sill, .07), face(l, upperL, .07), face(r, upperR, .07), face(r, sill, .07), color);
        } else if (upperL > sill + 1e-6) {
          glass.tri(face(l, sill, .07), face(l, upperL, .07), face(r, sill, .07), color);
        } else if (upperR > sill + 1e-6) {
          glass.tri(face(l, sill, .07), face(r, upperR, .07), face(r, sill, .07), color);
        }
      }
    }

    // The sloping frame is 1.45 m across the wall. The high corner clips the upper end.
    const lower = aHigh ? 1 : 0;
    const trim = 1.45 / span;
    const inner = lower + (aHigh ? -trim : trim);
    const summit = face(1 - lower, crest, .18);
    const belowSummit = face(1 - lower, crest - trim * (crest - toe), .18);
    const tip = face(lower, toe, .18);
    const innerTip = face(inner, toe, .18);
    if (aHigh) lights.quad(summit, belowSummit, innerTip, tip, '#c1c7c5');
    else lights.quad(summit, tip, innerTip, belowSummit, '#c1c7c5');
  }

  for (const [left, right, corner] of [[ring[1], ring[3], ring[2]], [ring[3], ring[1], ring[0]]]) {
    // Parallel frit bars cross the leaning plane and are clipped by the two diagonal edges.
    // The inset box covers the middle of the screen in the street view, leaving the lit V.
    const strips = low ? 16 : 32;
    const ridge = (t: number) => at(mix(left, right, t), crest);
    const edge = (t: number) => {
      const end = t <= .5 ? left : right;
      const fraction = 2 * Math.min(t, 1 - t);
      return at(mix(end, corner, fraction), crest + (toe - crest) * fraction);
    };
    const panel = (mesh: typeof body, t: number, end: number, color: string) => {
      if (t === 0) mesh.tri(ridge(t), ridge(end), edge(end), color);
      else if (end === 1) mesh.tri(edge(t), ridge(t), ridge(end), color);
      else mesh.quad(edge(t), ridge(t), ridge(end), edge(end), color);
    };
    for (let i = 0; i < strips; i++) {
      const t = i / strips, seam = (i + .12) / strips, next = (i + 1) / strips;
      panel(body, t, seam, '#77919b');
      panel(lights, seam, next, i % 3 === 0 ? '#8ea7af' : '#7895a2');
    }
  }

  const inset: P2[] = [[3, 89], [27.2, 89], [29, 92], [29, 112.8], [26, 115.5], [3, 115.5]];
  for (const box of [inset, inset.map(([x, z]): P2 => [11 - x, 184 - z])]) {
    const band = boxRoof - 4.6;
    prism(box, toe - .05, boxRoof, '#708b9c', '#72858b');
    for (let i = 0; i < box.length; i++) {
      const a = box[i], b = box[(i + 1) % box.length];
      facade(a, b, toe + .3, band, 10, low ? 8.5 : 6.5, .94, .83, officeGlass, 0);
      facade(a, b, band, boxRoof - .12, 1, low ? 8.5 : 4, .94, .82, ['#849da7'], 1);
    }
  }
}

export function createTerminus(low: boolean) {
  const site: VBuilding = { id: 'lab:terminus', rings: [rect(-27, -116, 44, 119)], h: null, floors: null };
  const shell = localLandmarkShell([site], site, 'Terminus', [0, 0], [1, 0], [], 0, 0)!;
  const { prism } = shell;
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
  prism(hundred, 8, h.hundredDiagonalToe, '#a1b2bb', '#425b67');
  cladding(hundred, 8, h.hundredDiagonalToe, 15, 'office');
  drawHundredCrown(shell, low);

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
