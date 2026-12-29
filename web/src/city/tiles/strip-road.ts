import { BufferAttribute, BufferGeometry, Mesh, type Material } from 'three';
import type { Box, Packet, Row } from './packets';
import { cost } from './selection';

export interface RoadPacket extends Packet {
  vertices: number;
  runs: { key: string; near: number; far: number }[];
}

// One vertex pool and two lists per leaf. A sub-400 m radius intersects at
// most two columns and two rows. Price each possible two-by-two block.
export function roadCost(spec: RoadPacket) {
  const { vertices, runs } = spec;
  if (!Number.isSafeInteger(vertices) || vertices < 1 || vertices > 65535 ||
      !runs.length || runs.length > 36 || new Set(runs.map(r=>r.key)).size !== runs.length ||
      runs.some(({near,far})=> ![near,far].every(n=>Number.isSafeInteger(n) && n>0 && n%3===0) || far>near))
    throw Error('Invalid strip road runs');
  const near = runs.reduce((n,r)=>n+r.near,0);
  const far = runs.reduce((n,r)=>n+r.far,0);
  if (spec.bytes !== 18*vertices + 2*(near+far)) throw Error('Invalid strip road length');
  let peak = far;
  if (runs.some(r=>!/^0\/(3[789]|4[012])\/(2[6789]|3[01])$/.test(r.key))) throw Error('Invalid road key');
  for (let col=37; col<=41; col++) for (let row=26; row<=30; row++) {
    const active = new Set([`0/${col}/${row}`, `0/${col+1}/${row}`, `0/${col}/${row+1}`, `0/${col+1}/${row+1}`]);
    peak = Math.max(peak,runs.reduce((n,r)=>n+(active.has(r.key) ? r.near : r.far),0));
  }
  // Source buffer includes the immutable index lists. CPU and GPU each
  // own a working index and the facade attributes. Only vertices upload.
  return cost(spec.bytes + vertices*24 + 4*near, peak/3, 1);
}

export class StripRoad {
  readonly mesh: Mesh;
  private runs: { bounds: Box; near: Uint16Array; far: Uint16Array; sharp: boolean }[];
  private readonly index: BufferAttribute;

  constructor(spec: RoadPacket, data: ArrayBuffer, rows: Row[], material: Material) {
    roadCost(spec);
    const n = spec.vertices;
    if (data.byteLength !== spec.bytes) throw Error('Short strip road');
    const positions = new Float32Array(data,0,n*3);
    const source = new Uint16Array(data,n*18);
    if (!positions.every(Number.isFinite) || source.some(i=>i>=n)) throw Error('Invalid strip road geometry');
    let offset = 0, count = 0;
    this.runs = spec.runs.map(r=>{
      const bounds = rows.find(row=>row.key===r.key)?.coverage;
      if (!bounds) throw Error('Unknown strip road cell');
      const near = source.subarray(offset,offset+r.near);
      offset += r.near;
      const far = source.subarray(offset,offset+r.far);
      offset += r.far;
      count += r.near;
      return { bounds, near, far, sharp:false };
    });
    const g = new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(positions,3));
    g.setAttribute('normal',new BufferAttribute(new Int8Array(data,12*n,3*n),3,true));
    g.setAttribute('color',new BufferAttribute(new Uint8Array(data,15*n,3*n),3,true));
    g.setAttribute('aStyle',new BufferAttribute(new Int8Array(n).fill(-1),1));
    g.setAttribute('aBase',new BufferAttribute(new Int16Array(n).fill(1),1));
    this.index = new BufferAttribute(new Uint16Array(count),1);
    g.setIndex(this.index);
    this.mesh = new Mesh(g,material);
    this.mesh.name = 'GA 400 corridor';
    this.mesh.raycast = () => {};
    this.write();
  }

  // Independent of the detail fetch. At a four-way corner all four road
  // pieces stay sharp, even if the two available child slots change hands.
  update(x: number, z: number, distance: number) {
    let changed = false;
    for (const run of this.runs) {
      const [u,v,r,b] = run.bounds;
      const d = Math.hypot(Math.max(u-x,0,x-r),Math.max(v-z,0,z-b));
      const sharp = run.sharp ? d<399 && distance<1350 : d<350 && distance<1200;
      if (sharp !== run.sharp) { run.sharp = sharp; changed = true; }
    }
    if (changed) this.write();
  }

  private write() {
    let count = 0;
    for (const r of this.runs) {
      const ix = r.sharp ? r.near : r.far;
      this.index.array.set(ix,count);
      count += ix.length;
    }
    this.mesh.geometry.setDrawRange(0,count);
    this.index.needsUpdate = true;
  }
}
