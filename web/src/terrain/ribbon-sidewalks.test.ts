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
  // It runs the deck's whole length (to where the deck lands), not only along the mapped sidewalk.
  expect(band.at(0)).not.toBeNull();
  expect(band.at(link.line.length)).not.toBeNull();
  const widths: number[] = [];
  for (let s = 14; s <= 122; s += 2) widths.push(band.at(s)!);
  expect(Math.min(...widths)).toBeGreaterThan(1.4);
  expect(Math.max(...widths)).toBeLessThan(6);
  // Smooth: no step over 0.25 m between stations 2 m apart.
  for (let i = 1; i < widths.length; i++) expect(Math.abs(widths[i] - widths[i - 1])).toBeLessThan(0.25);
  // A short sidewalk mid-deck (12 m of the same one) draws only along itself, not the whole deck.
  const piece = { ...east, pts: [[255.92, -1490], [256.08, -1502]] } as TransportRun;
  const short = ribbonSidewalks([piece], decks, r => (r.lanes * 3.55 + (r.link ? 1.4 : 3.6)) / 2).byRibbon.get(link)?.[0];
  expect(short).toBeDefined();
  expect(short!.at(0)).toBeNull();
  expect(short!.at(link.line.length)).toBeNull();
  console.log('band', widths.map(w => w.toFixed(2)).filter((_, i) => i % 6 === 0).join(' '), 'absorbed', absorbed.size);
});

// Drawn: north-band's transport as City builds it. The sidewalk is merged (no deck of its own), a
// parapet runs along the band's outer edge, and none stands on the link's edge where the band runs.
const dir = new URL('../../public/data/scene/square-board/north-band/', import.meta.url);
it.skipIf(!existsSync(new URL('ground.json', dir)))('draws Sam\'s east sidewalk as the link deck\'s band, its parapet outside it', async () => {
  const { GroundGrid } = await import('./grid');
  const { GroundSurface } = await import('./surface');
  const { createSurfaceTransport } = await import('./transport');
  const { northConnectorGround, northConnectorTransport } = await import('../square-board/connector-ground');
  const m = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
  const grid: InstanceType<typeof GroundGrid> = northConnectorGround(m, Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const ground = new GroundSurface(grid, 'low');
  const city = northConnectorTransport(JSON.parse(readFileSync(new URL('context.json', dir), 'utf8')));
  const g = globalThis as { __sidewalkDecks?: { board: string; mergedAt: number[][] }[]; __wallRuns?: { ribbon: string | null; pts: number[][] }[] };
  g.__sidewalkDecks = []; g.__wallRuns = [];
  const transport = createSurfaceTransport(city, grid, ground.sampleScene.bind(ground));
  try {
    const merged = g.__sidewalkDecks.flatMap(d => d.mergedAt);
    expect(merged.some(([x, z, l]) => Math.abs(x - 256) < 2 && Math.abs(z + 1499) < 3 && l > 100), JSON.stringify(merged)).toBe(true);
    // The east sidewalk's centreline, x at a given z (it is straight).
    const walkX = (z: number) => 254.86 + (256.37 - 254.86) * (z + 1442.58) / (-1555.05 + 1442.58);
    const linkWalls = g.__wallRuns.filter(w => w.ribbon === '9236719/0').flatMap(w => w.pts);
    // Beyond the sidewalk (its band's outer edge, a metre past it): a parapet along the band.
    const outside = linkWalls.filter(([x, z]) => z < -1460 && z > -1540 && x - walkX(z) > 0.3 && x - walkX(z) < 2);
    expect(outside.length).toBeGreaterThan(10);
    // To both ends of the link deck (z -1566.7 and -1442.9), past the sidewalk's mapped south end (-1555).
    const along = linkWalls.filter(([x, z]) => x - walkX(z) > -1 && x - walkX(z) < 3).map(([, z]) => z);
    expect(Math.min(...along)).toBeLessThan(-1560);
    expect(Math.max(...along)).toBeGreaterThan(-1446);
    // Between the link's lanes and the sidewalk, where the band runs: no parapet.
    const between = linkWalls.filter(([x, z]) => z < -1470 && z > -1530 && x > walkX(z) - 2.5 && x < walkX(z) - 0.5);
    expect(between).toEqual([]);
    // Its south end, where the link deck starts on the Connector's deck 9.7 m over the ground, stops
    // against that deck with no block under it: a block there stood as a pier under the sidewalk
    // (Sam, Spring Techwood joints, 2026-11-30; #778 had stood one there).
    let deepest = Infinity;
    transport.group.traverse(o => {
      const p = (o as { geometry?: { getAttribute(n: string): { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } | undefined } }).geometry?.getAttribute('position');
      if (p) for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (x > 249 && x < 254 && z > -1569 && z < -1563) deepest = Math.min(deepest, p.getY(i)); }
    });
    const tread = ground.sampleScene(251.5, -1566);
    expect(tread).not.toBeNull();
    expect(deepest, 'no block under the band\'s south end, only the deck').toBeGreaterThan(-22);
  } finally { transport.dispose(); ground.geometry.dispose(); }
}, 120_000);
