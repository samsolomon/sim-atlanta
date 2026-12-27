import { leafOffset } from '../trees/winter';
import { BLOOM_SHARE, crownBloom, SEASON_DAYS, treeKind } from './season';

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

// The live map's four fills, in their original overlap order. Keep its light
// and dark values across the green palettes. The tree seed still picks species.
const autumn = ['#5d7040', '#8d6a2f', '#8a4a2b', '#40603a'];
const summer = ['#566e43', '#737b48', '#465d38', '#395939'];
const spring = ['#74874e', '#929658', '#617845', '#4f7044'];
const BARE_OPACITY = .5;
export const FAR_CROWN_SHADES = autumn.length;

/** Use the original mapped index for the shade, and cellRandom(x, z) for c.
 * The caller always draws the entire source circle. Bare circles share one wash. */
export function farCrown(c: number, day: number, index: number) {
  const species = treeKind(c), slot = index % FAR_CROWN_SHADES;
  const local = day + leafOffset({ c });
  const evergreen = species !== 'deciduous';
  if (!evergreen && (local < 75 || local > 332))
    return { species, colour: '#875c5d', opacity: BARE_OPACITY, managed: false };
  if (evergreen && (day < 120 || day > 320))
    return { species, colour: '#40593c', opacity: 1, managed: true };
  if (day < 120 && (c * 131.7) % 1 < BLOOM_SHARE / 2 && crownBloom(day, (c * 61.7) % 1) > .5)
    return { species, colour: '#b4a68b', opacity: 1, managed: false };
  const palette = day >= 300 || local > 295 ? autumn : day < 135 || (day < 160 && local < 145) ? spring : summer;
  return { species, colour: palette[slot], opacity: 1, managed: false };
}
