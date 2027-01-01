import { BufferAttribute, BufferGeometry, Color, Float16BufferAttribute, Matrix4, Mesh, type Material, type Texture } from 'three';
import type { StripRuntime } from '../../src/city/tiles/runtime';
import { cost } from '../../src/city/tiles/selection';
import { fixedTrunkVeil, winterVeil } from '../../src/trees/winter';
import { farCrown, farCrownDay } from '../../src/landscape/far-crown';
import { winterWood } from '../../src/landscape/season';
import { PAL } from '../../src/vignette/world';

type Ramp = [number,number,number][];
type Pack = { trees:[number,number,number,number][]; ramps:Ramp[]; cuts:number[]; fill:number[][]; depths:Record<number,number>; mask:[number,number][][]; left:number; top:number; count:number; triangles:number; data:string };
type Area = StripRuntime['railAreas'] extends ReadonlyMap<string,infer A> ? A : never;
declare const __PEACHTREE__:Record<string,Pack>;
const packs=__PEACHTREE__;
const surfaces=[PAL.asphalt,'#cec8bb','#d7d5c9','#958e82',PAL.lineYellow,PAL.asphalt,'#aca696','#706c69','#d7d5c9',
  '#896658','#bcb2a0','#ada999','#302c31','#45404a','#e2d8bf','#ffe4a8','#58703d','#71513c','#829749','#58703d'];
const heights=[.03,.16,.048,0,.048,.03,.21,.03,.048,.03,.07,0,0,0,0,0,0,0,0,0];

// Same five-sided, translucent crown and fixed-trunk fitting as NearTrees.
export function lidVeil(trees:Pack['trees'],area:Pick<Area,'groundAt'>,material:Material) {
  const veil=winterVeil(trees.length,5);
  veil.material.clippingPlanes=material.clippingPlanes;
  veil.material.clipShadows=true;
  const matrix=new Matrix4();
  trees.forEach(([x,z,scale,turn],i)=>{
    const y=area.groundAt(x,z)!+.35, h=2+4.2*scale-.35;
    const tree={x,y,z,h,s:2.35*scale/2.3,c:turn/40,form:'mapped' as const};
    veil.setMatrixAt(i,fixedTrunkVeil(matrix,tree,3-.35));
  });
  return veil;
}

// Edge leaves are 500 m across but still 800 m deep.
export function sheetIndex(bounds:Area['bounds'],size:number,u:number,v:number) {
  return Math.round(u*(size-1)/(bounds.maxX-bounds.minX))+
    size*Math.round(v*(size-1)/(bounds.maxZ-bounds.minZ));
}

