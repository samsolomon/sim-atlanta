import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, edges, farTower, finishTower, lit, patch, rectangle, span, strips, taper, towerShell, underSlope, type Tower,
} from './tower-kit';

// The Ritz-Carlton Residences, 3630 Peachtree (2010). Metres east and south of the centre of the
// OpenStreetMap outline (way 536724189). 143 m is the published 469 ft; the split between the
// office block and the residential shaft is scaled by eye from the photographs.
export const RITZ_HEIGHT = 143;
const PODIUM = 74;
/** Where the glass starts: the grey base is only a shopfront high. */
const STREET = 3;
/** The shaft's flat roof; the west and south walls carry on above it into the point. */
const ROOF = 133;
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
  prism(SITE, -.5, STREET, '#8d9797', '#77807f');
  prism(WING, STREET, PODIUM, glass, '#8c9696');
  for (const face of edges(WING).slice(1)) if (span(face) > 5) curtain(t, low, face, STREET, PODIUM, .2);
  // The office wing's floor lines are heavier than the residential shaft's.
  // Floor lines sit on the boundaries between rows of bays, so none cuts a lit bay in two.
  const wing = pitch(low, STREET, PODIUM), shaft = pitch(low, STREET, ROOF);
  bands(t, WING, STREET + wing, PODIUM - 2, wing, low ? .9 : .7, lineColour);
  bands(t, WING, PODIUM - 1.6, PODIUM, 2, 1.6, frame, .25);
  bands(t, SITE, STREET - .8, STREET, 2, .8, frame, .4);

  // Pool terrace on the wing's roof.
  prism(rectangle(-13, 17, 3, 25), PODIUM, PODIUM + .25, '#a8c3c6', '#3fa3b4');
  if (!low) for (const x of [-17, -11, 8, 12]) prism(rectangle(x, 7, x + 2.6, 10), PODIUM, PODIUM + 1.5, '#66795c', '#55704f');

  prism(SHAFT, STREET, ROOF, glass, '#6e7b80');
  for (const face of edges(SHAFT)) curtain(t, low, face, STREET, ROOF, .18);
  bands(t, SHAFT, STREET + shaft, ROOF - 1, shaft, .35, lineColour, .14);

  // Dark recessed balcony columns: the west face, the south face by the sharp corner, the north and east.
  const [north, east, south, west] = edges(SHAFT);
  for (const [face, a, b, lo, top] of [
    [west, .36, .62, 34, 126], [south, .66, .85, PODIUM + 2, 130], [east, .08, .3, 34, 130], [north, .72, .95, 34, 130],
  ] as const) {
    patch(t, face, a, b, lo, top, .2, dark);
    balconies(t, face, a, b, lo + 2, top, low ? 10.8 : 3.6, low ? .7 : 1.1, lineColour);
  }

  // The crown: the west and south walls run straight on up, with their window grid, to one sharp
  // south-west corner. A plain sloped back closes the point.
  const corner: P2 = [-21, 3], northEnd: P2 = [-21, -32], eastEnd: P2 = [-6, 3];
  const at = ([x, z]: P2, y: number) => [x, y, z];
  t.body.tri(at(corner, ROOF), at(northEnd, ROOF), at(corner, RITZ_HEIGHT), glass);
  t.body.tri(at(corner, ROOF), at(corner, RITZ_HEIGHT), at(eastEnd, ROOF), glass);
  t.body.tri(at(northEnd, ROOF), at(eastEnd, ROOF), at(corner, RITZ_HEIGHT), '#4d6f80');
  const ys = Array.from({ length: 4 }, (_, i) => STREET + shaft * Math.ceil((ROOF - STREET - .5) / shaft + i));
  const lines = { ys, thick: .35, color: lineColour, out: .14 };
  // Each wall repeats the bays of the curtain below it.
  const bays = (face: [P2, P2]) => {
    const count = Math.max(1, Math.round(Math.max(2, Math.round(span(face) / (low ? 7 : 3.2))) / 2));
    return Array.from({ length: count }, (_, i): [number, number] => [(i + .25) / count, (i + .75) / count]);
  };
  underSlope(t, west, ROOF - .2, RITZ_HEIGHT, ROOF, lines, { spans: bays(west), color: '#739eb0', out: .04 });
  // The south wall's point is only its western part, from the corner back to x = -6.
  const upper: [P2, P2] = [eastEnd, corner];
  const share = (s: number) => (s - (1 - span(upper) / span(south))) / (span(upper) / span(south));
  underSlope(t, upper, ROOF - .2, ROOF, RITZ_HEIGHT, lines, {
    spans: bays(south).map(([a, b]) => [Math.max(0, share(a)), Math.min(1, share(b))] as [number, number]).filter(([a, b]) => b > a),
    color: '#739eb0', out: .04,
  });
  taper(t, rectangle(-1, -30, 17, -4), rectangle(-1, -30, 17, -4), ROOF, 137, frame, '#4d565a');
  return finishTower(t, '#f6dcb4', .55);
}

export const ritzResidencesFar = () => farTower('The Ritz-Carlton Residences Buckhead', glass, 34, 36, RITZ_HEIGHT);
