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

/** Broadleaves that flower, and trees with an azalea at their foot. Which ones is illustrative
 * scatter: the canopy data has heights and crowns but no species. */
export const BLOOM_SHARE = .18;
/** White first, one pale blush: no hot pink (Sam, 13 December). */
export const BLOOM_COLOURS = ['#f6f3e8', '#f6f3e8', '#f6f3e8', '#efe9d2', '#ebd3d6'];
export const AZALEA_COLOURS = ['#f3efe6', '#f3efe6', '#efe9d2', '#e9cfd1'];
export const FRESH_LEAF = '#b6d872';

/** One flowering's strength, 0 to 1: opens over a week and fades over eight days. */
const flowering = (doy: number, opens: number) => ramp(doy, opens - 4, opens + 3) * (1 - ramp(doy, opens + 24, opens + 32));
/** `spread` 0 to 1 staggers trees: crowns open 16 to 31 March, azaleas 19 to 31 March. */
export const crownBloom = (doy: number, spread: number) => flowering(doy, 75 + 16 * spread);
export const azaleaBloom = (doy: number, spread: number) => flowering(doy, 78 + 12 * spread);

/** How much of the fresh new-leaf green a full crown still has: gone by early June. Held at the
 * value the leaf-out ends on, so no tree changes colour as it fills. */
export const freshness = (doy: number) => .65 * (1 - ramp(doy, 120, 160));

/** Deeper canopy greens: in over June, out before the leaves turn. */
export const summerDepth = (doy: number) => ramp(doy, 135, 175) * (1 - ramp(doy, 250, 290));
export const DEEP_LEAVES = ['#457a39', '#558743', '#386a33', '#63914a', '#417743'];

/** The warm summer haze grade: June to September, at its strength. A grade only: the weather state
 * and its wording never change. */
export const summerHaze = (doy: number) => .45 * ramp(doy, 145, 175) * (1 - ramp(doy, 245, 275));

/** How much of the haze the weather in effect leaves, 0 to 1: all of it under a clear or overcast
 * sky, none in rain, snow or fog, picked or reported. Thin visibility under those two skies reaches
 * fog 0.6 at most (core/weather.ts); fog weather starts at 0.8. */
export const hazeSky = (rain: number, snow: number, fog: number) =>
  (1 - ramp(Math.max(rain, snow), 0, .1)) * (1 - ramp(fog, .6, .8));

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = typeof SEASONS[number];
/** The day each chosen season is drawn at: 3 April, 14 July, 8 November, 15 January. */
export const SEASON_DAYS: Record<Season, number> = { spring: 93, summer: 195, autumn: 312, winter: 15 };
export const parseSeason = (v: string | null): Season | null => SEASONS.find(s => s === v) ?? null;

/** The visitor's pick (the season row, or ?season= on a link). null is Auto: the clock's date. */
export const seasonChoice: { value: Season | null } = {
  value: typeof location === 'undefined' ? null : parseSeason(new URLSearchParams(location.search).get('season')),
};

/** The day the scenery is dressed for. Only the scenery: the clock, sun and trains keep their own. */
export const sceneryDay = (clockDoy: number) => seasonChoice.value ? SEASON_DAYS[seasonChoice.value] : clockDoy;
