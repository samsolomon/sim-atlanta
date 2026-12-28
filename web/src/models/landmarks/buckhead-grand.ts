import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, edges, faceAt, farTower, finishTower, lit, patch, span, strips, towerShell, type Tower,
} from './tower-kit';

// Buckhead Grand, 3338 Peachtree (2004). Metres east and south of the centre of the OpenStreetMap
// outline (way 536715884). 138 m is the published 451 ft, to the tip of the open steel frame.
export const BUCKHEAD_GRAND_HEIGHT = 138;
const glass = '#649bae', line = '#c9d6d8', deep = '#487890', steel = '#e6e8e6';
/** A bowed north front and a straighter south-west back, simplified from the outline. */
const PLAN: P2[] = [
  [-22, -11], [-17, -18], [-9, -22], [0, -23], [9, -21], [17, -16], [22, -8], [26, 3],
  [1, 18], [-7, 12], [-16, 4],
];
const EAVE = 110;
/**
 * Roof height at a plan point. The aerial photographs show a symmetric point from the front and one
 * long fall from the side, so the apex stands over the middle of the bow.
 */
const roofAt = ([x, z]: P2) => EAVE + 17 * Math.max(0, 1 - Math.abs(x) / 25) * Math.max(.15, Math.min(1, (16 - z) / 39));
const APEX: P2 = [0, -23];

function glazed(t: Tower, low: boolean) {
  for (const face of edges(PLAN)) {
    const wide = Math.max(1, Math.round(span(face) / (low ? 9 : 3.3)));
    strips(t, face, 6, EAVE - 1, wide, low ? .3 : .42, deep);
    lit(t, face, 6, EAVE - 1, Math.max(1, Math.round(span(face) / (low ? 5 : 3.3))), low ? 15 : 30, .78, low ? glass : deep, low ? .09 : .11);
  }
  bands(t, PLAN, 9.4, EAVE - 2, low ? 10.2 : 3.4, low ? .5 : .38, line, .1);
}

export function createBuckheadGrand(low: boolean) {
  const t = towerShell('lab:buckhead-grand', 'Buckhead Grand', PLAN, 3338);
  const { prism, body, lights } = t;
  prism(PLAN, -.5, 6, '#b9bdb8', '#9aa09d');
  prism(PLAN, 6, EAVE, glass, '#64808b');
  glazed(t, low);

  // The pointed cap: glass walls up to the pitched roof, fanned from the apex.
  const top = (p: P2) => [p[0], roofAt(p), p[1]];
  for (const [a, b] of edges(PLAN)) body.quad([a[0], EAVE, a[1]], top(a), top(b), [b[0], EAVE, b[1]], glass);
  for (const [a, b] of edges(PLAN)) if (a !== PLAN[3] && b !== PLAN[3]) body.tri(top(APEX), top(b), top(a), '#4f8a9e');

  // The open steel frame stands over the apex: two front legs and a back strut to one tip.
  const tip = [0, BUCKHEAD_GRAND_HEIGHT, -18];
  const feet: P2[] = [[-9, -22], [9, -21], [0, -5]];
  const beam = (a: number[], b: number[], width: number) => {
    lights.quad([a[0] - width / 2, a[1], a[2]], [b[0] - width / 2, b[1], b[2]], [b[0] + width / 2, b[1], b[2]], [a[0] + width / 2, a[1], a[2]], '#eef0ea');
    lights.quad([a[0], a[1], a[2] - width / 2], [b[0], b[1], b[2] - width / 2], [b[0], b[1], b[2] + width / 2], [a[0], a[1], a[2] + width / 2], steel);
  };
  for (const foot of feet) beam(top(foot), tip, 1.5);
  const brace = (p: P2, k: number) => top(p).map((v, i) => v + (tip[i] - v) * k);
  for (const k of low ? [.4] : [.3, .62]) {
    beam(brace(feet[0], k), brace(feet[1], k), 1.6);
    if (!low) beam(brace(feet[0], k), brace(feet[2], k), 1.2);
  }
  // The white light line along the roof edge, which the night photograph shows.
  for (const [p, q] of edges(PLAN)) {
    const a = top(p), b = top(q);
    lights.quad([a[0], a[1] + .1, a[2]], [a[0], a[1] + 1, a[2]], [b[0], b[1] + 1, b[2]], [b[0], b[1] + .1, b[2]], '#d9dede');
  }

  // Balcony stacks climb both ends of the bow.
  const faces = edges(PLAN);
  for (const i of [0, 6]) balconies(t, faces[i], .1, .9, 9.4, EAVE - 3, low ? 10.2 : 3.4, 1.3, line);
  patch(t, faces[3], .1, .9, .2, 4.8, .2, '#7d766a', true);
  if (!low) for (const s of [.15, .85]) {
    body.quad(faceAt(faces[3], s - .03, 0, 3), faceAt(faces[3], s - .03, 5.6, 3), faceAt(faces[3], s + .03, 5.6, 3), faceAt(faces[3], s + .03, 0, 3), steel);
  }
  return finishTower(t, '#f1e4c8', .6);
}

export const buckheadGrandFar = () => farTower('Buckhead Grand', glass, 44, 34, 120);
