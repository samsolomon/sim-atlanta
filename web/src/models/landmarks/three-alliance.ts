// @lab-models
import type { P2 } from '../../vignette/geom';
import { block, farBlock, glassPrism } from './glass-kit';
import { edges, faceAt, finishTower, lit, patch, span, towerShell, type Tower } from './tower-kit';

// Three Alliance Center, 3550 Lenox Road (2016, Mack Scogin Merrill Elam). A rectangular glass tower
// whose curtain wall has tilted panels scattered down every face. 68 x 38 m from the Overture
// footprint (c6794f10), turned 24 degrees. OpenStreetMap gives 122 m and 30 floors.
export const THREE_ALLIANCE_HEIGHT = 122;
const TURN = -24, ROOF = 118, BASE = 9;
const GLASS = '#a3bfd6', fold = '#e3edf4', reveal = '#1d3247', roof = '#9aa2a6', glow = GLASS;

/** Panels hinged on one upright edge and swung out, each leaving a dark slot beside it. */
function folds(t: Tower, face: [P2, P2], cols: number, rows: number, chance: number, low: boolean) {
  const floor = (ROOF - BASE) / rows, depth = .8;
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      const pick = t.random(), side = t.random() < .5;
      if (pick >= chance) continue;
      const hinge = (col + (side ? 0 : 1)) / cols, free = (col + (side ? 1 : 0)) / cols;
      const lo = BASE + floor * row + .15, hi = lo + floor - .3;
      const q = [faceAt(face, hinge, lo, .08), faceAt(face, hinge, hi, .08), faceAt(face, free, hi, depth), faceAt(face, free, lo, depth)];
      // Wound to face outwards whichever edge the hinge is on.
      if (side) t.body.quad(q[0], q[1], q[2], q[3], fold); else t.body.quad(q[3], q[2], q[1], q[0], fold);
      if (low) continue;
      const g = [faceAt(face, free, lo, depth), faceAt(face, free, hi, depth), faceAt(face, free, hi, .06), faceAt(face, free, lo, .06)];
      if (side) t.body.quad(g[0], g[1], g[2], g[3], reveal); else t.body.quad(g[3], g[2], g[1], g[0], reveal);
    }
  }
}

export function createThreeAlliance(low: boolean) {
  const plan = block(TURN, -34, -19, 34, 19);
  const t = towerShell('lab:three-alliance', 'Three Alliance Center', plan, 3550);
  // A recessed, glazed lobby under the tower, lit warm.
  const lobby = block(TURN, -30, -15, 30, 15);
  glassPrism(t, lobby, -.5, BASE, '#5d7488', roof, 3, 9);
  for (const face of edges(lobby)) patch(t, face, .03, .97, .4, 6.5, .1, '#66788a', true);
  glassPrism(t, plan, BASE, ROOF, GLASS, roof, 1.6, 3.8);
  // The glass screen that carries the walls above the roof, and the plant inside it.
  for (const face of edges(plan)) {
    t.body.quad(faceAt(face, 0, ROOF, 0), faceAt(face, 0, THREE_ALLIANCE_HEIGHT, 0), faceAt(face, 1, THREE_ALLIANCE_HEIGHT, 0), faceAt(face, 1, ROOF, 0), GLASS);
    patch(t, face, 0, 1, THREE_ALLIANCE_HEIGHT - .5, THREE_ALLIANCE_HEIGHT, .15, fold);
  }
  t.prism(block(TURN, -16, -6, 18, 7), ROOF, ROOF + 3, '#c8ced1', roof);
  for (const face of edges(plan)) {
    const cols = Math.round(span(face) / (low ? 3.2 : 2.6));
    folds(t, face, cols, 28, low ? .09 : .13, low);
    lit(t, face, BASE + 2, ROOF - 2, Math.round(span(face) / (low ? 6 : 3)), low ? 13 : 27, low ? .5 : .7, glow, low ? .07 : .09);
  }
  return finishTower(t, '#f1e6cf', .72);
}

export const threeAllianceFar = () => farBlock('Three Alliance Center', '#8ba3b8', 68, 38, THREE_ALLIANCE_HEIGHT, TURN);
