import { afterEach, expect, it } from 'vitest';
import { farCrown, farCrownDay } from './far-crown';
import { sceneryDay, seasonChoice, treeKind } from './season';
import { cellRandom } from '../vignette/geom';

afterEach(() => { seasonChoice.value = null; });

it('uses the mapped tree seed in every season and keeps 21% evergreen', () => {
  let green = 0;
  for (let i = 0; i < 1000; i++) {
    const c = (i + .5) / 1000;
    const winter = farCrown(c, 15, i);
    expect(winter.species).toBe(treeKind(c));
    if (winter.species === 'deciduous') expect(winter).toMatchObject({ opacity: .5, colour: '#875c5d' });
    else {
      green++;
      expect(winter).toMatchObject({ opacity: 1, managed: true });
      expect(winter.species).toBe(farCrown(c, 195, i).species);
    }
  }
  expect(green).toBe(210);
  const seed = cellRandom(0, 0);
  expect(farCrown(seed, 15, 0).opacity).toBe(.5);
  expect(farCrown(seed, 195, 0).opacity).toBe(1);
});

it('tracks Auto between picked days, with staggered leaf-out and leaf drop', () => {
  const crown = (day: number) => farCrown(.5, sceneryDay(day), 0);
  for (const [pick, day] of [['spring', 93], ['summer', 195], ['autumn', 312], ['winter', 15]] as const) {
    seasonChoice.value = pick;
    expect(farCrownDay(sceneryDay(1))).toBe(day);
    expect(crown(1)).toEqual(farCrown(.5, day, 0));
  }
  seasonChoice.value = null;
  const solid = (day: number) => Array.from({ length: 1000 }, (_, i) =>
    farCrown((i + .5) / 1000, day, i)).filter(mark => mark.opacity === 1).length;
  expect(solid(80)).toBeGreaterThan(solid(15));
  expect(solid(80)).toBeLessThan(solid(93));
  expect(solid(326)).toBeLessThan(solid(312));
  expect(solid(326)).toBeGreaterThan(solid(340));
});

it('keeps the live autumn passes and full summer and spring coverage', () => {
  const marks = (day: number) => Array.from({ length: 1000 }, (_, i) => farCrown((i + .5) / 1000, day, i));
  const live = ['#5d7040', '#8d6a2f', '#8a4a2b', '#40603a'];
  expect(marks(312).map(m => m.colour)).toEqual(Array.from({ length: 1000 }, (_, i) => live[i % 4]));
  expect(marks(93).concat(marks(195)).every(m => m.opacity === 1)).toBe(true);
  expect(new Set(marks(195).map(m => m.colour)).size).toBe(4);
  const blossom = marks(93).filter(m => m.colour === '#b4a68b');
  expect(blossom.length).toBeGreaterThan(0);
  expect(blossom.length).toBeLessThan(100);
});

it('limits Auto to ten changes including the wrap into a leap year', () => {
  const days = Array.from({ length: 366 }, (_, i) => farCrownDay(i + 1));
  expect([...new Set(days)]).toEqual([15, 80, 93, 111, 145, 195, 290, 312, 326, 340]);
  expect(days.filter((day, i) => day !== days[(i + 365) % 366])).toHaveLength(10);
  expect(farCrownDay(366)).toBe(farCrownDay(1));
});
