import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import type { P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

// East and south metres from City (2124, -10350), with the Peachtree entrance at 305.2 m NAVD88.
export const SOVEREIGN_HEIGHT = 193.6;
const CLUB = 104;
const UPPER_EAVE = 180;
const westMouth: [P2, P2] = [[-24.7, -11.6], [-9, -29.8]];
const retreatWestGlass = ([x, z]: P2): P2 => [x + 1.9, z + 1.65];
const westGlass = [retreatWestGlass(westMouth[0]), retreatWestGlass(westMouth[1])] as const;
const office: P2[] = [
  [1, -38], [24, -24], [33, -18], [34, -10], [30, -1], [18, 6], [7, 8],
  [7, 23], [3, 31], [-6, 34], [-18, 31], [-32, 24], [-25, 1], [-29, -6], [-23, -14],
];
const residence: P2[] = [
  [0, -35], [13, -30], [24, -22], [30, -16], [31, -10], [27, -4], [21, 1],
  [13, 5], [4, 8], [-6, 8], [-16, 5], [-24, 0], [-28, -6], [-23, -14], [-12, -28],
];
// The deeper curved projection at the north is the street-level pavilion.
const pavilion: P2[] = [
  [10, -50], [20, -44], [26, -37], [29, -30], [27, -24], [22, -22],
  [15, -24], [8, -29], [1, -37], [5, -44],
];
const rect = (x0: number, z0: number, x1: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const at = ([x, z]: P2, y: number) => [x, y, z];
const slab = '#b2b6b1';
const baseGlass = ['#42677a', '#4e7185', '#54778a'];
const residenceGlass = ['#425f71', '#4f7187', '#5d7d91'];

export function createSovereign(low: boolean) {
  const site: VBuilding = { id: 'lab:sovereign', h: null, floors: null, rings: [office] };
  const shell = localLandmarkShell([site], site, '3344 Peachtree', [0, 0], [1, 0], [], 0, 0)!;
  const { body, prism, facade } = shell;
  const stucco = { wall: surfaces.stucco() };

  // A raised curtain wall leaves room for the ground-floor recess and the motor-court canopy.
  const lobby: P2[] = [
    [1, -33], [23, -21], [29, -15], [30, -10], [27, -3], [16, 3], [4, 5],
    [4, 22], [0, 28], [-7, 30], [-17, 27], [-28, 22], [-22, 0], [-25, -6], [-20, -13],
  ];
  prism(lobby, -1.3, 9.5, '#adb0a5', '#697c7c', stucco);
  for (let i = 0; i < lobby.length; i++) {
    facade(lobby[i], lobby[(i + 1) % lobby.length], .5, 8.7, 1, 3.7, .87, .94, baseGlass, i >= 10 ? .65 : .4);
  }
  for (const [x, z] of [[-28, -6], [-22, -14], [-24, 0], [-26, 9], [-28, 16], [-30, 23], [-20, 29]]) {
    prism(rect(x, z, x + .9, z + .9), -.6, 9.4, '#b8b3a3', slab, stucco);
  }
  const porch: P2[] = [[-34, 13], [-27, 16], [-30, 24], [-36, 22]];
  prism(porch, 4.3, 5.05, '#b8b4a4', '#858d8c');

  // At street level the oval volumes below the office wing step down towards Peachtree.
  const pavilionBase = pavilion.map(([x, z]): P2 => [x * 1.04, -36 + (z + 36) * 1.08]);
  prism(pavilionBase, -.5, 11, '#a2a9a5', '#858f8c', stucco);
  prism(pavilion, 11, 18, '#a7b7b6', '#b2bab5');
  for (let i = 0; i < pavilion.length; i++) {
    const j = (i + 1) % pavilion.length;
    facade(pavilionBase[i], pavilionBase[j], 1, 10.8, 2, 4, .85, .8, baseGlass, .45);
    facade(pavilion[i], pavilion[j], 11.3, 17.6, 2, 4, .85, .83, baseGlass, .18);
  }
  prism(pavilionBase, 4.1, 4.75, '#826155', '#a07159');
  prism(pavilion, 17.7, 18.35, '#aab4af', '#c9cebf');

  // The lower glazed wing fills the Peachtree bend. Its south shoulder ends at the club terrace.
  prism(office, 9.5, CLUB, '#95a7ad', '#6f7d80');
  for (let i = 0; i < office.length; i++) {
    const a = office[i], b = office[(i + 1) % office.length];
    const palette = i < 7 ? baseGlass : ['#608091', '#527689', '#57798c'];
    facade(a, b, 10.4, CLUB - 1.1, 22, low ? 6.5 : 3.4, .975, .78, palette, i >= 6 && i <= 12 ? .24 : .15);
  }
  const clubScreen: P2[] = [[-29, 22], [-20, 26], [-17, 23], [-26, 19]];
  prism(clubScreen, CLUB, CLUB + 2.2, '#779294', '#9ba9a2');
  facade(clubScreen[0], clubScreen[1], CLUB + .2, CLUB + 2, 1, 3, .83, .83, baseGlass, 1);
  prism(rect(-7, 17, 2, 25), CLUB, CLUB + .16, '#789393', '#518d9c');
  prism(rect(-22, 15, -9, 18), CLUB, CLUB + .24, '#88917d', '#5e775c');
  for (const [x, z] of [[-20, 25], [-17, 27], [-13, 28]]) {
    prism(rect(x, z, x + 2.1, z + 1.2), CLUB, CLUB + .8, '#8b9083', '#657b61');
  }

  // The shoulder's pale guard and small planted silhouettes are visible above the ribbon glass.
  const terraceRim = office.slice(7, 12);
  for (let i = 0; i < terraceRim.length - 1; i++) {
    const a = terraceRim[i], b = terraceRim[i + 1];
    body.quad(at(a, CLUB), at(a, CLUB + .8), at(b, CLUB + .8), at(b, CLUB), '#a2b2b3');
  }
  for (const [x, z, height] of [[-18.5, 24.6, 2.8], [-14.6, 27.4, 3.5], [-11, 28.2, 2.6], [-5.1, 28.5, 3.2]]) {
    const trunk = rect(x - .13, z - .13, x + .13, z + .13);
    prism(trunk, CLUB, CLUB + 1.55, '#6a7163', '#6a7163');
    const crown = rect(x - .8, z - .8, x + .8, z + .8);
    for (let i = 0; i < crown.length; i++) {
      body.tri(at(crown[i], CLUB + 1.2), [x, CLUB + height, z],
        at(crown[(i + 1) % crown.length], CLUB + 1.2), i % 2 ? '#687f6b' : '#526d60');
    }
  }

  // The northwest gallery is a deep dark slot in the wing. Its back is glazed and the
  // horizontal balcony slabs read as bars within the opening, with clear glass piers outside.
  const upper = [...residence.slice(0, 13), westMouth[0], ...westGlass, westMouth[1]];
  prism(upper, CLUB, UPPER_EAVE, '#718d9d', '#617984');
  for (let i = 0; i < upper.length; i++) {
    if (i >= 13 && i <= 15) continue; // Opening returns and back are finished separately below.
    facade(upper[i], upper[(i + 1) % upper.length], CLUB + .7, UPPER_EAVE,
      19, low ? 5.5 : 3, i >= 4 && i < 12 ? .86 : .94, .91, residenceGlass, i === 0 ? .08 : .14);
  }
  const [mouthA, mouthB] = westMouth;
  const [glassA, glassB] = westGlass;
  const galleryPaint = ([x, z]: P2): P2 => [x - .015, z - .012];
  for (const [a, b] of [[mouthA, glassA], [glassA, glassB], [glassB, mouthB]]) {
    const left = galleryPaint(a), right = galleryPaint(b);
    body.quad(at(left, CLUB + .1), at(left, UPPER_EAVE - .1), at(right, UPPER_EAVE - .1), at(right, CLUB + .1), '#304958');
  }
  facade(glassA, glassB, CLUB + 1, UPPER_EAVE - .8, 19, low ? 7 : 4, .88, .64,
    ['#4c6c83', '#56798c', '#466578'], .16);
  const gallerySlab = [mouthA, mouthB, glassB, glassA];
  for (let floor = 0; floor < 19; floor++) {
    const y = CLUB + 1.4 + 3.92 * floor;
    prism(gallerySlab, y, y + .26, '#607783', '#506774');
  }
  // Spandrel above the recessed gallery and the split, upswept outer glass screen.
  body.quad(at(mouthA, 177.9), at(mouthA, UPPER_EAVE), at(mouthB, UPPER_EAVE), at(mouthB, 177.9), '#688695');
  const northCap = [residence[12], mouthA, mouthB, residence[0], residence[1]];
  const northCapHeights = [191.7, 191.5, 189, 186.8, 185.5];
  for (let i = 0; i < northCap.length - 1; i++) {
    body.quad(at(northCap[i], UPPER_EAVE), at(northCap[i], northCapHeights[i]),
      at(northCap[i + 1], northCapHeights[i + 1]), at(northCap[i + 1], UPPER_EAVE), '#6b8b9e');
  }

  const balconyEdge = residence.slice(3, 13);
  const innerEdge = [...balconyEdge].reverse();
  for (let floor = 0; floor < 19; floor++) {
    const y = CLUB + 2 + floor * 3.88;
    const outer = balconyEdge.map(([x, z]): P2 => [x + x * .045, z + 1.8 + floor * .025]);
    prism([...outer, ...innerEdge], y, y + .24, slab, '#788990');
    if (!low) {
      for (let i = 0; i < outer.length - 1; i++) {
        body.quad(at(outer[i], y + .24), at(outer[i], y + 1.05),
          at(outer[i + 1], y + 1.05), at(outer[i + 1], y + .24), '#617e89');
      }
    }
  }
  // Two vertical panels rise either side of the balcony stack. The leading concrete blade
  // curves into the taller screen; the other ends below it at the mechanical floor.
  const blades: P2[][] = [
    [[-26, 1], [-17, 5.1], [-15, 6.2], [-17, 6.8], [-25, 3.4], [-28, 1.3]],
    [[27, -17.9], [30, -17.9], [33, -10], [31.2, -6], [29.7, -7.4], [31, -10.3]],
  ];
  prism(blades[0], CLUB - 1.2, 185.2, '#8fa2a9', '#82949b', stucco);
  prism(blades[1], CLUB - .7, 191.8, '#a1b3b8', '#9babae', stucco);

  prism(rect(-10, -24, 11, -7), UPPER_EAVE, 185, '#79898e', '#5b6a73');
  const crown = residence.slice(2, 12);
  const heights = [190.5, SOVEREIGN_HEIGHT, 192.2, 191.3, 190.9, 190.2, 189.4, 188.6, 188, 187.2];
  for (let i = 0; i < crown.length - 1; i++) {
    const a = crown[i], b = crown[i + 1], upperA = heights[i], upperB = heights[i + 1];
    body.quad(at(a, UPPER_EAVE), at(a, upperA), at(b, upperB), at(b, UPPER_EAVE), '#688a9d');
    const rib = ([x, z]: P2): P2 => [x * 1.007, z + .055];
    const r = rib(a), s = rib(b);
    body.quad(at(r, upperA - .27), at(r, upperA), at(s, upperB), at(s, upperB - .27), '#a3b8bd');
  }
  return shell.finish('#f6d9b7', .36);
}
