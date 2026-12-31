import { breathe } from '../../core/slice';
import { FAR_CROWN_SHADES, farCrown } from '../../landscape/far-crown';
import { cellRandom } from '../../vignette/geom';
import type { layout } from './atlas';
import { ExpiredRelease, type Row, type Strip } from './packets';

type Plan = ReturnType<typeof layout>;
export type Reload = (row: Row, draw: (bitmap: ImageBitmap) => void, signal: AbortSignal, retry: boolean) => Promise<void>;
// Low reloads ordinary leaves from PNG. Junctions share a single PNG,
// so retain only the RGB touched by crowns there, in the same readback scratch.
const patchLimit = 20*1024;
type Patch = [left:number, top:number, slot:number];
type Leaf = { row: Row; patch?: Patch; indices: Uint16Array; base: Uint8Array; day: number };

// Hold only the opaque RGB under the marks. Budget one ImageData readback,
// never a second atlas. The two-byte indices include overhangs at leaf cuts.
// The pinned leaves use 451,578 B mixed, about 523 kB uniform and 931,815 B High.
function baseLimit(plan: Plan) { return (plan.height === 1152 ? 1024 : 512) * 1024; }
export function replayBytes(plan: Plan, strip: Strip) {
  // Low retains records and indices. Its scratch holds one decoded PNG
  // instead of an ImageData readback. Encoded bytes have a separate ticket.
  return (plan.patches ? patchLimit : 0) + (plan.height===1152 ? baseLimit(plan) : 0) + 4*192*192 + 2*18000 + strip.overview.bytes - strip.overview.crownOffset;
}

export function circleRecords(strip: Strip, bundle: ArrayBuffer) {
  // Copy the tail so no view keeps the geometry and PNG bundle alive.
  const data = new DataView(bundle.slice(strip.overview.crownOffset));
  let p = 0;
  for (const row of strip.rows) {
    const [x,z,right,bottom] = row.coverage;
    for (let i=0; i<row.crowns; i++,p+=6) {
      const u = data.getUint16(p,true)/10-1000, v = data.getUint16(p+2,true)/10-11300;
      const r = data.getUint8(p+4);
      if (u<x || u>=right || v<z || v>=bottom || !r || r>100 || data.getUint8(p+5)!==i%FAR_CROWN_SHADES)
        throw Error('Invalid strip crown');
    }
  }
  if (p!==data.byteLength || p/6>18000) throw Error('Invalid strip crown count');
  return data;
}

export class CrownReplay {
  private leaves: Leaf[] = [];
  private bytes = 0;
  private count = 0;
  private patchBytes = 0;
  private running = false;
  private life = new AbortController();
  private retry?: ReturnType<typeof setTimeout>;
  onPublish?: () => void;
  private publishedDay: number;
  constructor(private plan: Plan, private ctx: CanvasRenderingContext2D, private data: DataView,
    private target: number, private publish: () => void,
    private restore?: (row: Row, signal: AbortSignal, retry: boolean) => Promise<void>) { this.publishedDay = target; }

  add(row: Row, patch?: Patch) {
    const [x,z,right,bottom] = patch ? [patch[0],patch[1],patch[0]+100,patch[1]+100] : row.coverage;
    const indices = [];
    for (let p=0; p<this.data.byteLength; p+=6) {
      const u = this.data.getUint16(p,true)/10-1000, v = this.data.getUint16(p+2,true)/10-11300;
      const r = this.data.getUint8(p+4)/10;
      if (u+r>x && u-r<right && v+r>z && v-r<bottom) indices.push(p/6);
    }
    this.count += indices.length;
    if (indices.length>2048 || this.count>18000) throw Error('Strip crown budget');
    const leaf = { row, patch, indices: Uint16Array.from(indices), base: new Uint8Array(0), day: this.target };
    this.paint(leaf,true);
    this.leaves.push(leaf);
  }

  // Borrow the atlas indices, but never advance the atlas repaint cursor.
  drawCorner(row: Row, ctx: CanvasRenderingContext2D) {
    const leaf = this.leaves.find(l => !l.patch && l.row.key === row.key);
    if (leaf) this.paint({...leaf},true,ctx);
  }

