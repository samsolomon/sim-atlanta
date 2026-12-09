import { expect, it, vi } from 'vitest';
import { Builder } from '../vignette/geom';
import { drawOfficeFacade } from './ponce-725-office';

it('laps the office piers and adjoining spandrels across their ink-visible seams', () => {
  const body = new Builder();
  const faces = vi.spyOn(body, 'quad');
  drawOfficeFacade(body, new Builder(), [[0,0],[30,0],[30,12],[0,12]], 0, 40);

  // Read the flat outer faces. The sill and jamb returns have depth.
  const facesAt = (left: number, right: number) => faces.mock.calls
    .filter(([a,b,c,d]) => a[0] === left && b[0] === right && [a,b,c,d].every(v => v[2] === 0))
    .map(([a,,c]) => ({ bottom: a[1], top: c[1] }));
  const bands = facesAt(0,30);
  const piers = facesAt(0,.61);
  expect(piers).toHaveLength(8);
  for (const [row,pier] of piers.entries()) {
    const [lower,upper] = bands.slice(2*row,2*row+2);
    expect(lower.top - pier.bottom).toBeGreaterThan(.1);
    expect(pier.top - upper.bottom).toBeGreaterThan(.1);
    if (row > 0) expect(upper.top - bands[2*row-2].bottom).toBeGreaterThan(.1);
  }
});
