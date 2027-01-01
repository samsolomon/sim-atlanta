import { BufferAttribute, BufferGeometry, Color, Float16BufferAttribute, Mesh, type Texture } from 'three';
import type { StripRuntime } from '../../src/city/tiles/runtime';
import { cost } from '../../src/city/tiles/selection';
import { PAL } from '../../src/vignette/world';

type Pack = { left:number; top:number; count:number; triangles:number; data:string };
type Area = StripRuntime['railAreas'] extends ReadonlyMap<string,infer A> ? A : never;
declare const __PEACHTREE__:Record<string,Pack>;
const packs=__PEACHTREE__;
const surfaces=[PAL.asphalt,'#cec8bb','#d7d5c9','#958e82'];
const heights=[.03,.16,.048,0];

function build(pack:Pack,area:Area,sheet:HTMLCanvasElement,night:number) {
  const {left,top,count,triangles,data}=pack;
  if (left!==area.bounds.minX || top!==area.bounds.minZ) throw Error('Peachtree tile mismatch');
  const raw=atob(data);
  if (raw.length!==5*count+6*triangles) throw Error('Invalid Peachtree packet');
  const word=(i:number)=>raw.charCodeAt(i)+256*raw.charCodeAt(i+1);
  const positions=new Float32Array(3*count), normals=new Int8Array(3*count);
  const colours=new Float16BufferAttribute(new Uint16Array(3*count),3);
  const indices=new Uint16Array(3*triangles);
  const colour=new Color(), size=sheet.width;
  const pixels=night ? sheet.getContext('2d')!.getImageData(0,0,size,size).data : null;
  for (let i=0;i<count;i++) {
    const u=word(5*i)/50, v=word(5*i+2)/50, layer=raw.charCodeAt(5*i+4);
    const x=left+u, z=top+v, y=area.groundAt(x,z);
    if (y==null || layer>=heights.length) throw Error('Peachtree outside sharp terrain');
    positions.set([x,y+heights[layer],z],3*i);
    normals[3*i+1]=127;
    colour.set(surfaces[layer]);
    if (pixels) {
      const k=Math.round(u*(size-1)/800)+size*Math.round(v*(size-1)/800);
      const a=pixels[k*4+3]/255;
      const glow=a<.49 ? 0 : night*(2*(1-a))**2.2;
      colour.r*=1+41*glow;
      colour.g*=1+15.6*glow;
      colour.b*=1+2.5*glow;
    }
    colours.setXYZ(i,colour.r,colour.g,colour.b);
  }
  for (let i=0;i<indices.length;i++) indices[i]=word(5*count+2*i);
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(positions,3));
  g.setAttribute('normal',new BufferAttribute(normals,3,true));
  g.setAttribute('color',colours);
  g.setIndex(new BufferAttribute(indices,1));
  return g;
}

// Each publication owns its ground sampler. Retire the mesh even when
// the next publication happens to have the same keys.
export class PeachtreeStudy {
  private active=new Map<string,{area:Area;night:number;drop:()=>void}>();
  clear() {
    for (const item of this.active.values()) item.drop();
    this.active.clear();
  }
  update(runtime:StripRuntime,parent:Mesh|undefined,night:number) {
    const enabled=parent && runtime.selection.tier==='high' &&
      new URLSearchParams(location.search).get('modelledRoads')==='1';
    for (const [key,item] of this.active) {
      if (enabled && item.area===runtime.railAreas.get(key) && night===item.night) continue;
      item.drop();
      this.active.delete(key);
    }
    if (!enabled) return;
    for (const [key,area] of runtime.railAreas) {
      const pack=packs[key];
      if (!pack || this.active.has(key)) continue;
      const tile=runtime.detail?.getObjectByName(key) as Mesh|undefined;
      const sheet=(tile?.material as {map?:Texture})?.map?.image as HTMLCanvasElement|undefined;
      if (!sheet) continue;
      const id='near/peachtree/'+key;
      const bytes=2*(21*pack.count+6*pack.triangles);
      const resident=cost(bytes,pack.triangles,1);
      const scratch=2*(5*pack.count+6*pack.triangles)+(night ? sheet.width**2*4 : 0);
      if (!runtime.selection.charge(id,cost(bytes+scratch,pack.triangles,1))) continue;
      try {
        const mesh=new Mesh(build(pack,area,sheet,night),parent.material);
        mesh.name=id;
        parent!.add(mesh);
        runtime.selection.charge(id,resident);
        this.active.set(key,{area,night,drop() {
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
