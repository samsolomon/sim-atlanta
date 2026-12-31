import { paintCut } from './north-crossings';
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, type Material, Mesh, SRGBColorSpace } from 'three';
import { groundMaterial } from '../../terrain/model';
import type { Row } from './packets';
import type { Tier } from './selection';
import { CrownReplay, type Reload } from './crowns';
import { Skyline } from './skyline';
import { place } from './upload';

export type Packing = 'mixed' | 'uniform' | 'high';
export function packing(tier: Tier, uniform = false): Packing {
  return tier === 'high' ? 'high' : uniform ? 'uniform' : 'mixed';
}
export function layout(setting: Packing, corners = false) {
  const width = setting === 'mixed' ? 864 : setting === 'uniform' ? 768 : 1152;
  const height = setting === 'mixed' ? 576 : width;
  const patches = corners && setting==='mixed';
  return { width, height:height+(patches ? 40 : 0), patches, cell(row: Row) {
    const col = (row.coverage[0]+1000)/800, line = (row.coverage[1]+11300)/800;
    if (setting === 'mixed') {
      // A nine-by-six grid. Six double-size join cells fill the upper left.
      if (line === 5) return { x: col%3*192, y: Math.floor(col/3)*192, size: 192 };
      const i = line*6 + col;
      return i < 12 ? { x: 576 + i%3*96, y: Math.floor(i/3)*96, size: 96 }
        : { x: (i-12)%9*96, y: 384 + Math.floor((i-12)/9)*96, size: 96 };
    }
    const size = width/6;
    return { x: col*size, y: line*size, size };
  }};
}

declare const __CITY_STRIP__: boolean;
type Night = { value: number };
function surface(width: number, height: number, read = false, night: Night = { value: 0 }) {
  if (!__CITY_STRIP__) throw Error('Strip paint disabled');
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d',{ willReadFrequently: read })!;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  map.name = 'Buckhead candidate paint';
  // The second uniform controls contour lines: off on these sheets. The last lights the lamp
  // pools baked into their alpha; the rest of the night comes from the scene, as on the host ground.
  const material = groundMaterial(map, { value: 0 }, 323.8, night);
  return {ctx, map, material, release() {
    material.dispose();
    map.dispose();
    canvas.width = canvas.height = 0;
  }};
}

// Packet UVs are addresses in the original 65535 m board, north at the top.
// Match the study's half-texel inset and extend its last interior road pixel.
export function paintChild(row: Row, bitmap: ImageBitmap, night?: Night) {
  const size = bitmap.width;
  const slot = surface(size,size,false,night);
  const {ctx,map} = slot;
  const [x,z,right,bottom] = row.coverage;
  function redraw(bitmap: ImageBitmap, crowns?: CrownReplay) {
    ctx.clearRect(0,0,size,size);
    ctx.drawImage(bitmap,0,0);
    paintCut(ctx,row,0,0,size);
    // Cleared first: the sheet's alpha is data, so nothing may blend with what is there.
    if (bottom === -6500) {
      ctx.clearRect(0,size-1,size,1);
      ctx.drawImage(bitmap,0,size-2,size,1,0,size-1,size,1);
    }
    crowns?.drawCorner(row,ctx);
    map.needsUpdate = true;
  }
  redraw(bitmap);
  map.repeat.set(65535*(size-1)/((right-x)*size),65535*(size-1)/(800*size));
  map.offset.set(.5/size-(x+30600)*map.repeat.x/65535,1-.5/size-(32100-z)*map.repeat.y/65535);
  return { material: slot.material, release: slot.release, redraw };
}

type Cell = {row: Row; land: BufferGeometry};
export type Tile = {
  savedUV?: Uint16Array;
  mesh: Mesh; offset: number; count: number; indices: Uint16Array; start: number; shown: boolean;
};

