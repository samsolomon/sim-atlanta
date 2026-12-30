// Low camera trial only. Keep the existing vertex pool and the exact order
// of the kit's triangles. Store one 25 m interval per near face in the four
// affected runs so the vertex arrays can still leave after upload.
import type { RoadPacket } from './strip-road';

const cells = new Set(['0/41/29','0/41/30','0/42/30','0/41/31']);
const origin = -11300, step = 25, enter = 350, exit = 360;
export interface PaintProof { hash: string; peak: number; bytes: number }
declare const __LOW_PAINT_PROOF__: PaintProof | null;

export function paintTrial(tier: string) {
  return tier === 'low' && typeof __LOW_PAINT_PROOF__ !== 'undefined' ? __LOW_PAINT_PROOF__ : null;
}

export function paintBytes(spec: RoadPacket) {
  return spec.runs.reduce((n,r)=>n+(cells.has(r.key) ? r.near : 0),0);
}

export class LanePaint {
  // Three bytes per triangle. Zero as the last bound denotes a solid.
  readonly bands: Uint8Array;
  constructor(indices: Uint16Array, position: Float32Array, color: Uint8Array) {
    const bands = this.bands = new Uint8Array(indices.length);
    for (let j=0;j<indices.length;j+=3) {
      const red = color[3*indices[j]];
      if (red!==218 && red!==202) continue;
      let a = Infinity, b = -Infinity;
      for (let k=j;k<j+3;k++) {
        if (color[3*indices[k]]!==red) throw Error('Mixed lane paint');
        const z = (position[3*indices[k]+2]-origin)/step;
        a = Math.min(a,Math.floor(z));
        b = Math.max(b,Math.ceil(z));
      }
      if (!(a>=0 && b>0 && b<=255)) throw Error('Invalid lane paint span');
      bands[j] = a;
      bands[j+1] = b;
    }
  }

  private active = false;
  private lastZ = NaN;
  update(z: number, sharp: boolean) {
    if (sharp===this.active && (!sharp || z===this.lastZ)) return false;
    this.active = sharp;
    this.lastZ = z;
    let changed = false;
    const b = this.bands;
    for (let j=0;j<b.length;j+=3) {
      if (!b[j+1]) continue;
      const radius = b[j+2] ? exit : enter;
      const visible = Number(sharp && z>origin+step*b[j]-radius && z<origin+step*b[j+1]+radius);
      if (visible!==b[j+2]) { b[j+2] = visible; changed = true; }
    }
    return changed;
  }

  write(target: Uint16Array, offset: number, near: Uint16Array) {
    for (let j=0;j<near.length;j+=3) {
      if (this.bands[j+1] && !this.bands[j+2]) continue;
      target[offset++] = near[j];
      target[offset++] = near[j+1];
      target[offset++] = near[j+2];
    }
    return offset;
  }
}

export function lanePaint(key: string, indices: Uint16Array, position: Float32Array, color: Uint8Array) {
  return cells.has(key) ? new LanePaint(indices,position,color) : undefined;
}

// Build time only. Price the maximum simultaneous indices, including the
// whole exit interval even when that target could not hold this block.
export function paintProof(spec: RoadPacket, data: ArrayBuffer): PaintProof {
  const pos = new Float32Array(data,0,3*spec.vertices);
  const rgb = new Uint8Array(data,15*spec.vertices,3*spec.vertices);
  const ix = new Uint16Array(data,18*spec.vertices);
  let cursor = 0;
  const runs = spec.runs.map(r=>{
    const bands = lanePaint(r.key,ix.subarray(cursor,cursor+r.near),pos,rgb)?.bands;
    cursor += r.near+r.far;
    const events = new Map<number,number>();
    let solid = r.near;
    if (bands) for (let j=0;j<bands.length;j+=3) {
      if (!bands[j+1]) continue;
      const lo = step*bands[j]-exit, hi = step*bands[j+1]+exit;
      events.set(lo,(events.get(lo)??0)+3);
      events.set(hi,(events.get(hi)??0)-3);
      solid -= 3;
    }
    const [,x,z] = r.key.split('/').map(Number);
    return {x,z,events,solid,far:r.far};
  });
  let peak = 0;
  for (let col=37;col<=41;col++) for (let row=26;row<=30;row++) {
    const events = new Map<number,number>();
    let count = 0;
    for (const r of runs) {
      if (r.x<col || r.x>col+1 || r.z<row || r.z>row+1) { count+=r.far; continue; }
      // A member of this block may still be far.
      count += Math.max(r.solid,r.far);
      for (const [z,n] of r.events) events.set(z,(events.get(z)??0)+n);
    }
    peak = Math.max(peak,count);
    for (const z of [...events.keys()].sort((a,b)=>a-b)) {
      count += events.get(z)!;
      peak = Math.max(peak,count);
    }
  }
  return {hash:spec.hash,peak,bytes:paintBytes(spec)};
}
