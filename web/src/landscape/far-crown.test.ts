import { afterEach, expect, it } from 'vitest';
import { farCrown } from './far-crown';
import { sceneryDay, seasonChoice, treeKind } from './season';
import { cellRandom } from '../vignette/geom';

afterEach(() => { seasonChoice.value = null; });

it('uses the mapped tree seed in every season and keeps 21% evergreen', () => {
  let green = 0;
  for (let i = 0; i < 1000; i++) {
    const c = (i + .5) / 1000;
    const winter = farCrown(c, 15);
    expect(winter.species).toBe(treeKind(c));
    if (winter.species === 'deciduous') expect(winter).toMatchObject({ scale: .35, colour: '#8a6a48' });
    else { green++; expect(winter).toEqual(farCrown(c, 195)); }
  }
  expect(green).toBe(210);
  const position = () => cellRandom(2855.5, -6498.5);
  expect(farCrown(position(), 93)).toEqual(farCrown(position(), 93));
});

it('tracks Auto between picked days, with staggered leaf-out and leaf drop', () => {
  const crown = (day: number) => farCrown(.5, sceneryDay(day));
  for (const [pick, day] of [['spring', 93], ['summer', 195], ['autumn', 312], ['winter', 15]] as const) {
    seasonChoice.value = pick;
    expect(crown(1)).toEqual(farCrown(.5, day));
  }
  seasonChoice.value = null;
  expect(crown(80).scale).toBeLessThan(crown(95).scale);
  expect(crown(95).scale).toBeLessThan(crown(105).scale);
  expect(crown(300).colour).not.toBe(crown(310).colour);
  expect(crown(330).scale).toBeGreaterThan(crown(340).scale);
});