// Four contiguous cells fit the 16-bit position scale (1600 m < 1638 m).
// One land draw per block, adjacent skylines share a draw. Switch the
// outgoing index ranges synchronously so no frame sees two ground surfaces.
export class Atlas {
  readonly skyline = new Skyline();
  road?: import('./strip-road').StripRoad;
  readonly tiles = new Map<string,Tile>();
  private blocks = new Map<string,Cell[]>();
  private sheet;
  crowns?: CrownReplay;
  constructor(private plan: ReturnType<typeof layout>, night?: Night) {
    this.sheet = surface(plan.width,plan.height,true,night);
  }
  season(data: DataView, day: number, reload?: Reload) {
    this.crowns = new CrownReplay(this.plan,this.sheet.ctx,data,day,()=>{ this.sheet.map.needsUpdate = true; },
      reload && ((row,signal,retry)=>reload(row,bitmap=>this.drawBase(row,bitmap),signal,retry)));
  }
  paintCorners(image: ImageBitmap, rows: Row[]) {
    if (!this.plan.patches || image.width!==800 || image.height!==40) throw Error('Invalid junction sheet');
    this.sheet.ctx.drawImage(image,0,this.plan.height-40);
    for (const row of rows) for (const patch of row.patches ?? []) this.crowns?.add(row,patch);
    this.sheet.map.needsUpdate = true;
  }
  private drawBase(row: Row, bitmap: ImageBitmap) {
    const {x,y,size} = this.plan.cell(row);
    this.sheet.ctx.clearRect(x,y,size,size);
    this.sheet.ctx.drawImage(bitmap,x,y,size,size);
    paintCut(this.sheet.ctx,row,x,y,size);
  }
  add(row: Row, land: BufferGeometry, bitmap: ImageBitmap) {
    this.drawBase(row,bitmap);
    this.crowns?.add(row);
    const [u,v] = row.coverage;
    const key = Math.floor((u+1000)/1600)+','+Math.floor((v+11300)/1600);
    const cells = this.blocks.get(key) ?? [];
    cells.push({row,land});
    this.blocks.set(key,cells);
  }
  publish(group: Group) {
    for (const cells of this.blocks.values()) {
      const first = cells.reduce((a,b)=>a.row.coverage[0]+a.row.coverage[1] < b.row.coverage[0]+b.row.coverage[1] ? a : b);
      const [left,top] = first.row.coverage;
      const vertices = cells.reduce((sum,c)=>sum+c.land.attributes.position.count,0);
      if (vertices>=65535) throw Error('Oversize strip block');
      const positions = new Uint16Array(3*vertices), normals = new Int8Array(3*vertices);
      const uv = new Uint16Array(2*vertices);
      const index = new Uint16Array(cells.reduce((sum,c)=>sum+c.land.index!.count,0));
      const g = new BufferGeometry();
      g.setAttribute('position',new BufferAttribute(positions,3,true));
      g.setAttribute('normal',new BufferAttribute(normals,3,true));
      g.setAttribute('uv',new BufferAttribute(uv,2,true));
      g.setIndex(new BufferAttribute(index,1));
      place(group,first.row,g,this.sheet.material,true);
      const mesh = group.children.at(-1) as Mesh;
      mesh.name = 'atlas/'+first.row.key;
      let offset=0, start=0;
      for (const {row,land} of cells) {
        const [a,b,right] = row.coverage;
        const {x,y,size} = this.plan.cell(row);
        const p = land.attributes.position.array, count = land.attributes.position.count;
        normals.set(land.attributes.normal.array,3*offset);
        for (let i=0;i<count;i++) {
          const k=i+offset,u=p[i*3],v=p[i*3+2];
          if (u>(right-a)*40 || v>32000) throw Error('Outside strip cell');
          positions[k*3] = u+(a-left)*40;
          positions[k*3+1] = p[i*3+1];
          positions[k*3+2] = v+(b-top)*40;
          const chart = land.attributes.uv.array;
          if (this.plan.patches && chart[i*2]<12800) {
            uv[k*2] = Math.round(65535*chart[i*2]/(16*this.plan.width));
            uv[k*2+1] = Math.round(65535*(40-chart[i*2+1]/16)/this.plan.height);
            continue;
          }
          uv[k*2] = Math.round(65535*(x+.5+u*(size-1)/((right-a)*40))/this.plan.width);
          uv[k*2+1] = Math.round(65535*(1-(y+.5+v*(size-1)/32000)/this.plan.height));
        }
        const indices = land.index!.array;
        if (!(indices instanceof Uint16Array)) throw Error('Invalid coarse index');
        this.tiles.set(row.key,{mesh,offset,count,indices,start,shown:false});
        offset+=count;
        start+=indices.length;
      }
      // The index changes with visibility. Keep bounds over all four cells.
      g.computeBoundingSphere();
    }
    this.blocks.clear();
    this.show(new Set());
  }
  show(hidden: Set<string>, paints = new Map<string,Material>()) {
    const changed = new Set<Mesh>();
    for (const [key,t] of this.tiles) {
      const on = !hidden.has(key);
      if (t.shown===on && !t.savedUV && !paints.has(key)) continue;
      changed.add(t.mesh);
      t.shown = on;
      if (t.savedUV || paints.has(key)) {
        // A junction can have its own chart. Restore its exact addresses
        // when returning to the atlas, even if the season changed meanwhile.
        const { uv, position } = t.mesh.geometry.attributes;
        const chart = (uv.array as Uint16Array).subarray(2*t.offset,2*(t.offset+t.count));
        if (paints.has(key)) {
          t.savedUV ??= chart.slice();
          for (let i=0;i<t.count;i++) {
            const p = (t.offset+i)*3;
            chart[2*i] = 30600 + t.mesh.position.x + Math.round(position.array[p]/40);
            chart[2*i+1] = 32100 - t.mesh.position.z - Math.round(position.array[p+2]/40);
          }
        } else {
          chart.set(t.savedUV!);
          t.savedUV = undefined;
        }
        uv.needsUpdate = true;
      }
    }
    // Pack atlas ranges first. Splitting in place around a painted cell
    // would submit the surrounding atlas twice. Reuse the same index.
    for (const mesh of changed) {
      const g = mesh.geometry, attr = g.index!;
      const materials: Material[] = [this.sheet.material];
      g.clearGroups();
      let start = 0;
      for (const painted of [false,true]) {
        for (const [key,t] of this.tiles) {
          if (t.mesh!==mesh || paints.has(key)!==painted) continue;
          if (painted) {
            if (materials.length===1 && start) g.addGroup(0,start,0);
            g.addGroup(start,t.indices.length,materials.length);
            materials.push(paints.get(key)!);
          }
          t.start = start;
          for (const index of t.indices) attr.array[start++] = t.shown ? t.offset+index : 0;
        }
      }
      mesh.material = materials.length===1 ? materials[0] : materials;
      attr.needsUpdate = true;
    }
  }
  dispose() {
    for (const mesh of new Set([...this.tiles.values()].map(t=>t.mesh))) mesh.geometry.dispose();
    this.road?.mesh.geometry.dispose();
    this.tiles.clear();
    this.blocks.clear();
    this.crowns?.dispose();
    this.sheet.release();
  }
}
