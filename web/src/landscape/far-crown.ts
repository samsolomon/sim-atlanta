import { Color } from 'three';
import { leafOffset, leafOpen, leafShare } from '../trees/winter';
import { leafState } from '../vignette/time';
import { BLOOM_COLOURS, BLOOM_SHARE, crownBloom, DEEP_LEAVES, FRESH_LEAF, freshness, SEASON_DAYS, summerDepth, treeKind } from './season';

// Ten samples around the fast parts of the mapped leaf calendar. The four
// control days are fixed points, so Auto on a preset's date looks identical.
const samples = [
  [71, 80], [87, SEASON_DAYS.spring], [102, 111], [128, 145], [160, SEASON_DAYS.summer],
  [274, 290], [301, SEASON_DAYS.autumn], [319, 326], [333, 340], [349, SEASON_DAYS.winter],
] as const;
export function farCrownDay(day: number) {
  let sample: number = SEASON_DAYS.winter;
  for (const [start, value] of samples) {
    if (day < start) break;
    sample = value;
  }
  return sample;
}

// World's mapped broadleaf palette. Interpolate in linear light like seasonSteps.
const summer = ['#5f8f4e', '#6e9d55', '#4f7f45', '#7ea65f', '#5a8a58'].map(hex => new Color(hex));
const deep = DEEP_LEAVES.map(hex => new Color(hex));
const fall = ['#c43a26', '#8e2f3a', '#a8662f', '#e0b04a', '#d0782f'].map(hex => new Color(hex));
const fresh = new Color(FRESH_LEAF), brown = new Color('#8a6a48');
const flowers = BLOOM_COLOURS.map(hex => new Color(hex));

/** Illustrative footprint of a mapped crown. Pass cellRandom(worldX, worldZ), never the row index. */
export function farCrown(c: number, day: number) {
  const species = treeKind(c);
  if (species !== 'deciduous') return { species, colour: species === 'pine' ? '#355f3c' : '#2f5c3a', scale: 1 };
  const tree = { c };
  const state = leafState(day, leafOffset(tree));
  const cover = leafShare(tree, day, state.canopy) * leafOpen(tree, day);
  if (!cover) return { species, colour: '#8a6a48', scale: .35 };
  const shade = Math.floor(((c * 3.1) % 1) * summer.length);
  const colour = summer[shade].clone().lerp(deep[shade], summerDepth(day));
  const autumn = fall[Math.floor(((c * 7.3) % 1) * fall.length)];
  switch (state.stage) {
    case 'summer': colour.lerp(fresh, freshness(day)); break;
    case 'spring': colour.lerp(fresh, 1 - state.t * .35); break;
    case 'turning': colour.lerp(autumn, Math.min(1, state.t * 1.3)); break;
    case 'dropping': colour.copy(autumn).lerp(brown, state.t * .6); break;
    case 'bare': colour.copy(fresh); break;
  }
  if ((c * 131.7) % 1 < BLOOM_SHARE)
    colour.lerp(flowers[Math.floor(((c * 37.1) % 1) * flowers.length)], crownBloom(day, (c * 61.7) % 1));
  // Blend back to the exposed limbs as the last leaves go.
  colour.lerp(brown, Math.max(0, 1 - 3 * cover));
  return { species, colour: '#' + colour.getHexString(), scale: .35 + .65 * cover };
}
