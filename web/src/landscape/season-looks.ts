/**
 * Design round only (Sam, 13 December): season variants to compare, picked by
 * `?dev&seasonlook=lawn.b,trees.c`. Each key takes a, b or c; a key left out draws what main
 * draws. Production builds ignore the parameter.
 */
export type Pick = 'a' | 'b' | 'c';
export const LOOK_KEYS = ['lawn', 'trees', 'light', 'bloom', 'colour', 'canopy', 'haze', 'ever'] as const;
export type SeasonLooks = Partial<Record<typeof LOOK_KEYS[number], Pick>>;

export function parseSeasonLooks(query: URLSearchParams, dev: boolean): SeasonLooks {
  const out: SeasonLooks = {};
  if (!dev || !query.has('dev')) return out;
  for (const part of (query.get('seasonlook') ?? '').split(',')) {
    const [key, pick] = part.split('.') as [typeof LOOK_KEYS[number], Pick];
    if (LOOK_KEYS.includes(key) && ['a', 'b', 'c'].includes(pick)) out[key] = pick;
  }
  return out;
}

export const seasonLooks: SeasonLooks = import.meta.env.DEV && typeof location !== 'undefined'
  ? parseSeasonLooks(new URLSearchParams(location.search), true) : {};

/** Lawn variants: how far dormancy goes (0 is main) and the straw it goes to, linear light. */
export const LAWN = {
  a: { strength: .55, straw: [1.0, 1.03, .66] },
  b: { strength: 1, straw: [1.0, .92, .626] },
  c: { strength: 1.1, straw: [1.22, 1.02, .52] },
} as const;
export const BLOOM_SHARE = { a: .07, b: .18, c: .34 } as const;
export const BLOOM_COLOURS = {
  a: ['#f6f3e8', '#f6f3e8', '#f6f3e8', '#efe9d2', '#edc3cd'],
  b: ['#f6f3e8', '#f6f3e8', '#eaa3bd', '#c65d93', '#f0cbd3'],
  c: ['#eaa3bd', '#eaa3bd', '#c65d93', '#f0cbd3', '#f6f3e8'],
} as const;
export const AZALEA_COLOURS = ['#d9467c', '#e8789f', '#c8324f', '#f3efe6'] as const;
export const HAZE = { a: 0, b: .45, c: .58 } as const;
export const COOL_LIGHT = { a: 0, b: .5, c: 1 } as const;
/** Evergreen share: the seed below which a broadleaf draws as magnolia (pines are below 0.18). */
export const MAGNOLIA_TOP = { a: .26, b: .21, c: .21 } as const;
