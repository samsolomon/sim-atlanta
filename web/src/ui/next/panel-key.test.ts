import { expect, it } from 'vitest';
import { trainRows } from './panel';

it('explains solid and outlined trains without claiming more than the Map shows', () => {
  const rows = trainRows();
  expect(rows).toContain('Trains on the Map'); // City view uses outlines for trains under ground
  expect(rows).toContain('Solid: live feed');
  expect(rows).not.toContain('live position'); // a live train is placed between reports
  expect(rows).toContain('MARTA rail only');
  for (const text of ['Outlined: timetable', 'streetcar', 'Crescent', 'changed clock', 'inferred']) expect(rows).toContain(text);
});