  private paint(leaf: Leaf, first: boolean, corner?: CanvasRenderingContext2D) {
    const ctx = corner ?? this.ctx, data = this.data;
    const { patch } = leaf;
    const { x,y,size } = corner ? {x:0,y:0,size:256} : patch ? {x:patch[2]*40,y:this.plan.height-40,size:40} : this.plan.cell(leaf.row);
    const [left,top] = patch ?? leaf.row.coverage;
    const sx = patch ? .39 : size/(leaf.row.coverage[2]-left), sz = patch ? .39 : size/800;
    const offset = patch ? .5 : 0;
    const pixels = corner || (this.restore && !patch) ? undefined : ctx.getImageData(x,y,size,size);
    const groups = new Map<string,{ style: ReturnType<typeof farCrown>; indices: number[] }>();
    const boxes = [];
    let bytes = 0;
    for (let shade=0; shade<FAR_CROWN_SHADES; shade++) for (const i of leaf.indices) {
      const p = i*6;
      if (data.getUint8(p+5)!==shade) continue;
      const u = data.getUint16(p,true)/10-1000, v = data.getUint16(p+2,true)/10-11300;
      const r = data.getUint8(p+4)/10;
      const style = farCrown(cellRandom(u,v),corner ? this.publishedDay : this.target,shade);
      let group = groups.get(style.colour);
      if (!group) groups.set(style.colour,group={ style, indices:[] });
      group.indices.push(p);
      if (!pixels) continue;
      // Round outwards with a subpixel guard for rasterizer rounding.
      const a = Math.max(0,Math.floor((u-r-left)*sx+offset-.1)), b = Math.min(size,Math.ceil((u+r-left)*sx+offset+.1));
      const c = Math.max(0,Math.floor((v-r-top)*sz+offset-.1)), d = Math.min(size,Math.ceil((v+r-top)*sz+offset+.1));
      boxes.push({a,b,c,d});
      bytes += (b-a)*(d-c)*3;
    }
    if (pixels) {
      if (first) {
        if (patch) this.patchBytes += bytes;
        else this.bytes += bytes;
        if (this.patchBytes>patchLimit || this.bytes>baseLimit(this.plan)) throw Error('Strip base budget');
        leaf.base = new Uint8Array(bytes);
      }
      let n = 0;
      const rgba = pixels.data;
      for (const {a,b,c,d} of boxes) for (let j=c; j<d; j++) for (let k=a; k<b; k++) {
        const p = (j*size+k)*4;
        // The alpha is the lamp pool: crowns never change it, so it is neither saved nor restored.
        if (first) {
          leaf.base[n++] = rgba[p]; leaf.base[n++] = rgba[p+1]; leaf.base[n++] = rgba[p+2];
        } else {
          rgba[p] = leaf.base[n++]; rgba[p+1] = leaf.base[n++]; rgba[p+2] = leaf.base[n++];
        }
      }
      if (!first) ctx.putImageData(pixels,x,y);
    }
    ctx.save();
    try {
      ctx.beginPath(); ctx.rect(x,y,size,size); ctx.clip();
      // Colour only: the alpha under a crown stays the lamp pool baked there. Evergreen crowns
      // stay green in winter by their colour (landscape/dormancy.ts).
      ctx.globalCompositeOperation = 'source-atop';
      ctx.setTransform(sx,0,0,sz,x+offset-left*sx,y+offset-top*sz);
      // One wash for the union of bare crowns, solid evergreen paths last.
      for (const {style,indices} of [...groups.values()].sort((a,b)=>a.style.opacity-b.style.opacity)) {
        ctx.beginPath();
        for (const p of indices) {
          const u = data.getUint16(p,true)/10-1000, v = data.getUint16(p+2,true)/10-11300;
          const r = data.getUint8(p+4)/10;
          ctx.moveTo(u+r,v);
          ctx.arc(u,v,r,0,2*Math.PI);
        }
        ctx.globalAlpha = style.opacity;
        ctx.fillStyle = style.colour;
        ctx.fill();
      }
      leaf.day = this.target;
    } finally { ctx.restore(); }
  }

  setDay(day: number) {
    if (this.life.signal.aborted || this.target === day) return;
    this.target = day;
    if (!this.running && this.leaves.some(l=>l.day!==day)) void this.refresh();
  }
  private async refresh(delay = 0) {
    clearTimeout(this.retry);
    this.running = true;
    const { signal } = this.life;
    try {
      // A superseding pick revisits any already-painted leaves. Detail
      // visibility only changes indices and never owns the atlas pixels.
      for (;;) {
        await breathe();
        if (signal.aborted) return;
        const start = performance.now();
        do {
          const leaf = this.leaves.find(l=>l.day!==this.target);
          if (!leaf) {
            this.publishedDay = this.target;
            this.publish();
            this.onPublish?.();
            return;
          }
          if (this.restore && !leaf.patch) {
            await this.restore(leaf.row,signal,delay>0);
            if (signal.aborted) return;
            delay = 0;
          }
          this.paint(leaf,false);
        } while (performance.now()-start<2);
      }
    } catch (error) {
      if (signal.aborted) return;
      if (!this.restore) throw error;
      // The immutable pin has gone away. Freeze the last complete texture
      // even when a later date change would otherwise restart the reader.
      if (error instanceof ExpiredRelease) { this.life.abort(); return; }
      // A failed leaf stays dirty. Keep the GPU's last complete season
      // until every cell, including the hidden ones, has caught up.
      const wait = Math.min(5000,delay ? delay*2 : 250);
      this.retry = setTimeout(()=>void this.refresh(wait),wait);
    } finally { this.running = false; }
  }
  dispose() { this.life.abort(); clearTimeout(this.retry); this.leaves.length = 0; }
}
