/**
 * Grade decks (road kit, Sam's Sweet Auburn ramp, coordinator 2026-11-30): at-grade Connector ramps
 * drawn as a surface of their own, a deck at grade, instead of lanes painted on the ground texture.
 * Painted, the 5 m DEM was the road: where it stepped or tilted (the ramp on the cut wall), so did the
 * road, and no yield could level the ground under it. As a deck the ramp keeps its own level tread
 * (the bridge builder's, with no piers, and parapets only where it stands over 1 m above the ground),
 * the ground is carved just below its slab, cars ride its tread, and the lane lines draw on it.
 *
 * Phase 1: the Sweet Auburn cut site's ramps only. Phase 2 (the tilted ramps City-wide) waits on a budget.
 */
export const GRADE_DECK_IDS: ReadonlySet<number> = new Set([9235919, 28686579, 949978958]);

/** Whether a ribbon (by its OSM way id) draws as a grade deck. */
export const isGradeDeck = (r: { id: number }) => GRADE_DECK_IDS.has(r.id);
