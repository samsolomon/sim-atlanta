import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { northConnectorTransport } from '../square-board/connector-ground';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import { createSurfaceTransport, deckMitres, MITRE_NODES } from './transport';
import { roadWidth, type TransportRun } from './transport-data';

const dir = new URL('../../../pipeline/prototypes/square-board/north-band/', import.meta.url);
const read = (n: string) => readFileSync(new URL(n, dir));

// Sam, Spring Techwood joints (2026-11-30): decks continuing each other at a turn left a V open on
// the bend's outside (the tertiary link at 264.6,-1576.2, the Connector at 246.0,-1566.7).
it('closes the bend at each mitred Spring Techwood joint, both decks at one height', () => {
  const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
  const ground = new GroundSurface(grid, 'high');
  const city = northConnectorTransport(JSON.parse(read('context.json').toString()));
  const mitres = deckMitres(city.terrainTransport!.roads);
  const decks = createSurfaceTransport(city, grid, ground.sampleScene.bind(ground));
  try {
    for (const node of MITRE_NODES) {
      // The mitred pair (a third end at a diverge keeps its square end).
      const at = (r: TransportRun) => [r.pts[0], r.pts.at(-1)!].findIndex(p => Math.hypot(p[0] - node[0], p[1] - node[1]) < .05);
      const pair = [...mitres.keys()].filter(r => at(r) >= 0 && mitres.get(r)![at(r)]);
      expect(pair.length, `${node}`).toBe(2);
      // Across the joint at both edges, 0.3 m inside: a deck under every point, the two at one height.
      const [a] = pair, t = mitres.get(a)![Math.hypot(a.pts[0][0] - node[0], a.pts[0][1] - node[1]) < .05 ? 0 : 1]!;
      const half = Math.min(...pair.map(r => (r.crossSection?.width ?? roadWidth(r)) / 2)) - .3;
      // Probes 5 cm either side of the joint catch even the Spring Street seam (a 1.4 degree turn opens
      // about 0.1 m there); across the joint the deck holds one height (the 2 cm rule).
      for (const side of [-1, 1]) {
        const ys: number[] = [];
        for (const along of [-.4, -.15, -.05, .05, .15, .4]) {
          const x = node[0] + t[1] * side * half + t[0] * along, z = node[1] - t[0] * side * half + t[1] * along;
          const here = pair.map(r => decks.deckAt(x, z, r)).filter((y): y is number => y !== null);
          expect(here.length, `deck at ${x.toFixed(2)},${z.toFixed(2)} (node ${node})`).toBeGreaterThan(0);
          ys.push(here[0]);
        }
        // ys[2] and ys[3]: the probes 5 cm either side (each covered by one deck, asserted above).
        expect(Math.abs(ys[2] - ys[3]), `step across ${node}`).toBeLessThan(.02);
      }
    }
    // The lower bridge lands on the board road at 271.3,-1568.3: its end on the drawn ground, where
    // the lidar abutment stood 0.39 m over it.
    const lower = city.terrainTransport!.roads.find(r => r.kind === 'bridge' && Math.hypot(r.pts.at(-1)![0] - 271.3, r.pts.at(-1)![1] + 1568.3) < .2)!;
    const [ex, ez] = lower.pts.at(-1)!, [px, pz] = lower.pts.at(-2)!, l = Math.hypot(ex - px, ez - pz);
    const x = ex + (px - ex) / l * .3, z = ez + (pz - ez) / l * .3;
    expect(Math.abs(decks.deckAt(x, z, lower)! - ground.sampleScene(x, z)!)).toBeLessThan(.15);
  } finally { decks.dispose(); ground.geometry.dispose(); }
}, 120_000);
