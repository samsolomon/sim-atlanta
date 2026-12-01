import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { alongOn, ribbons } from './connector-corridor';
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
  // A footway bridge walking off the deck from the sidewalk's end takes the walk: the band stops there.
  const off = { ...east, pts: [[256.37, -1555.05], [257, -1568], [270, -1558]] } as TransportRun;
  const handed = ribbonSidewalks([...roads, off], decks, r => (r.lanes * 3.55 + (r.link ? 1.4 : 3.6)) / 2).byRibbon.get(link)!.find(w => w.walk === east)!;
  expect(handed.handsTo).toEqual([[256.37, -1555.05]]);
  expect(handed.at(2)).toBeNull();
  expect(handed.at(14)).not.toBeNull();
  expect(handed.at(link.line.length)).not.toBeNull();
  expect(band.handsTo).toEqual([]);
  // The walk's last leg bends off the deck (its end sample fails the heading test): the band still
  // reaches the handover (Codex).
  const bent = { ...east, pts: [[254.86, -1442.58], [256.31, -1550.55], [259.5, -1555.05]] } as TransportRun;
  const on = { ...east, pts: [[259.5, -1555.05], [272, -1556]] } as TransportRun;
  const reach = ribbonSidewalks([bent, on], decks, r => (r.lanes * 3.55 + (r.link ? 1.4 : 3.6)) / 2).byRibbon.get(link)!.find(w => w.walk === bent)!;
  expect(reach.handsTo).toEqual([[259.5, -1555.05]]);
  const end = alongOn(link, [259.5, -1555.05]).s;
  expect(reach.at(end)).not.toBeNull();
  expect(reach.at(end + 4)).not.toBeNull();
  // As wide there as the walk's end lies out (1 m past it), so it meets the footway.
  const row = alongOn(link, [256.31, -1550.55]).s;
  expect(reach.at(end)! - reach.at(row)!, 'widens out to the bend').toBeGreaterThan(2);
  expect(reach.at(end - 2)).toBeNull();
  console.log('band', widths.map(w => w.toFixed(2)).filter((_, i) => i % 6 === 0).join(' '), 'absorbed', absorbed.size);
});

