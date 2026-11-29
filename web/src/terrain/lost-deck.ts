/**
 * Lost decks: ground the bare-earth DEM dropped because the lidar classed it as building. The
 * precinct round Georgia International Plaza, Andrew Young International Blvd, the arena forecourt
 * and the stadium's east side stands on decks over the rail (Red Deck and the rest); the DEM drew it
 * 10-21 m low, at the floor under them. The fixture carries the 2018 lidar's surface for those
 * ground nodes (city/fixtures/lost-deck-downtown.json, made from the USGS EPT: the lowest dense
 * return per 5 m node, classes ground, building and bridge deck), and it replaces the DEM there
 * before anything reads the ground. Real open cuts (the NS freight cut, the trench between the GWCC
 * halls) and the ground under road and rail bridges keep the DEM.
 */
import type { GroundManifest } from './grid';
import fixture from '../city/fixtures/lost-deck-downtown.json';

type Deck = { version: 1; board: string; gridSha256: string; stepM: number; rows: [number, number, number[]][] };
const DECK = fixture as unknown as Deck;

/** Raise the lost-deck nodes in place (absolute NAVD88 dm, like the grid). Returns the bytes. */
export function lostDeckGround(manifest: GroundManifest, bytes: ArrayBuffer, deck: Deck = DECK) {
  if (deck.gridSha256 !== manifest.sha256 || deck.stepM !== manifest.stepM) return bytes;
  const data = new DataView(bytes), cols = manifest.cols, scale = manifest.scaleM;
  for (const [row, col, values] of deck.rows) {
    for (let k = 0; k < values.length; k++) {
      const at = (row * cols + col + k) * 2, dm = Math.round((values[k] / 10) / scale);
      if (data.getInt16(at, true) === manifest.noData) continue;
      data.setInt16(at, Math.max(dm, data.getInt16(at, true)), true);
    }
  }
  return bytes;
}

/** How many nodes the fixture raises (for checks). */
export const lostDeckNodes = DECK.rows.reduce((n, r) => n + r[2].length, 0);
