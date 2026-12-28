import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, edges, farTower, finishTower, lit, patch, rectangle, span, strips, taper, towerShell, type Tower,
} from './tower-kit';

// The Ritz-Carlton Residences, 3630 Peachtree (2010). Metres east and south of the centre of the
// OpenStreetMap outline (way 536724189). 143 m is the published 469 ft; the split between the
// office block and the residential shaft is scaled by eye from the photographs.
export const RITZ_HEIGHT = 143;
const PODIUM = 74;
const glass = '#7eaabb', dark = '#3d5764', lineColour = '#c3d0d2', frame = '#59656b';
const SITE: P2[] = [[-21, -32], [18, -32], [18, 31], [13.5, 34.5], [-22, 42], [-20, 24.5], [-21, 24.5]];
/** The residential shaft runs to the ground; the office wing stands against its south side. */
const SHAFT = rectangle(-21, -32, 18, 3);
const WING: P2[] = [[-20, 3], [17, 3], [17, 31], [13.5, 34.5], [-20, 39]];

/** Rows of lit bays between lo and hi: one a floor on High, one for two floors on Low. */
function pitch(low: boolean, lo: number, hi: number) {
  const floors = Math.round((hi - lo) / 3.6);
  return (hi - lo) / (low ? Math.round(floors / 2) : floors);
}

function curtain(t: Tower, low: boolean, face: [P2, P2], lo: number, hi: number, occupancy: number) {
  const cols = Math.max(2, Math.round(span(face) / (low ? 7 : 3.2)));
  // Alternate bays reflect darker, which keeps a plain glass wall from reading as one block.
  strips(t, face, lo + .2, hi - .2, Math.max(1, Math.round(cols / 2)), .5, '#739eb0', .04);
  lit(t, face, lo, hi, cols, Math.round((hi - lo) / pitch(low, lo, hi)), .8, '#668fa4', occupancy);
}

export function createRitzResidences(low: boolean) {
  const t = towerShell('lab:ritz-residences', 'The Ritz-Carlton Residences Buckhead', SITE, 3630);
  const { prism } = t;
  prism(SITE, -.5, 9, '#8d9797', '#77807f');
  prism(WING, 9, PODIUM, glass, '#8c9696');
  for (const face of edges(WING).slice(1)) if (span(face) > 5) curtain(t, low, face, 9, PODIUM, .2);
  // The office wing's floor lines are heavier than the residential shaft's.
  // Floor lines sit on the boundaries between rows of bays, so none cuts a lit bay in two.
  const wing = pitch(low, 9, PODIUM), shaft = pitch(low, 9, 130);
  bands(t, WING, 9 + wing, PODIUM - 2, wing, low ? .9 : .7, lineColour);
  bands(t, WING, PODIUM - 1.6, PODIUM, 2, 1.6, frame, .25);
  bands(t, SITE, 7.6, 9, 2, 1.4, frame, .4);

  // Pool terrace on the wing's roof.
  prism(rectangle(-13, 17, 3, 25), PODIUM, PODIUM + .25, '#a8c3c6', '#3fa3b4');
  if (!low) for (const x of [-17, -11, 8, 12]) prism(rectangle(x, 7, x + 2.6, 10), PODIUM, PODIUM + 1.5, '#66795c', '#55704f');

  prism(SHAFT, 9, 131, glass, '#6e7b80');
  for (const face of edges(SHAFT)) curtain(t, low, face, 9, 130, .18);
  bands(t, SHAFT, 9 + shaft, 128, shaft, .35, lineColour, .14);

  // Dark recessed balcony stacks: one up the west face, one up the north-east corner.
  const [north, east, , west] = edges(SHAFT);
  for (const [face, a, b, top] of [[west, .36, .62, 126], [east, .08, .3, 130], [north, .72, .95, 130]] as const) {
    patch(t, face, a, b, 34, top, .2, dark);
    balconies(t, face, a, b, 36, top, low ? 10.8 : 3.6, low ? .7 : 1.1, lineColour);
  }

  // The crown is a glass screen rising to a sharp south-west corner above a lower, darker frame.
  const blade: P2[] = [[-21, -32], [-4, -32], [-4, 3], [-21, 3]];
  const bladeTops = [132, 131.5, 133, RITZ_HEIGHT];
  for (let i = 0; i < blade.length; i++) {
    const j = (i + 1) % blade.length;
    t.body.quad([blade[i][0], 131, blade[i][1]], [blade[i][0], bladeTops[i], blade[i][1]],
      [blade[j][0], bladeTops[j], blade[j][1]], [blade[j][0], 131, blade[j][1]], '#8ab6c6');
  }
  taper(t, rectangle(-1, -30, 17, -4), rectangle(-1, -30, 17, -4), 131, 136, frame, '#4d565a');
  bands(t, SHAFT, 129.6, 131, 2, 1.4, frame, .2);
  return finishTower(t, '#f6dcb4', .55);
}

export const ritzResidencesFar = () => farTower('The Ritz-Carlton Residences Buckhead', glass, 34, 36, RITZ_HEIGHT);