// Drawn: north-band's transport as City builds it. The sidewalk is merged (no deck of its own), a
// parapet runs along the band's outer edge, and none stands on the link's edge where the band runs.
// At the north end the walk leaves the deck on its own footway deck down to grade; up to the gore the
// link shares the Spring Techwood Connector's deck, with no wall between (Sam, 2026-12-01).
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
  const g = globalThis as { __sidewalkDecks?: { board: string; mergedAt: number[][] }[]; __wallRuns?: { ribbon: string | null; cls: string; side: 0 | 1; pts: number[][] }[] };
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
    // The band's parapet stops where the walk leaves it (z -1555) and runs to the link's south end.
    const along = linkWalls.filter(([x, z]) => x - walkX(z) > 0.3 && x - walkX(z) < 3).map(([, z]) => z);
    expect(Math.min(...along)).toBeGreaterThan(-1557);
    expect(Math.min(...along)).toBeLessThan(-1554);
    expect(Math.max(...along)).toBeGreaterThan(-1446);
    // A rail closes the band's end from the link's edge to the walk.
    expect(g.__wallRuns.some(w => w.ribbon === '9236719/0' && w.pts.length === 2 && w.pts.every(([, z]) => Math.abs(z + 1555.3) < 1) &&
      Math.abs(w.pts[1][0] - w.pts[0][0]) > 2)).toBe(true);
    // The walk's own parapets run from the band's end round to where the footway meets grade.
    const walkWalls = g.__wallRuns.filter(w => w.cls === 'footway').flatMap(w => w.pts).filter(([x, z]) => x > 250 && x < 280 && z > -1575 && z < -1550);
    expect(Math.max(...walkWalls.map(([x]) => x))).toBeGreaterThan(268);
    expect(Math.min(...walkWalls.map(([, z]) => z))).toBeLessThan(-1569);
    // The band carries on beside the link's next deck, to where that lands.
    const south = g.__wallRuns.filter(w => w.ribbon === '38976086/0').flatMap(w => w.pts).filter(([x]) => x > 255);
    expect(Math.max(...south.map(([, z]) => z))).toBeGreaterThan(-1428);
    // Between the link's lanes and the sidewalk, where the band runs: no parapet.
    const between = linkWalls.filter(([x, z]) => z < -1470 && z > -1530 && x > walkX(z) - 2.5 && x < walkX(z) - 0.5);
    expect(between).toEqual([]);
    // Up to the gore (z -1503) no parapet on the link's west edge, and no step to the Connector's deck.
    const west = g.__wallRuns.filter(w => w.ribbon === '9236719/0' && w.side === 1).flatMap(w => w.pts);
    expect(Math.min(...west.map(([, z]) => z))).toBeGreaterThan(-1505);
    expect(Math.min(...west.map(([, z]) => z)), 'walled from where the edges part').toBeLessThan(-1502);
    expect(west.length, 'walled past the gore').toBeGreaterThan(1);
    const runs = city.terrainTransport!.roads.filter(r => r.kind === 'bridge' && r.pts[0][0] === 246.03);
    const [linkRun, street] = ['motorway', 'primary'].map(c => runs.find(r => r.cls === c)!);
    // The Connector owns the surface they share: the link starts at its east edge, level with it.
    const edge = (z: number) => z < -1555.13 ? 250.2 + (-1555.13 - z) * (253.5 - 250.2) / (1570.3 - 1555.13) : 249.17 + (-1501.33 - z) * (250.2 - 249.17) / (1555.13 - 1501.33);
    // Past the nose the Connector's own edge is walled too (the gap there is open air), and not before.
    const mine = g.__wallRuns.filter(w => w.cls === 'primary' && w.side === 0).flatMap(w => w.pts).filter(([x, z]) => x > 244 && z > -1566 && z < -1480);
    expect(Math.min(...mine.map(([, z]) => z))).toBeGreaterThan(-1505);
    expect(Math.min(...mine.map(([, z]) => z)), 'walled from the nose').toBeLessThan(-1502);
    // The link's east parapet runs from the node: along the Connector's edge while the link lies on
    // that deck, never across its pavement, so no edge there is left open.
    const east = g.__wallRuns.filter(w => w.ribbon === '9236719/0' && w.side === 0).flatMap(w => w.pts);
    expect(Math.min(...east.map(([, z]) => z)), 'walled from the node').toBeLessThan(-1565);
    for (const [x, z] of east.filter(([, z]) => z < -1556)) expect(x, `wall inside the Connector at ${z}`).toBeGreaterThan(edge(z) - .15);
    for (const z of [-1554, -1540, -1525, -1505]) {
      const [a, b] = [transport.deckAt(edge(z) + .3, z, linkRun), transport.deckAt(edge(z) - .3, z, street)];
      expect([a, b].every(v => typeof v === 'number'), `both decks at ${z}`).toBe(true);
      expect(Math.abs(a! - b!), `level at ${z}`).toBeLessThan(0.04);
    }
    // No flat link surface (15 mm under the Connector's) lies more than 0.5 m inside its edge.
    let under = 0;
    transport.group.traverse(o => {
      const p = (o as { geometry?: { getAttribute(n: string): { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } | undefined } }).geometry?.getAttribute('position');
      if (!p) return;
      for (let i = 0; i + 2 < p.count; i += 3) {
        const [x, y, z] = [p.getX, p.getY, p.getZ].map(get => (get.call(p, i) + get.call(p, i + 1) + get.call(p, i + 2)) / 3);
        if (z < -1552 || z > -1510 || x < 246 || x > edge(z) - .5) continue;
        const top = transport.deckAt(x, z, street)!;
        if (y < top - .008 && y > top - .025) under++;
      }
    });
    expect(under, 'no link tread under the Connector').toBe(0);
    // No block or pier under the band where the walk leaves it, only the deck.
    let deepest = Infinity;
    transport.group.traverse(o => {
      const p = (o as { geometry?: { getAttribute(n: string): { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } | undefined } }).geometry?.getAttribute('position');
      if (p) for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (x > 250 && x < 258 && z > -1558 && z < -1551) deepest = Math.min(deepest, p.getY(i)); }
    });
    expect(deepest, 'the deck only, 9 m over the ground').toBeGreaterThan(ground.sampleScene(253, -1555)! + 5);
  } finally { transport.dispose(); ground.geometry.dispose(); }
}, 120_000);
