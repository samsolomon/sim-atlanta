/**
 * Open edges the road lint reports that are not open (docs/road-kit.md, `pnpm lint:roads`).
 *
 * The lint reads bare terrain beside a deck, not the bridge approach fill (bridge-approaches.ts), so a
 * deck edge that meets the fill flush looks like a drop. The MLK deck's south-west edge (x 545-560,
 * z 604-598 in scene metres) is one: the fill triangle shares the edge and sits 0.1 m below it. The
 * climbing ramp slab used to stand beside its middle three cells and hide them; once the ramp is paved
 * with the street (ramp-decks.ts, ONTO_STREET) they show as open. The rest of that edge (20 cells at
 * (541, 606) and (554, 601)) is in the ceilings already.
 *
 * Only these three cells are exempt, at the deck's height of -10.46 m. Seeing the fill in the lint
 * instead (road-lint `surfaceAt`) is a separate, board-wide change.
 */
export const APPROACH_FILL_BLIND_SPOT: readonly (readonly [number, number])[] = [[547, 604], [548, 603], [549, 603]];
const DECK_Y = -10.46;

/** `allowOpen` for roadLint: a tread cell of the lint's 1 m grid listed above, at the MLK deck's height. */
export const allowOpenOnApproachFill = (x: number, z: number, y: number) =>
  Math.abs(y - DECK_Y) < 0.1 && APPROACH_FILL_BLIND_SPOT.some(([i, j]) => Math.round(x) === i && Math.round(z) === j);
