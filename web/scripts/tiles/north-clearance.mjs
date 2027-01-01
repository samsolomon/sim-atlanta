// node web/scripts/tiles/north-clearance.mjs CITY_STRIP_ROOT
// Both tiers use these same two ground packets per leaf. Check the actual
// indexed ballast, including switches, against every triangle it overlaps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Color } from 'three';
import { createServer } from 'vite';

const root = process.argv[2];
const armour = process.argv.includes('--armour');
const pin = JSON.parse(readFileSync(join(root,'pin.json')));


// Height difference is affine within each intersection. Its maximum
// occurs at a vertex of the clipped polygon, including edge crossings.
function check(face, land, result) {
  const [a,b,c] = land;
  const side = (p,q,r) => (q[0]-p[0])*(r[2]-p[2])-(q[2]-p[2])*(r[0]-p[0]);
  const area = side(a,b,c);
  if (!area) return;
  let polygon = face;
  for (const [p,q] of [[a,b],[b,c],[c,a]]) {
    const next = [];
    for (const [i,u] of polygon.entries()) {
      const v = polygon[(i+1)%polygon.length];
      const d = side(p,q,u)*area, e = side(p,q,v)*area;
      if (d>=0) next.push(u);
      if (d*e<0) next.push(u.map((x,k)=>x+(v[k]-x)*d/(d-e)));
    }
    polygon = next;
    if (!polygon.length) return;
  }
  for (const p of polygon) {
    const ground = (side(b,c,p)*a[1]+side(c,a,p)*b[1]+side(a,b,p)*c[1])/area;
    const excess = ground-p[1];
    if (excess>result.excess) Object.assign(result,{excess,x:p[0],z:p[2]});
    result.vertices++;
  }
}

const server = await createServer({root:fileURLToPath(new URL('../../',import.meta.url)),
  configFile:false,define:{__CITY_STRIP__:true},server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}});
try {
  const {northWay} = await server.ssrLoadModule('/src/city/tiles/north-way.ts');
  const {railCut,checkRailTerrain} = await server.ssrLoadModule('/src/city/tiles/north-track.ts');
  const {yieldArmourCoarse} = await server.ssrLoadModule('/src/city/tiles/armour-ground.ts');
  const {geometry,shared} = await server.ssrLoadModule('/src/city/tiles/upload.ts');
  const {Reader} = await server.ssrLoadModule('/src/city/tiles/packets.ts');
  const reader = new Reader(url=>new Response(readFileSync(join(root,url))));
  const signal = new AbortController().signal;
  const {strip} = await reader.open(pin,signal);
  checkRailTerrain(strip.rows);
  const colour = new Color('#786d5e').toArray().map(x=>Math.round(x*255));
  const faces = [];
  if (armour) {
    const {drawArmourTrack}=await server.ssrLoadModule('/src/city/tiles/armour-track.ts');
    const {Builder}=await server.ssrLoadModule('/src/vignette/geom.ts');
    const body=new Builder();
    const {drawFan}=await server.ssrLoadModule('/src/city/tiles/armour-fan.ts');
    drawArmourTrack(body,false,false);
    drawFan(body,false);
    for(let i=0;i<body.pos.length;i+=9) {
      if(colour.every((x,k)=>Math.round(body.col[i+k]*255)===x))
        faces.push([0,3,6].map(k=>body.pos.slice(i+k,i+k+3).map(Math.fround)));
    }
  } else {
    const way = northWay(), g = way.mesh.geometry;
    way.setR16(true); // Omit the host suffix.
    for (let i=0;i<g.drawRange.count;i+=3) {
      const j = g.index.array[i]*3;
      if (!colour.every((x,k)=>Math.round(g.attributes.color[['getX','getY','getZ'][k]](j/3)*255)===x)) continue;
      const face = [0,1,2].map(k=>{
        const n = g.index.array[i+k]*3;
        return Array.from(g.attributes.position.array.subarray(n,n+3));
      });
      faces.push(face);
    }
    way.dispose();
    assert(faces.some(f=>f.some(p=>p[2]<=-7760)) && faces.some(f=>f.some(p=>p[2]>=-6501)));
  }
  assert(faces.length);
  let worst = -Infinity;
  for (const mode of ['terrain','coarse']) {
    const idx = strip.shared[mode==='terrain'?'800':'far800'];
    const index = shared(idx,await reader.packet(idx,signal));
    const seen = new Set();
    const result = {mode,excess:-Infinity,vertices:0};
    const keys = armour ? ['0/40/31','0/41/31'] : ['0/40/30','0/40/31'];
    for (const row of strip.rows.filter(r=>keys.includes(r.key))) {
      const land = geometry(row[mode],await reader.packet(row[mode],signal),index);
      railCut(row.key,land);
      const p = land.attributes.position.array, [x,z] = row.coverage;
      if (armour && mode==='coarse') {
        const original=p.slice();
        yieldArmourCoarse(row,land);
        for(let j=0;j<p.length;j+=3) {
          if (p[j]===0 || p[j+2]===0 || p[j]===(row.coverage[2]-x)*40 || p[j+2]===(row.coverage[3]-z)*40)
            assert.equal(p[j+1],original[j+1],row.key+' shared height');
        }
      }
      for (let i=0;i<index.count;i+=3) {
        const tri = [0,1,2].map(k=>{
          const j = index.array[i+k]*3;
          return [x+p[j]/40,p[j+1]/40-323.8,z+p[j+2]/40];
        });
        const [[a,,b],[c,,d],[e,,f]] = tri;
        const l=Math.min(a,c,e), r=Math.max(a,c,e), n=Math.min(b,d,f), s=Math.max(b,d,f);
        for (const face of faces) {
          if (face.every(v=>v[2]<n)||face.every(v=>v[2]>s)||face.every(v=>v[0]<l)||face.every(v=>v[0]>r)) continue;
          const before=result.vertices;
          check(face,tri,result);
          if (result.vertices>before) seen.add(face);
        }
      }
      land.dispose();
    }
    assert.equal(seen.size,faces.length);
    console.log('Low and High',faces.length,'bed faces',result);
    worst=Math.max(worst,result.excess);
  }
  assert(worst<=0,'Ground above '+(armour?'Armour Yard':'North Line')+' bed by '+worst+' m');
} finally { await server.close(); }
