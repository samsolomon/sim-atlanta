// node web/scripts/tiles/park-phipps.mjs STALLS.json STRIP_WORLD
// Lays out Phipps's surface-lot cars and writes web/src/city/tiles/phipps-lots.json and the test's phipps-posts.test.json.
// STALLS comes from `pipeline/scripts/tile_stalls.py ... phipps`, STRIP_WORLD from tile_strip.py. Run both
// after a strip bake that changes the lots, their ground, lamps or trees.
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
  const { carGap, parkCars, PARKED_MIX } = await load('city/parked-cars.ts');
  // Without its own `tier` and `ground`, parkCars would stand every car at height 0.
  if (!PARKED_MIX) throw Error('parkCars() changed: settle the stalls on the ground first, as park-lenox.mjs does');
  const { PHIPPS_FRAME, phippsWalls } = await load('models/landmarks/phipps-plaza.ts'), { ENTRANCES } = await load('models/landmarks/phipps-street.ts');
  const { phippsSpec, PHIPPS_DECK_EAST } = await load('city/tiles/phipps.ts'), { edgeGap } = await load('city/tiles/phipps-cars.ts');
  // A 161 x 161 grid of 0.1 m heights (NAVD88), 5 m apart, split on the drawn diagonal.
  const file = readFileSync(join(world, '0-41-26.raw')), y = (i, j) => file.readInt16LE(2 * (j * 161 + i)) * .1;
  const ground = (x, z) => {
    const c = (x - 2200) / 5, r = (z + 11300) / 5, m = Math.min(Math.floor(c), 159), n = Math.min(Math.floor(r), 159), a = c - m, b = r - n;
    return y(m, n) * (1 - Math.max(a, b)) + y(m + 1, n + 1) * Math.min(a, b) + y(m + 1, n) * Math.max(a - b, 0) + y(m, n + 1) * Math.max(b - a, 0) - PHIPPS_FRAME.datumNavd88 + .02;
  };
  const spec = phippsSpec('low'), mall = new Object3D();
  mall.position.fromArray(spec.origin); mall.rotation.y = spec.turn; mall.updateMatrixWorld(true);
  const local = (x, z) => mall.worldToLocal(new Vector3(x, mall.position.y, z)), map = (u, v) => mall.localToWorld(new Vector3(u, 0, v));
  const walls = phippsWalls(PHIPPS_DECK_EAST), lot = [];
  for (const [x, z, dx, dz] of stalls) {
    const p = local(x, z);
    // Half a stall's diagonal, and a metre to walk past the drawn walls, which stand off the mapped ones.
    if (walls.some(ring => edgeGap(p.x, p.z, ring) < 4.1)) continue;
    // Aisles cross at their corners: the first stall there wins.
    if (lot.some(o => Math.abs(o.dx * dx + o.dz * dz) < .9 && Math.hypot(o.x - x, o.z - z) < 4.6)) continue;
    lot.push({ x, y: 0, z, dx, dz, depth: 5.5 });
  }
  const doors = Object.values(ENTRANCES).map(({ u, v }) => { const p = map(u, v); return [p.x, p.z]; });
  const apart = cars => cars.reduce((kept, c) => kept.some(o => carGap(c, o) < .05) ? kept : [...kept, c], []);
  const bodies = [], paints = [], index = (list, v) => { if (!list.includes(v)) list.push(v); return list.indexOf(v); }, out = {};
  for (const [tier, share] of [['low', .13], ['high', .32]]) {
    const cars = apart(parkCars(lot, { share, entrances: doors, avoid: clear, ground, seed: 21, tier }));
    out[tier] = cars.map(c => { const p = local(c.x, c.z); return [index(bodies, c.body), index(paints, c.paint), ...[p.x, c.y, p.z].map(v => Math.round(100 * v)),
      Math.round(1000 * (c.turn - spec.turn)), ...c.rise.map(v => Math.round(1000 * v))]; });
    console.log(tier, cars.length, 'cars in', lot.length, 'of', stalls.length, 'stalls');
  }
  writeFileSync(join(web, 'src/city/tiles/phipps-posts.test.json'), JSON.stringify(clear.map(([x, z, r]) => { const p = local(x, z); return [p.x, p.z, r].map(v => Math.round(100 * v)); })) + '\n');
  const rows = list => '[\n' + list.map(r => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]';
  writeFileSync(join(web, 'src/city/tiles/phipps-lots.json'), `{\n  "bodies": ${JSON.stringify(bodies)},\n  "paints": ${JSON.stringify(paints)},\n  "low": ${rows(out.low)},\n  "high": ${rows(out.high)}\n}\n`);
} finally { await server.close(); }
