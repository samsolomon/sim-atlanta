import { expect, it } from 'vitest';
import { Atlas, layout, packing, paintChild } from './atlas';
import type { Row } from './packets';

const rows = Array.from({ length: 36 }, (_,i) => {
  const x = -1000 + 800*(i%6), z = -11300 + 800*Math.floor(i/6);
  return { coverage:[x,z,Math.min(x+800,3500),z+800] } as Row;
});

it('cannot allocate an atlas or a child texture with the ordinary build flags', () => {
  expect(() => new Atlas(layout('mixed'))).toThrow('Strip paint disabled');
  expect(() => paintChild(rows[0],{width:800} as ImageBitmap)).toThrow('Strip paint disabled');
});

it.each(['mixed','uniform','high'] as const)('packs all leaves within the %s canvas without overlap', setting => {
  const plan = layout(setting);
  const cells = rows.map(plan.cell);
  for (const [i,c] of cells.entries()) {
    expect(c.size).toBe(setting==='uniform' ? 128 : setting==='high' || i>=30 ? 192 : 96);
    expect(c.x>=0 && c.y>=0 && c.x+c.size<=plan.width && c.y+c.size<=plan.height).toBe(true);
    for (const d of cells.slice(i+1))
      expect(c.x+c.size<=d.x || d.x+d.size<=c.x || c.y+c.size<=d.y || d.y+d.size<=c.y).toBe(true);
  }
  expect(packing('high',true)).toBe('high');
  expect(packing('low')).toBe('mixed');
  expect(packing('low',true)).toBe('uniform');
});

it('leaves no empty Low atlas slots while preserving the six 192 px join cells', () => {
  const plan = layout('mixed');
  expect(plan.width * plan.height).toBe(30*96**2 + 6*192**2);
  for (const row of rows.slice(30)) expect(plan.cell(row).size).toBe(192);
});
