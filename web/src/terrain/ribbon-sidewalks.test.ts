import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ribbons } from './connector-corridor';
import { ribbonSidewalks } from './ribbon-sidewalks';
import type { TransportRun } from './transport-data';

const file = new URL('../../public/data/scene/square-board/north-band/context.json', import.meta.url);
it.skipIf(!existsSync(file))('takes Sam\'s east sidewalk into the link deck as a band that widens without steps', () => {
  const city = JSON.parse(readFileSync(file, 'utf8')) as { roads: (Omit<TransportRun, 'kind'> & { bridge?: boolean })[] };
  const roads = city.roads.map(r => ({ ...r, kind: r.bridge ? 'bridge' : 'ground' })) as TransportRun[];
  const decks = ribbons.filter(r => r.kind === 'bridge');
  const { byRibbon, absorbed } = ribbonSidewalks(roads, decks, r => (r.lanes * 3.55 + (r.link ? 1.4 : 3.6)) / 2);
  const link = ribbons.find(r => r.id === 9236719)!;
  const east = roads.find(r => r.cls === 'footway' && r.sub === 'sidewalk' && Math.abs(r.pts[0][0] - 254.86) < 0.01)!;
  expect(absorbed.has(east)).toBe(true);
  // The west sidewalk lies on the street bridge, not beside a ribbon: sidewalk-decks.ts's to merge.
  expect([...absorbed].some(r => r.pts.some(p => Math.abs(p[0] - 238.46) < 0.01))).toBe(false);
  const band = byRibbon.get(link)!.find(w => w.walk === east)!;
  expect(band.side).toBe(1); // the link's inner side (it runs south)
  const widths: number[] = [];
  for (let s = 14; s <= 122; s += 2) widths.push(band.at(s)!);
  expect(Math.min(...widths)).toBeGreaterThan(1.4);
  expect(Math.max(...widths)).toBeLessThan(6);
  // Smooth: no step over 0.25 m between stations 2 m apart.
  for (let i = 1; i < widths.length; i++) expect(Math.abs(widths[i] - widths[i - 1])).toBeLessThan(0.25);
  console.log('band', widths.map(w => w.toFixed(2)).filter((_, i) => i % 6 === 0).join(' '), 'absorbed', absorbed.size);
});