function build(pack:Pack,area:Area,sheet:HTMLCanvasElement,night:number,day:number) {
  const {left,top,count,triangles,data}=pack;
  if (left!==area.bounds.minX || top!==area.bounds.minZ) throw Error('Peachtree tile mismatch');
  const crown=farCrown(.64,farCrownDay(day),0);
  const bare=crown.opacity<1;
  const raw=atob(data);
  if (raw.length!==5*count+6*triangles) throw Error('Invalid Peachtree packet');
  const word=(i:number)=>raw.charCodeAt(i)+256*raw.charCodeAt(i+1);
  const positions=new Float32Array(3*count), normals=new Int8Array(3*count);
  const colours=new Float16BufferAttribute(new Uint16Array(3*count),3);
  const indices=new Uint16Array(3*triangles);
  const colour=new Color(), size=sheet.width;
  const pixels=night ? sheet.getContext('2d')!.getImageData(0,0,size,size).data : null;
  // The station approach crosses the steep shoulder of the upper road.
  // Grade the bus lane between its own endpoints instead of copying that
  // shoulder into the tunnel. Match the full width at both surface joins.
  const bus=pack.ramps.length===2;
  const profile=bus ? [...pack.ramps[0],...pack.ramps[1].slice().reverse()].map(([x,z])=>
    ({x,z,y:area.groundAt(x,z)!})) : [];
  function busGrade(x:number,z:number,ground:number) {
    for (let i=1;i<profile.length;i++) {
      const a=profile[i-1], b=profile[i], dx=b.x-a.x, dz=b.z-a.z;
      const t=((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz);
      if (t>1 && i<profile.length-1) continue;
      const mix=Math.max(0,Math.min(1,i===1 ? t*4 : i===profile.length-1 ? (1-t)*4 : 1));
      return ground+mix*(a.y+(b.y-a.y)*t-ground);
    }
    return ground;
  }
  for (let i=0;i<count;i++) {
    const u=word(5*i)/50, v=word(5*i+2)/50, layer=raw.charCodeAt(5*i+4);
    const x=left+u, z=top+v, y=area.groundAt(x,z);
    if (y==null || layer>=heights.length) throw Error('Peachtree outside sharp terrain');
    const depth=(pack.depths[i]??0)/100;
    const floor=bus && layer!==6 ? busGrade(x,z,y) : y;
    positions.set([x,floor+heights[layer]-depth,z],3*i);
    normals[3*i+1]=127;
    colour.set(surfaces[layer]).multiplyScalar(layer>=9 ? 1 : 1-.55*(depth/5)**3);
    // The shared track batch has no masonry shader. Mottle the existing
    // ground-grid vertices and give the crossing a little ambient light.
    if (layer===9) {
      colour.multiplyScalar((1+.17*Math.sin(x*31.7+z*73.1))*(1+night*2.6));
    } else if (layer===18 || layer===19) {
      colour.set(crown.colour).multiplyScalar(layer===18 ? 1.17 : .82);
    } else if (layer===16) {
      colour.lerp(new Color('#88755c'),winterWood(day));
    }
    if (pixels && layer<11) {
      const k=sheetIndex(area.bounds,size,u,v);
      const a=pixels[k*4+3]/255;
      // Surface lamps do not shine through the tunnel lid.
      const glow=a<.49 ? 0 : night*(2*(1-a))**2.2*Math.max(0,1-depth/5);
      colour.r*=1+41*glow;
      colour.g*=1+15.6*glow;
      colour.b*=1+2.5*glow;
    }
    if (night && (layer===5 || layer===8 || layer===7 || layer===11 || layer===14 || layer===15)) {
      let intensity=layer===15 ? 55 : 0;
      for (const ramp of pack.ramps) {
        const [a,b]=ramp.at(-1)!;
        intensity=Math.max(intensity,Math.exp(-((x-a)**2+(z-b)**2)/87)*(layer===5 ? 2.5 : layer===8 ? 1 : 8));
      }
      colour.r*=1+night*intensity;
      colour.g*=1+night*intensity*.56;
      colour.b*=1+night*intensity*.19;
    }
    colours.setXYZ(i,colour.r,colour.g,colour.b);
  }
  let used=0;
  for (let i=0;i<indices.length;i+=3) {
    const at=5*count+2*i, first=word(at);
    if (bare && raw.charCodeAt(5*first+4)>=18) continue;
    indices[used++]=first;
    indices[used++]=word(at+2);
    indices[used++]=word(at+4);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(positions,3));
  g.setAttribute('normal',new BufferAttribute(normals,3,true));
  g.setAttribute('color',colours);
  g.setIndex(new BufferAttribute(indices,1));
  g.setDrawRange(0,used);
  return g;
}

// The rail grid stays intact. Only ground traffic on the four exposed
// approaches follows the lower grade, and only while its leaf is admitted.
export const activeRamps=new WeakMap<object,Ramp[]>();
export let rampRevision=0;
export function approachDrop(ramps:Ramp[],x:number,z:number) {
  let best=5.5**2, drop=0;
  for (const line of ramps) for (let i=1;i<line.length;i++) {
    const [a,b,start]=line[i-1], [c,d,end]=line[i];
    const dx=c-a, dz=d-b;
    const t=((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz);
    if ((i===1 && t<0) || (i===line.length-1 && t>1.01)) continue;
    const u=Math.max(0,Math.min(1,t));
    const r=(x-a-u*dx)**2+(z-b-u*dz)**2;
    if (r<best) {
      best=r;
      drop=start+u*(end-start);
    }
  }
  return drop;
}

// Only the sharp tunnel leaves have openings. Never modify shared grid
// indices or the original land buffers borrowed by the rail sampler.
export function openApproaches(source:BufferGeometry, pack:Pick<Pack,'cuts'|'fill'>) {
  const g=new BufferGeometry(), base=source.attributes.position.count, cells=base/161-1;
  const index=source.index!.array;
  if ((cells!==160 && cells!==100) || index.length!==cells*160*6)
    throw Error('Unexpected Phipps terrain');
  const skip=new Set(pack.cuts);
  const out=new Uint16Array(index.length+3*(pack.fill.length-skip.size));
  let j=0;
  for (let i=0;i<index.length;i++) if (!skip.has(Math.floor(i/3))) out[j++]=index[i];
  for (let i=0;i<3*pack.fill.length;i++) out[j++]=base+i;
  g.setIndex(new BufferAttribute(out,1));
  for (const [name,attr] of Object.entries(source.attributes)) {
    const {array,itemSize}=attr;
    const Type=array instanceof Int8Array ? Int8Array : Uint16Array;
    const values=new Type(array.length+3*pack.fill.length*itemSize);
    values.set(array);
    let k=array.length;
    for (const [face,...points] of pack.fill) {
      const cell=Math.floor(face/2);
      for (let i=0;i<6;i+=2) {
        const x=points[i]/250-cell%cells, z=points[i+1]/250-Math.floor(cell/cells);
        const [a,b,c]=face%2 ? [1-x,z,x-z] : [1-z,z-x,x];
        for (let d=0;d<itemSize;d++) {
          const at=(n:number)=>array[index[face*3+n]*itemSize+d];
          values[k++]=Math.round(a*at(0)+b*at(1)+c*at(2));
        }
      }
    }
    g.setAttribute(name,new BufferAttribute(values,itemSize,attr.normalized));
  }
  return g;
}

// Preserve the original pixels including the lamp alpha. The sheet can
// survive a dropped road reservation or get reused on a later publication.
function maskSheet(pack:Pack,map:Texture,sheet:HTMLCanvasElement) {
  const scale=(sheet.width-1)/800;
  const pixel=(v:number)=>v*scale+.5;
  let x=sheet.width,y=sheet.height,r=0,b=0;
  for (const ring of pack.mask) for (const [u,v] of ring) {
    x=Math.min(x,Math.floor(pixel(u)));
    y=Math.min(y,Math.floor(pixel(v)));
    r=Math.max(r,Math.ceil(pixel(u)));
    b=Math.max(b,Math.ceil(pixel(v)));
  }
  const w=Math.max(0,r-x), h=Math.max(0,b-y);
  return {bytes:4*w*h,apply() {
    if (!w || !h) return ()=>{};
    const ctx=sheet.getContext('2d')!, saved=ctx.getImageData(x,y,w,h);
    const bins=new Map<number,number>();
    let best=0,lawn=0;
    for (let i=0;i<saved.data.length;i+=16) {
      const red=saved.data[i],green=saved.data[i+1],blue=saved.data[i+2];
      if (green<=red || green<=blue || green<95) continue;
      const key=(red<<16)|(green<<8)|blue, n=1+(bins.get(key)??0);
      bins.set(key,n);
      if (n>best) { best=n; lawn=key; }
    }
    if (!best) return ()=>{};
    ctx.save();
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle='#'+lawn.toString(16).padStart(6,'0');
    ctx.beginPath();
    for (const ring of pack.mask) {
      ctx.moveTo(pixel(ring[0][0]),pixel(ring[0][1]));
      for (const [u,v] of ring) ctx.lineTo(pixel(u),pixel(v));
      ctx.closePath();
    }
    ctx.fill('evenodd');
    ctx.restore();
    map.needsUpdate=true;
    return ()=>{
      if (sheet.width && sheet.height && map.image===sheet) {
        if (pack.left===2200 && pack.top===-10500) {
          // Never overwrite Lenox's independent crop with a stale copy.
          const cutX=Math.floor((sheet.width-1)*.58), cutY=Math.floor((sheet.width-1)*.19);
          if (x<cutX) ctx.putImageData(saved,x,y,0,0,cutX-x,h);
          if (y<cutY) ctx.putImageData(saved,x,y,0,0,w,cutY-y);
        } else ctx.putImageData(saved,x,y);
        map.needsUpdate=true;
      }
    };
  }};
}

// Each publication owns its ground sampler. Retire the mesh even when
// the next publication happens to have the same keys.
export class PeachtreeStudy {
  private active=new Map<string,{area:Area;night:number;day:number;drop:()=>void}>();
  clear() {
    for (const item of this.active.values()) item.drop();
    this.active.clear();
  }
  update(runtime:StripRuntime,parent:Mesh|undefined,night:number,day:number) {
    const enabled=parent && runtime.selection.tier==='high' &&
      new URLSearchParams(location.search).get('modelledRoads')==='1';
    for (const [key,item] of this.active) {
      if (enabled && item.area===runtime.railAreas.get(key) && night===item.night && day===item.day) continue;
      item.drop();
      this.active.delete(key);
    }
    if (!enabled) return;
    for (const [key,area] of runtime.railAreas) {
      const pack=packs[key];
      if (!pack || this.active.has(key)) continue;
      const tile=runtime.detail?.getObjectByName(key) as Mesh|undefined;
      const map=(tile?.material as {map?:Texture})?.map;
      if (!tile || !map) continue;
      const sheet=map.image as HTMLCanvasElement|undefined;
      if (!sheet) continue;
      const id='near/peachtree/'+key;
      const mask=maskSheet(pack,map,sheet);
      const extra=pack.fill.length-pack.cuts.length;
      const land=pack.cuts.length ? 2*(13*(tile.geometry.attributes.position.count+3*pack.fill.length)+6*(tile.geometry.index!.count/3+extra)) : 0;
      const bare=pack.trees.length>0 && farCrown(.64,farCrownDay(day),0).opacity<1;
      // Hold room through the season swap. Each 10-face veil replaces
      // a 12-face opaque crown. Charge geometry and both matrix copies.
      const veilBytes=pack.trees.length ? 2*(18*32+30*2+64*pack.trees.length) : 0;
      const bytes=mask.bytes+land+2*(21*pack.count+6*pack.triangles)+veilBytes;
      const draws=pack.trees.length ? 2 : 1;
      const resident=cost(bytes,pack.triangles+extra,draws);
      const scratch=2*(5*pack.count+6*pack.triangles)+(night ? sheet.width**2*4 : 0);
      if (!runtime.selection.charge(id,cost(bytes+scratch,pack.triangles+extra,draws))) continue;
      try {
        const mesh=new Mesh(build(pack,area,sheet,night,day),parent.material);
        const veil=bare ? lidVeil(pack.trees,area,tile.material as Material) : undefined;
        if (veil) mesh.add(veil);
        const original=tile.geometry;
        const cut=pack.cuts.length ? openApproaches(original,pack) : undefined;
        const restore=mask.apply();
        if (cut) {
          tile.geometry=cut;
          if (pack.ramps.length===4) {
            // The camera study joins both approach pairs under the lid.
            const links=[0,2].map(i=>[pack.ramps[i].at(-1)!,pack.ramps[i+1].at(-1)!]);
            activeRamps.set(area,[...pack.ramps,...links]);
          }
          rampRevision++;
        }
        mesh.name=id;
        parent!.add(mesh);
        runtime.selection.charge(id,resident);
        this.active.set(key,{area,night,day,drop() {
          if (cut && tile.geometry===cut) tile.geometry=original;
          if (cut && activeRamps.delete(area)) rampRevision++;
          cut?.dispose();
          restore();
          veil?.geometry.dispose();
          veil?.material.dispose();
          veil?.dispose();
          mesh.removeFromParent();
          mesh.geometry.dispose();
          runtime.selection.release(id);
        }});
      } catch (error) {
        runtime.selection.release(id);
        throw error;
      }
    }
  }
}
