import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Reader } from './packets';
import { geometry, shared } from './upload';
import { BufferAttribute, BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { railGrid } from './rail-grid.fixture';
import { RailArea } from './rail-area';

function grid(width: 500 | 800, x = 1400) {
  const { p, index } = railGrid(width, (u,v) => 13000 + ((x + u) / 5) % 2 * (v / 5 % 2) * 400);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(p, 3, true));
  geometry.setIndex(new BufferAttribute(index, 1));
  const make = () => new RailArea({ key: 'cell', coverage: [x,-7300,x+width,-6500] }, geometry);
  return { make, p, index };
}

it.each([500,800] as const)('samples both rendered triangles and the closed outer edges at width %i', width => {
  const { make, p } = grid(width);
  const area = make();
  // One raised southeast corner. Bilinear interpolation gives 1.6 m
  // above the base at both interior probes. The drawn diagonal gives 2 m.
  expect(area.groundAt(1401,-7296)).toBeCloseTo(3.2);
  expect(area.groundAt(1404,-7299)).toBeCloseTo(3.2);
  expect(area.groundAt(1402.5,-7297.5)).toBeCloseTo(6.2);
  expect(area.groundAt(1405,-7295)).toBeCloseTo(11.2);
  expect(area.groundAt(1400+width,-6500)).toBeCloseTo(1.2);
  expect(area.groundAt(1400+width+0.001,-6500)).toBeNull();
  expect(area.groundAt(1400,NaN)).toBeNull();
  expect(area.roadHeight(1400,-7300,'ground')).toBeCloseTo(1.2);
  for (const kind of ['bridge','tunnel',undefined] as const)
    expect(area.roadHeight(1400,-7300,kind)).toBeNull();
  p[1] += 40; // Borrowed position buffer, no second height grid.
  expect(area.groundAt(1400,-7300)).toBeCloseTo(2.2);
  area.dispose();
  expect(area.groundAt(1400,-7300)).toBeNull();
});

it('matches the adjacent partial-width cell along the entire seam',()=>{
  const west = grid(800,2200).make(), east = grid(500,3000).make();
  for (let z=-7300;z<=-6500;z+=2.5)
    expect(west.groundAt(3000,z)).toBeCloseTo(east.groundAt(3000,z)!,8);
});

it('rejects a displaced vertex or a different triangle split',()=>{
  const {make,p,index} = grid(800);
  p[3]++;
  expect(make).toThrow('vertex');
  p[3]--;
  index[2]--;
  expect(make).toThrow('diagonal');
});

// The separately staged candidate is never needed for a switch-off release.
// When supplied, validate every actual vertex and both faces of every quad.
it.runIf(process.env.CITY_STRIP_ROOT)('matches the pinned strip at vertices, face centroids and shared edges',async()=>{
  const root = process.env.CITY_STRIP_ROOT!;
  const reader = new Reader(async url => new Response(Uint8Array.from(readFileSync(join(root,String(url))))));
  const signal = new AbortController().signal;
  const {strip} = await reader.open(JSON.parse(readFileSync(join(root,'pin.json'),'utf8')),signal);
  const edges = new Map<string,number>();
  let seams = 0, vertices = 0, faces = 0, worst = 0;
  for (const row of strip.rows) {
    const [x0,z0,x1,z1] = row.coverage;
    const ix = strip.shared[x1-x0];
    const index = shared(ix,await reader.packet(ix,signal));
    const g = geometry(row.terrain,await reader.packet(row.terrain,signal),index);
    const a = new RailArea(row,g);
    const pos = g.getAttribute('position');
    const sample = (x:number,z:number,y:number) => {
      const actual = a.groundAt(x,z);
      if (actual === null) throw Error(row.key+' missed '+x+','+z);
      worst = Math.max(worst,Math.abs(y-actual));
    };
    for (let i=0;i<pos.count;i++) {
      const x = x0 + Math.round(pos.getX(i)*65535)/40, z = z0 + Math.round(pos.getZ(i)*65535)/40;
      const y = pos.getY(i)*65535/40-323.8;
      sample(x,z,y);
      vertices++;
      if (x!==x0 && x!==x1 && z!==z0 && z!==z1) continue;
      const key = x+','+z;
      if (edges.has(key)) {
        expect(y,row.key+' at '+key).toBeCloseTo(edges.get(key)!,6);
        seams++;
      }
      edges.set(key,y);
    }
    for (let i=0;i<index.count;i+=3) {
      let x=0,z=0,y=0;
      for(let j=i;j<i+3;j++) {
        const v=index.getX(j);
        x+=pos.getX(v); z+=pos.getZ(v); y+=pos.getY(v);
      }
      sample(x0+x*65535/120,z0+z*65535/120,y*65535/120-323.8);
      faces++;
    }
    a.dispose();
    g.dispose();
  }
  expect(vertices).toBe(30*161*161+6*101*161);
  expect(faces).toBe(2*160*(30*160+6*100));
  expect(seams).toBeGreaterThan(9000);
  expect(worst).toBeLessThan(1e-7);
},30000);
