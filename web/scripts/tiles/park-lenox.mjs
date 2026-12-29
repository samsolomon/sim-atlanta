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
  const { OUTLINES } = await load('city/parked-forms.ts'), { lenoxSpec } = await load('city/tiles/lenox-square.ts');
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
  const local = (x, z) => mall.worldToLocal(new Vector3(x, mall.position.y, z)), map = (u, v) => mall.localToWorld(new Vector3(u, 0, v));
  const ground = (x, z) => height(x, z) - LENOX_FRAME.datumNavd88 + .02;
  const inside = (u, v, gap) => ({ plan }) => u > plan[0][0] - gap && u < plan[2][0] + gap && v > plan[0][1] - gap && v < plan[2][1] + gap;

  // Everything parks in City metres, because the clumps in parkCars() depend on the frame.
  const lot = [];
  for (const [x, z, dx, dz] of stalls) {
    const p = local(x, z);
    if ([...LENOX_BLOCKS, ...LENOX_DECKS].some(inside(p.x, p.z, 3.5))) continue;
    // Painted aisles cross at their corners: the first stall there wins.
    if (lot.some(o => Math.abs(o.dx * dx + o.dz * dz) < .9 && Math.hypot(o.x - x, o.z - z) < 4.6)) continue;
    lot.push({ x, y: 0, z, dx, dz, depth: 5.5 });
  }
  const roof = LENOX_DECKS.flatMap(({ plan: [[u0, v0], , [u1, v1]], top }) => {
    const out = [];
    for (let a = v0 + 10; a < v1 - 6; a += 17) for (const [v, dz] of [[a - 2.75, -1], [a + 8.75, 1]]) {
      if (v - 2.75 < v0 + .4 || v + 2.75 > v1 - .4) continue;
      for (let u = u0 + 6; u < u1 - 5; u += 2.7)
        if (!LENOX_RAMPS.some(r => u > r[0][0] - 1.6 && u < r[2][0] + 1.6 && v > r[0][1] - 3 && v < r[2][1] + 3))
        {
          const p = map(u, v), q = map(u, v + dz);
          out.push({ x: p.x, y: top + .02, z: p.z, dx: q.x - p.x, dz: q.z - p.z, depth: 5.5 });
        }
    }
    return out;
  });
  // One front-lot stall stays empty: a car there stands 5 m from the pole, but its lamp hides the car from the front.
  const posts = [...clear, [2632.93, -10547.89, .5]], at = list => list.map(([u, v]) => { const p = map(u, v); return [p.x, p.z]; });
  // The mall's doors, by eye from the plan.
  const roofDoors = [[96, -40], [96, 10], [96, 60], [97, 90], [-44, 40], [-44, 100], [0, 168]];
  const lotDoors = [[27, -206], [-22, -170], [84, -150], [120, -198], [161, -120], [-160, -50], [-100, -96]];
  // Whether any of six points round one car lies inside the other.
  const touch = (a, b) => [-.95, 0, .95].some(s => [-.9, .9].some(w => {
    const p = OUTLINES[a.body], q = OUTLINES[b.body], [A, B, C, D] = [Math.sin(a.turn), Math.cos(a.turn), Math.sin(b.turn), Math.cos(b.turn)];
    const u = a.x + s * p.half * A + w * p.width * B - b.x, v = a.z + s * p.half * B - w * p.width * A - b.z;
    return Math.abs(u * C + v * D) < q.half && Math.abs(u * D - v * C) < q.width;
  }));
  // The west decks run on under the mall's blocks, whose walls rise through them: no car within .3 m of a block.
  const walled = (c, { plan }) => {
    const p = local(c.x, c.z), o = OUTLINES[c.body], turn = c.turn - spec.turn, [s, k] = [Math.abs(Math.sin(turn)), Math.abs(Math.cos(turn))];
    const u = s * o.half + k * o.width + .3, v = k * o.half + s * o.width + .3, us = plan.map(q => q[0]), vs = plan.map(q => q[1]);
    return p.x + u > Math.min(...us) && p.x - u < Math.max(...us) && p.z + v > Math.min(...vs) && p.z - v < Math.max(...vs);
  };
  const bodies = [], paints = [], index = (list, v) => { if (!list.includes(v)) list.push(v); return list.indexOf(v); };
  const out = {};
  for (const [tier, roofShare, lotShare] of [['low', .11, .09], ['high', .25, .25]]) {
    const roofs = parkCars(roof, { share: roofShare, entrances: at(roofDoors), avoid: LENOX_DECKS.flatMap(d => at(deckLamps(d)).map(p => [...p, .35])), seed: 11, tier })
      .filter(c => !LENOX_BLOCKS.some(b => b.top > c.y && walled(c, b)));
    // Some aisles run too close for two full bays, so a few cars would stand in each other: the first one stays.
    const lots = parkCars(lot, { share: lotShare, entrances: at(lotDoors), avoid: posts, ground, seed: 12, tier })
      .filter((c, i, all) => !all.slice(0, i).some(o => touch(c, o) || touch(o, c)));
    out[tier] = [...roofs, ...lots].map(c => [index(bodies, c.body), index(paints, c.paint), ...[local(c.x, c.z).x, c.y, local(c.x, c.z).z].map(v => Math.round(100 * v)),
      Math.round(1000 * (c.turn - spec.turn)), ...(c.rise ?? [0, 0]).map(v => Math.round(1000 * v)), c.rise ? c.z < -10500 ? 1 : 2 : 0]);
    console.log(tier, roofs.length, 'on the roofs of', roof.length, 'stalls,', lots.length, 'in the lots of', lot.length);
  }
  // The posts go in the test's own file, so visitors to the strip never download them.
  writeFileSync(join(web, 'src/city/tiles/lenox-posts.test.json'), JSON.stringify(clear.map(([x, z, r]) => { const p = local(x, z); return [p.x, p.z, r].map(v => Math.round(100 * v)); })) + '\n');
  const rows = list => '[\n' + list.map(r => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]';
  writeFileSync(join(web, 'src/city/tiles/lenox-cars.json'), `{\n  "bodies": ${JSON.stringify(bodies)},\n  "paints": ${JSON.stringify(paints)},\n  "low": ${rows(out.low)},\n  "high": ${rows(out.high)}\n}\n`);
} finally { await server.close(); }
