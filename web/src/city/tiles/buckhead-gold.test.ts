import { expect, it } from 'vitest';
import { Builder } from '../../vignette/geom';
import { TRACK_GAUGE } from '../../terrain/track-bed';
import { drawBuckheadGold, goldJoinZ, goldRailRuns, goldSupportMask } from './buckhead-gold';
import { frames, sites } from './buckhead-stations';
import { railSection } from './buckhead-track';

it.each(['far', 'low', 'high'] as const)('draws the signed Canterbury seam and both east exits on %s', form => {
  const mesh = new Builder();
  drawBuckheadGold(mesh, form, () => null, () => false);
  const seam: number[][] = [];
  const exit = new Set<number>();
  for (let i = 0; i < mesh.pos.length; i += 9) {
    const face = [mesh.pos.slice(i, i + 3), mesh.pos.slice(i + 3, i + 6), mesh.pos.slice(i + 6, i + 9)];
    expect(face.every(([, , z]) => z === goldJoinZ)).toBe(false);
    for (const p of face) {
      expect(p[0]).toBeLessThanOrEqual(3500);
      expect(p[2]).toBeLessThanOrEqual(goldJoinZ);
      if (p[2] === goldJoinZ) seam.push(p);
      if (p[0] === 3500) exit.add(p[2]);
    }
  }
  const { left, right } = railSection('GOLD', goldJoinZ);
  for (const p of [left, right]) {
    const expected = [-1.6, 1.6].map(offset => [offset, p.bed]);
    if (form !== 'far') for (const sign of [-1, 1]) {
      expected.push([sign * TRACK_GAUGE / 2 - .045, p.head], [sign * TRACK_GAUGE / 2 + .045, p.head]);
    }
    for (const [offset, y] of expected) {
      const x = p.x + offset / Math.abs(p.dz);
      expect(seam.some(([u, v]) => Math.abs(u - x) < 1e-9 && Math.abs(v - y) < 1e-9)).toBe(true);
    }
  }
  expect(exit.size).toBe(form === 'far' ? 4 : 12);
});

it('leaves the Lenox lid over the covered section and carries both aligned tracks to the east edge', () => {
  for (const side of [0, 1] as const) {
    const { section, visible: [approach, exit] } = goldRailRuns(side);
    expect(approach[0][1]).toBeLessThan(-10048);
    expect(exit.at(-1)![1]).toBeLessThan(approach[0][1] - 270);
    expect(exit[0][0]).toBe(3500);
    // Each end must pass the dark face across the whole width, not just at the centre.
    for (const [i, [x, z]] of [approach[0], exit.at(-1)!].entries()) {
      const portal = sites.lenox.portals[i];
      const inward = -Math.sign(portal);
      const face = portal + inward * sites.lenox.mouth;
      for (const offset of [-1.6, -.7625, .7625, 1.6]) {
        const [u] = frames.lenox.local(x + offset / Math.abs(section(z).dz), z);
        expect(inward * (u - face)).toBeGreaterThan(0);
      }
    }
    for (const run of [approach, exit]) for (const [i, [x, z]] of run.entries()) {
      expect(section(z).x).toBeCloseTo(x, 9);
      if (i === 0) continue;
      const [u, v] = run[i - 1];
      const grade = Math.abs(section(z).bed - section(v).bed) / Math.hypot(x - u, z - v);
      expect(grade).toBeLessThan(.03201);
    }
  }
});

it('continues High sleepers every metre on both tracks north of Canterbury', () => {
  const mesh = new Builder();
  const widths = Array.from({ length: 10 }, () => [0, 0]);
  mesh.quad = (a, b, c, d, colour) => {
    if (colour !== '#65594f') return;
    const z = (a[2] + b[2]) / 2;
    const slot = Math.floor(goldJoinZ - z);
    if (slot < 0 || slot >= widths.length) return;
    const { left, right } = railSection('GOLD', z);
    const x = (a[0] + b[0] + c[0] + d[0]) / 4;
    // A survey ring can split one sleeper across two quads.
    widths[slot][x < (left.x + right.x) / 2 ? 0 : 1] += Math.abs(b[2] - a[2]);
  };
  drawBuckheadGold(mesh, 'high', () => null, () => false);
  for (const width of widths.flat()) expect(width).toBeCloseTo(.22, 6);
});

it('keeps only complete approved support pairs after the road upload',()=>{
  let calls = 0;
  const mask = goldSupportMask(()=>++calls!==2);
  expect(calls).toBe(40);
  expect(mask).toBe((1<<20)-2);
  const price = (bits:number) => {
    const mesh = new Builder();
    drawBuckheadGold(mesh,'low',()=>-80,()=>true,bits);
    return mesh.pos.length/9;
  };
  expect(price(-1)-price(mask)).toBe(30);
  expect(price(mask)-price(0)).toBe(19*30);
});
