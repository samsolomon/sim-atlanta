/**
 * The scenery's season, as pure day-of-year curves (docs/season-plan.md). Every element blends
 * over weeks, so no date switches the board. Dates are estimates (illustrative).
 */
export const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** 0 up to `from`, 1 from `to`, eased between. */
export const ramp = (doy: number, from: number, to: number) => smooth((doy - from) / (to - from));

/** A winter element: rises from `in0` to `in1` late in the year and falls from `out0` to `out1` early. */
const overNewYear = (doy: number, in0: number, in1: number, out0: number, out1: number) =>
  doy > 200 ? ramp(doy, in0, in1) : 1 - ramp(doy, out0, out1);

/** Cooler, flatter winter light: in from 15 November to 10 December, out from 15 February to 15 March. */
export const winterLight = (doy: number) => overNewYear(doy, 319, 344, 46, 74);

/** How grey-brown the trunks are: with leaf drop in November and until leaf-out ends in April. */
export const winterWood = (doy: number) => overNewYear(doy, 308, 345, 75, 119);

/** A tree's kind comes from its colour seed: pine below PINE_TOP, magnolia below MAGNOLIA_TOP. About
 * 21% evergreen; the Atlanta inventories put magnolia at 2–3% (docs/tree-species.md). */
export const PINE_TOP = .18, MAGNOLIA_TOP = .21;
/** A generic tree's kind from its colour seed (0 to 1). */
export const treeKind = (c: number) => (c < PINE_TOP ? 'pine' : c < MAGNOLIA_TOP ? 'magnolia' : 'deciduous');
