import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { Line } from '../vignette/geom';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import { createSurfaceTransport } from './transport';
import { attachSidewalks } from './sidewalk-decks';
import { boulevardGround, bridgeSources, chainStreet } from './street-chain';
import type { TransportRun } from './transport-data';

const dir = new URL('../../../pipeline/prototypes/square-board/east-s11/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, dir));
const context = () => JSON.parse(read('context.json').toString());
const street = 'Boulevard Southeast';

it('checks the uncut bridge ways against the frozen row', () => {
  type Element = { type: string; id: number; lon: number; lat: number; tags: Record<string,string>; nodes: number[] };
  const elements: Element[] = JSON.parse(gunzipSync(read('../source-east/east-s11.json.gz')).toString()).elements;
  const nodes = new Map(elements.filter(e => e.type === 'node').map(e => [e.id,e]));
  for (const {id,a,b,lanes,layer} of bridgeSources) {
    const way = elements.find(e => e.type === 'way' && e.id === id)!;
    expect(way.tags).toMatchObject({ bridge: 'yes', layer: String(layer), ...(lanes ?
      {lanes: String(lanes), name: street} : {footway: 'sidewalk'}) });
    for (const [k,p] of [a,b].entries()) {
      const node = nodes.get(way.nodes.at(k ? -1 : 0)!)!;
      const scale = 6371008.8 * Math.PI / 180;
      expect((node.lon + 84.3916)*scale*Math.cos(33.7539*Math.PI/180)).toBeCloseTo(p[0],2);
      expect((33.7539-node.lat)*scale).toBeCloseTo(p[1],2);
    }
  }
});

it('accepts reversed, shuffled pieces but rejects an ambiguous joint or a walk on a different level', () => {
  const roads: TransportRun[] = context().roads.filter((r: {bridge: boolean}) => r.bridge)
    .map((r: TransportRun) => ({...r,kind:'bridge',pts:r.pts.reverse()})).reverse();
  const branch: TransportRun = {kind:'bridge',cls:'service',pts:[[2169.46,1160.78],[2190,1160]]};
  chainStreet([...roads,branch]);
  expect(roads.filter(r => r.name === street)).toHaveLength(3);
  chainStreet(roads);
  const host = roads.filter(r => r.name === street);
  expect(host).toHaveLength(1);
  const walks = roads.filter(r => r.sub === 'sidewalk');
  expect(attachSidewalks(roads,host).attached.size).toBe(2);
  walks[0].bridgeLayer = 2;
  expect(attachSidewalks(roads,host).attached.size).toBe(0);
});

it.each(['high','low'] as const)('bridgeChainContinuity and sidewalkOwnership on %s', quality => {
  const m = JSON.parse(read('ground.json').toString());
  const grid = new GroundGrid(m,boulevardGround(m,Uint8Array.from(read('ground.i16')).buffer));
  const city = auburnTransport(context());
  const roads = city.terrainTransport!.roads;
  const hosts = roads.filter(r => r.name === street);
  expect(hosts).toHaveLength(1);
  const host = hosts[0], line = new Line(host.pts);
  const surface = new GroundSurface(grid,quality);
  const ground = surface.sampleScene.bind(surface);
  const debug = globalThis as { __wallRuns?: { cls: string; pts: number[][] }[] };
  const saved = debug.__wallRuns;
  debug.__wallRuns = [];
  const transport = createSurfaceTransport(city,grid,ground);
  try {
    surface.carve(transport.cutting);
    const tread = (s: number, offset = 0) => {
      const p = line.at(s);
      return transport.deckAt(p.x+p.nx*offset,p.z+p.nz*offset,host);
    };
    for (let s=1; s<line.length-1; s++) {
      const y = tread(s)!;
      expect(y).not.toBeNull();
      expect(Math.abs(y-tread(s+1)!)).toBeLessThan(.1);
      const p = line.at(s);
      if (Math.abs(p.z-1156) < 10 || Math.abs(p.z-1185) < 10)
        expect(y-.95-ground(p.x,p.z)!).toBeGreaterThanOrEqual(4.9);
      for (const offset of [-14,14]) expect(tread(s,offset)).toBeCloseTo(y,0);
    }
    const walls = debug.__wallRuns!.filter(w => w.cls === 'secondary' && w.pts.some(([,z]) => z > 1140 && z < 1195));
    expect(walls).toHaveLength(2);
    for (const wall of walls) expect(wall.pts.every(([x]) => Math.abs(x-2169) > 14)).toBe(true);
    for (const walk of roads.filter(r => r.sub === 'sidewalk')) {
      const p = new Line(walk.pts).at(40);
      expect(transport.deckAt(p.x,p.z,walk)).toBeNull();
    }
    const turn = roads.find(r => r.pts[0][0] === 2193.6)!;
    const p = new Line(turn.pts).at(40);
    expect(transport.deckAt(p.x,p.z,turn)).not.toBeNull();
    expect(transport.deckAt(p.x,p.z,host)).toBeNull();
  } finally {
    debug.__wallRuns = saved;
    transport.dispose();
    surface.geometry.dispose();
  }
});
