import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, chamfered, edges, faceAt, farTower, finishTower, lit, patch, rectangle, span, strips, towerShell, turned, type Tower,
} from './tower-kit';

// Park Avenue Condominiums, 750 Park Avenue (2000). Metres east and south of the centre of the
// OpenStreetMap outline (way 268512262), which sits turned about 33 degrees. 148 m is the published
// 486 ft to the crown; OpenStreetMap gives 132 m and 44 floors, taken as the main roof.
export const PARK_AVENUE_HEIGHT = 148;
const ROOF = 132, TURN = 33;
const cream = '#ece2d6', shade = '#d8cabb', glass = '#8ba6aa', rose = '#b8785c';
const SHAFT = turned(chamfered(31, 30, 6), TURN);

function crownPier(t: Tower, plan: P2[], top: number) {
  t.prism(plan, ROOF, top, cream, shade);
  bands(t, plan, top - .9, top, 2, .9, rose, .2);
}

export function createParkAvenue(low: boolean) {
  const t = towerShell('lab:park-avenue', 'Park Avenue Condominiums', SHAFT, 750);
  const { prism, body } = t;
  prism(SHAFT, -.5, ROOF, cream, shade);
  const faces = edges(SHAFT);
  const floor = 3.05;
  faces.forEach((face, i) => {
    const main = i % 2 === 0;
    const cols = main ? (low ? 4 : 8) : low ? 1 : 3;
    // Each long face is a glazed centre between two cream piers; the corners are all balcony.
    strips(t, face, 8, ROOF - 3, cols, main ? .44 : .5, glass);
    lit(t, face, 8, ROOF - 3, cols, low ? 20 : 40, main ? .48 : .52, glass, low ? .1 : .14);
    if (main) {
      patch(t, face, .47, .53, 8, ROOF, .25, cream);
      balconies(t, face, .02, .3, 10, ROOF - 3, low ? floor * 3 : floor, 1.3, cream, low ? 1.6 : 1.05);
      balconies(t, face, .7, .98, 10, ROOF - 3, low ? floor * 3 : floor, 1.3, cream, low ? 1.6 : 1.05);
    } else {
      balconies(t, face, 0, 1, 10, ROOF - 3, low ? floor * 3 : floor, 1.5, cream, low ? 1.8 : 1.15);
    }
  });
  bands(t, SHAFT, ROOF - 1.4, ROOF, 2, 1.4, rose, .2);

  // The crown: stepped cream piers, and a tall gabled centre carrying a round rose medallion.
  crownPier(t, turned(rectangle(-13, -13, -5, 13), TURN), 139);
  crownPier(t, turned(rectangle(5, -13, 13, 13), TURN), 137);
  const centre = turned(rectangle(-5, -8, 5, 14.6), TURN);
  crownPier(t, centre, 143);
  const front = [centre[2], centre[3]] as [P2, P2];
  const mid = (y: number, out = 0) => faceAt(front, .5, y, out);
  // A round head on the pylon, as deep as the pylon, with the medallion on its face.
  const segments = low ? 8 : 16, half = span(front) / 2;
  const back = [centre[0], centre[1]] as [P2, P2];
  const curve = (face: [P2, P2], k: number, out = 0) => {
    const a = Math.PI * (1 - k / segments);
    return faceAt(face, .5 + Math.cos(a) * .5, 143 + Math.sin(a) * (PARK_AVENUE_HEIGHT - 143), out);
  };
  for (let i = 0; i < segments; i++) {
    body.tri(mid(143), curve(front, i), curve(front, i + 1), cream);
    body.quad(curve(front, i), curve(back, segments - i), curve(back, segments - i - 1), curve(front, i + 1), rose);
    body.tri(faceAt(back, .5, 143), curve(back, i), curve(back, i + 1), cream);
  }
  const radius = Math.min(3.4, half * .7), centreY = 142.6;
  for (let i = 0; i < segments; i++) {
    const at = (k: number) => {
      const a = k / segments * Math.PI * 2;
      return faceAt(front, .5 + Math.cos(a) * radius / span(front), centreY + Math.sin(a) * radius, .35);
    };
    body.tri(mid(centreY, .35), at(i), at(i + 1), rose);
  }
  if (!low) for (const [x, z, top] of [[-12, 12, 144], [12, 12, 142], [-12, -12, 144], [12, -12, 142]]) {
    prism(turned(rectangle(x - .15, z - .15, x + .15, z + .15), TURN), 137, top, '#9a9690', '#9a9690');
  }

  // The arched porte-cochère in front of the entrance.
  const porch = turned(rectangle(-6, 15, 6, 23), TURN);
  const [, , far, near] = porch;
  const arch: [P2, P2] = [far, near];
  const steps = low ? 5 : 10;
  for (let i = 0; i < steps; i++) {
    const at = (k: number, scale: number) => {
      const a = Math.PI * (1 - k / steps);
      return faceAt(arch, .5 + .5 * scale * Math.cos(a), 5 + 6 * scale * Math.sin(a), 0);
    };
    body.quad(at(i, .74), at(i, 1), at(i + 1, 1), at(i + 1, .74), rose);
  }
  patch(t, arch, 0, .14, 0, 5, 0, cream);
  patch(t, arch, .86, 1, 0, 5, 0, cream);
  prism(porch, 6.4, 7, '#8b8f8d', '#6f7574');
  const door = faces[4];
  patch(t, door, .25, .75, .2, 5.6, .18, '#8a7a62', true);
  return finishTower(t, '#f5d9ac', .6);
}

export const parkAvenueFar = () => farTower('Park Avenue Condominiums', shade, 30, 29, ROOF);
