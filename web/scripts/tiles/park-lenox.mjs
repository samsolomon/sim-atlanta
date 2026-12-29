// node web/scripts/tiles/park-lenox.mjs STALLS.json STRIP_WORLD
// Lays out the places where Lenox's cars park (tiles/lenox-cars.ts deals the cars) and writes web/src/city/tiles/lenox-cars.json and the test's lenox-posts.test.json. STALLS comes from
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
  const { bodySize, carGap, lightShapes, parkedMatrix, settle, standIn, takeStalls } = await load('city/parked-cars.ts'), { LENOX_BLOCKS, LENOX_DECKS, LENOX_RAMPS, LENOX_FRAME, deckLamps } = await load('models/landmarks/lenox-square.ts');
  const { lenoxSpec } = await load('city/tiles/lenox-square.ts'), { lenoxLot } = await load('city/tiles/lenox-cars.ts'), { outlineOf } = await load('city/parked-forms.ts');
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
    // A lot car waits for the one ground tile it is listed with, so none stands across two.
    if (Math.abs(z + 10500) < 3.5) continue;
    lot.push({ x, y: 0, z, dx, dz, depth: 5.5 });
  }
  const roof = LENOX_DECKS.flatMap(({ plan: [[u0, v0], , [u1, v1]], top }, deck) => {
    const out = [];
    for (let a = v0 + 10; a < v1 - 6; a += 17) for (const [v, dz] of [[a - 2.75, -1], [a + 8.75, 1]]) {
      if (v - 2.75 < v0 + .4 || v + 2.75 > v1 - .4) continue;
      for (let u = u0 + 6; u < u1 - 5; u += 2.7)
        if (!LENOX_RAMPS.some(r => u > r[0][0] - 1.6 && u < r[2][0] + 1.6 && v > r[0][1] - 3 && v < r[2][1] + 3))
        {
          const p = map(u, v), q = map(u, v + dz);
          out.push({ x: p.x, y: top + .02, z: p.z, dx: q.x - p.x, dz: q.z - p.z, depth: 5.5, deck });
        }
    }
    return out;
  });
  // One front-lot stall stays empty: a car there stands 5 m from the pole, but its lamp hides the car from the front.
  const posts = [...clear, [2632.93, -10547.89, .5]], at = list => list.map(([u, v]) => { const p = map(u, v); return [p.x, p.z]; });
  // The mall's doors, by eye from the plan.
  const roofDoors = [[96, -40], [96, 10], [96, 60], [97, 90], [-44, 40], [-44, 100], [0, 168]];
  const lotDoors = [[27, -206], [-22, -170], [84, -150], [120, -198], [161, -120], [-160, -50], [-100, -96]];
  // The west decks run on under the mall's blocks, whose walls rise through them: no car within .3 m of a block.
  const walled = (c, { plan }) => {
    const o = bodySize(c.body), [s, k] = [Math.abs(Math.sin(c.turn)), Math.abs(Math.cos(c.turn))];
    const u = s * o.half + k * o.width + .3, v = k * o.half + s * o.width + .3, us = plan.map(q => q[0]), vs = plan.map(q => q[1]);
    return c.x + u > Math.min(...us) && c.x - u < Math.max(...us) && c.z + v > Math.min(...vs) && c.z - v < Math.max(...vs);
  };
  // How far any wheel stands off the ground once the car has its own slip and turn: a stall can be flat at its middle and meet a bank at its end.
  const off = c => {
    const stands = parkedMatrix(c), { wheel } = outlineOf(c.body), ends = [wheel.front, wheel.rear].map(z => Math.sign(z) * (Math.abs(z) + wheel.r / 2));
    return Math.max(...ends.flatMap(z => [[wheel.x, z], [-wheel.x, z]]).map(([wide, along]) => {
      const p = new Vector3(wide, 0, along).applyMatrix4(stands), q = map(p.x, p.z);
      return Math.abs(p.y - ground(q.x, q.z));
    }));
  };
  const WHEEL_OFF_M = .08;
  const bodies = lightShapes(), long = body => Math.ceil(200 * bodySize(body).half), out = {};
  const lengths = [...new Set(bodies.map(long))].sort((a, b) => b - a);
  for (const [tier, roofShare, lotShare] of [['low', .11, .09], ['high', .25, .25]]) {
    const lamps = LENOX_DECKS.flatMap(d => at(deckLamps(d)).map(p => [...p, .35]));
    const taken = [...takeStalls(roof, { share: roofShare, entrances: at(roofDoors), avoid: lamps, seed: 11 }).map(i => roof[i]),
      ...takeStalls(lot, { share: lotShare, entrances: at(lotDoors), avoid: posts, seed: 12 }).flatMap(i => settle(lot[i], ground) ?? [])];
    const part = s => s.deck ?? LENOX_DECKS.length + (s.z < -10500 ? 0 : 1);
    const lots = Array.from({ length: LENOX_DECKS.length + 2 }, (_, p) => ({ row: Math.max(0, p - LENOX_DECKS.length + 1), stalls: taken.filter(s => part(s) === p).map(s => {
      const { x, z } = local(s.x, s.z), turn = Math.atan2(s.dx, s.dz) - spec.turn;
      return [...[x, s.y, z].map(v => Math.round(100 * v)), ...[turn, ...(s.rise ?? [0, 0])].map(v => Math.round(1000 * v)), lengths[0]];
    }) }));
    // Any car in the catalogue may be dealt to a stall, now or later. So every one is stood in every stall, off the walls and beside every
    // car the stalls around may hold. A stall that is too tight takes shorter cars, or stays empty.
    const kept = [];
    let dropped = 0, short = 0, worst = 0;
    lots.forEach((mine, p) => {
      mine.stalls = mine.stalls.filter(row => {
        const { stalls: [stall], number, seed } = lenoxLot(tier, { row: mine.row, stalls: [row] }, p);
        const all = bodies.map(body => ({ ...standIn(stall, number(stall), seed, body), long: long(body) }));
        const beside = kept.filter(k => Math.abs(k.stall.y - stall.y) < 3 && Math.hypot(k.stall.x - stall.x, k.stall.z - stall.z) < 8).flatMap(k => k.cars);
        const fits = c => !(mine.row === 0 && LENOX_BLOCKS.some(b => b.top > c.y && walled(c, b))) && (mine.row === 0 || off(c) <= WHEEL_OFF_M) && beside.every(o => carGap(c, o) >= .05);
        if (mine.row) worst = Math.max(worst, ...all.map(off));
        const longest = lengths.find(l => all.every(c => c.long > l || fits(c)));
        if (!longest) return void dropped++;
        if (longest < lengths[0]) short++;
        row[6] = longest;
        kept.push({ stall, cars: all.filter(c => c.long <= longest) });
        return true;
      });
    });
    out[tier] = lots;
    console.log(tier, lots.map(l => l.stalls.length).join(' '), 'stalls;', dropped, 'too tight for any car,', short, 'for shorter ones, of', roof.length, 'roof and', lot.length, 'lot stalls; worst wheel before the check', worst.toFixed(3), 'm');
  }
  // The posts go in the test's own file, so visitors to the strip never download them.
  writeFileSync(join(web, 'src/city/tiles/lenox-posts.test.json'), JSON.stringify(clear.map(([x, z, r]) => { const p = local(x, z); return [p.x, p.z, r].map(v => Math.round(100 * v)); })) + '\n');
  const lots = list => '[\n' + list.map(({ row, stalls }) => `    { "row": ${row}, "stalls": [\n${stalls.map(r => '      ' + JSON.stringify(r)).join(',\n')}\n    ] }`).join(',\n') + '\n  ]';
  writeFileSync(join(web, 'src/city/tiles/lenox-cars.json'), `{\n  "low": ${lots(out.low)},\n  "high": ${lots(out.high)}\n}\n`);
} finally { await server.close(); }
