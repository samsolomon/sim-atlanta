// node web/scripts/tiles/park-lenox.mjs STALLS.json STRIP_WORLD
// Lays out Lenox's parked cars and writes web/src/city/tiles/lenox-cars.json and the test's lenox-posts.test.json. STALLS comes from
// pipeline/scripts/tile_stalls.py, STRIP_WORLD from tile_strip.py. Run both after a strip bake that
// changes the lots, their ground, lamps or trees.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Object3D, Vector3 } from 'three';
import { createServer } from 'vite';

const [input, world] = process.argv.slice(2), web = fileURLToPath(new URL('../../', import.meta.url));
const { stalls, clear } = JSON.parse(readFileSync(input));
const server = await createServer({ root: web, configFile: false, define: { __CITY_STRIP__: true },
  server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } });
try {
  const load = path => server.ssrLoadModule('/src/' + path);
  const { parkCars } = await load('city/parked-cars.ts'), { LENOX_BLOCKS, LENOX_DECKS, LENOX_RAMPS, LENOX_FRAME, deckLamps } = await load('models/landmarks/lenox-square.ts');
  const { lenoxSpec } = await load('city/tiles/lenox-square.ts');
  // Two 161 x 161 grids of 0.1 m heights (NAVD88), 5 m apart, split on the drawn diagonal.
  const leaves = [[-11300, '0-41-26'], [-10500, '0-41-27']].map(([top, key]) => {
    const file = readFileSync(join(world, key + '.raw'));
    return { top, y: Array.from({ length: 161 * 161 }, (_, i) => file.readInt16LE(2 * i) * .1) };
  });
  const height = (x, z) => {
    const { top, y } = leaves[z < -10500 ? 0 : 1], c = (x - 2200) / 5, r = (z - top) / 5;
    const m = Math.min(Math.floor(c), 159), n = Math.min(Math.floor(r), 159), a = c - m, b = r - n, at = (i, j) => y[(n + j) * 161 + m + i];
    return at(0, 0) * (1 - Math.max(a, b)) + at(1, 1) * Math.min(a, b) + at(1, 0) * Math.max(a - b, 0) + at(0, 1) * Math.max(b - a, 0);
  };
  const spec = lenoxSpec('low'), mall = new Object3D();
  mall.position.fromArray(spec.origin); mall.rotation.y = spec.turn; mall.updateMatrixWorld(true);
  const local = (x, z) => mall.worldToLocal(new Vector3(x, mall.position.y, z));
  const ground = (u, v) => { const p = mall.localToWorld(new Vector3(u, 0, v)); return height(p.x, p.z) - LENOX_FRAME.datumNavd88 + .02; };
  const inside = (u, v, gap) => ({ plan }) => u > plan[0][0] - gap && u < plan[2][0] + gap && v > plan[0][1] - gap && v < plan[2][1] + gap;

  const lot = [];
  for (const [x, z, dx, dz] of stalls) {
    const p = local(x, z), d = local(x + dx, z + dz).sub(p), s = { x: p.x, y: 0, z: p.z, dx: d.x, dz: d.z, depth: 5.5 };
    if ([...LENOX_BLOCKS, ...LENOX_DECKS].some(inside(s.x, s.z, 3.5))) continue;
    // Painted aisles cross at their corners, and some run too close for two full bays: the first stall there wins.
    if (lot.some(o => {
      const u = s.x - o.x, v = s.z - o.z;
      return Math.abs(o.dx * s.dx + o.dz * s.dz) < .9 ? Math.hypot(u, v) < 4.6
        : Math.abs(u * o.dx + v * o.dz) < 5.3 && Math.abs(u * o.dz - v * o.dx) < 2.2;
    })) continue;
    lot.push(s);
  }
  const roof = LENOX_DECKS.flatMap(({ plan: [[u0, v0], , [u1, v1]], top }) => {
    const out = [];
    for (let a = v0 + 10; a < v1 - 6; a += 17) for (const [v, dz] of [[a - 2.75, -1], [a + 8.75, 1]]) {
      if (v - 2.75 < v0 + .4 || v + 2.75 > v1 - .4) continue;
      for (let u = u0 + 6; u < u1 - 5; u += 2.7)
        if (!LENOX_RAMPS.some(r => u > r[0][0] - 1.6 && u < r[2][0] + 1.6 && v > r[0][1] - 3 && v < r[2][1] + 3))
          out.push({ x: u, y: top + .02, z: v, dx: 0, dz, depth: 5.5 });
    }
    return out;
  });
  const posts = clear.map(([x, z, r]) => { const p = local(x, z); return [p.x, p.z, r]; });
  // One front-lot stall stays empty: a car there stands 5 m from the pole, but its lamp hides the car from the front.
  const front = local(2632.93, -10547.89);
  posts.push([front.x, front.z, .5]);
  // The mall's doors, by eye from the plan.
  const roofDoors = [[96, -40], [96, 10], [96, 60], [97, 90], [-44, 40], [-44, 100], [0, 168]];
  const lotDoors = [[27, -206], [-22, -170], [84, -150], [120, -198], [161, -120], [-160, -50], [-100, -96]];
  const bodies = [], paints = [], index = (list, v) => { if (!list.includes(v)) list.push(v); return list.indexOf(v); };
  const out = {};
  for (const [tier, roofShare, lotShare] of [['low', .11, .09], ['high', .25, .25]]) {
    const roofs = parkCars(roof, { share: roofShare, entrances: roofDoors, avoid: LENOX_DECKS.flatMap(d => deckLamps(d).map(p => [...p, .35])), seed: 11, tier });
    const lots = parkCars(lot, { share: lotShare, entrances: lotDoors, avoid: posts, ground, seed: 12, tier });
    out[tier] = [...roofs, ...lots].map(c => [index(bodies, c.body), index(paints, c.paint), ...[c.x, c.y, c.z].map(v => Math.round(100 * v)),
      Math.round(1000 * c.turn), ...(c.rise ?? [0, 0]).map(v => Math.round(1000 * v)), c.rise ? mall.localToWorld(new Vector3(c.x, 0, c.z)).z < -10500 ? 1 : 2 : 0]);
    console.log(tier, roofs.length, 'on the roofs of', roof.length, 'stalls,', lots.length, 'in the lots of', lot.length);
  }
  // The posts go in the test's own file, so visitors to the strip never download them.
  writeFileSync(join(web, 'src/city/tiles/lenox-posts.test.json'), JSON.stringify(posts.slice(0, -1).map(p => p.map(v => Math.round(100 * v)))) + '\n');
  const rows = list => '[\n' + list.map(r => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]';
  writeFileSync(join(web, 'src/city/tiles/lenox-cars.json'), `{\n  "bodies": ${JSON.stringify(bodies)},\n  "paints": ${JSON.stringify(paints)},\n  "low": ${rows(out.low)},\n  "high": ${rows(out.high)}\n}\n`);
} finally { await server.close(); }
