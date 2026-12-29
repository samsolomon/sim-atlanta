import { BufferAttribute, BufferGeometry, Mesh, type Material } from 'three';
import { releaseUploadedArray } from '../../core/geometry-bytes';
import { rememberGeometryHash } from '../../core/geometry-hash';
import type { Box, Packet, Row } from './packets';
import { lanePaint, paintBytes, type LanePaint, type PaintProof } from './lane-paint';
import { cost } from './selection';

export interface RoadPacket extends Packet {
  vertices: number;
  runs: { key: string; near: number; far: number }[];
}

// One vertex pool and two lists per leaf. A sub-400 m radius intersects at
// most two columns and two rows. Price each possible two-by-two block.
export function roadCost(spec: RoadPacket, paint?: PaintProof | null) {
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
  if (paint) {
    if (paint.hash!==spec.hash || paint.bytes!==paintBytes(spec) || !Number.isSafeInteger(paint.peak) ||
        paint.peak%3 || paint.peak<far) throw Error('Invalid lane paint proof');
    peak = Math.min(peak,paint.peak);
  }
  // Source buffer includes the immutable index lists. CPU and GPU each
  // own a working index and the facade attributes. Only vertices upload.
  return cost(spec.bytes + (paint?.bytes ?? 0) + vertices*24 + 4*near, peak/3, 1);
}

/** Page memory the road gives back once its five vertex arrays are on the graphics card. */
export const releasedBytes = (spec: RoadPacket) => 21*spec.vertices;
/** Page memory a restored road holds until its upload: the packet, and the two arrays that are not in it. The index lists are still here. */
export const restoreBytes = (spec: RoadPacket) => spec.bytes + 3*spec.vertices;
/** And while the packet arrives. The server may send it in one piece, which then stands beside the buffer it is copied to. */
export const restorePeak = (spec: RoadPacket) => restoreBytes(spec) + spec.bytes;

/** The packet's vertices as arrays. They go to the graphics card once and are not read again. */
function read(spec: RoadPacket, data: ArrayBuffer) {
  const n = spec.vertices;
  if (data.byteLength !== spec.bytes) throw Error('Short strip road');
  const position = new Float32Array(data,0,n*3);
  if (!position.every(Number.isFinite)) throw Error('Invalid strip road geometry');
  return {
    position,
    normal: new Int8Array(data,12*n,3*n),
    color: new Uint8Array(data,15*n,3*n),
    aStyle: new Int8Array(n).fill(-1),
    aBase: new Int16Array(n).fill(1),
  };
}

/**
 * The vertex arrays leave the page's memory after their upload. Only the two index lists stay, for `update`.
 * Nothing else reads the vertices: the mesh takes no raycast, and its bounds are worked out here.
 * A lost graphics context needs them again, so `restore` takes the same packet a second time.
 */
export class StripRoad {
  readonly mesh: Mesh;
  private runs: { bounds: Box; near: Uint16Array; far: Uint16Array; sharp: boolean; paint?: LanePaint }[];
  private readonly index: BufferAttribute;
  private readonly targetZ?: {value:number};
  /** Called each time the last of the five arrays has left the page's memory. */
  freed?: () => void;

  constructor(readonly spec: RoadPacket, data: ArrayBuffer, rows: Row[], material: Material,
      private readonly paint?: PaintProof | null) {
    roadCost(spec,paint);
    const fields = read(spec,data);
    // A copy: a view would keep the whole packet alive.
    const source = new Uint16Array(data,spec.vertices*18).slice();
    if (source.some(i=>i>=spec.vertices)) throw Error('Invalid strip road geometry');
    let offset = 0, count = 0;
    this.runs = spec.runs.map(r=>{
      const bounds = rows.find(row=>row.key===r.key)?.coverage;
      if (!bounds) throw Error('Unknown strip road cell');
      const near = source.subarray(offset,offset+r.near);
      offset += r.near;
      const far = source.subarray(offset,offset+r.far);
      offset += r.far;
      count += r.near;
      return { bounds, near, far, sharp:false,
        paint: paint ? lanePaint(r.key,near,fields.position,fields.color) : undefined };
    });
    if (paint) {
      this.targetZ = material.userData.paintTargetZ ??= {value:0};
      this.tagPaint(fields.aBase);
    }
    const g = new BufferGeometry();
    for (const [name,array] of Object.entries(fields)) {
      const a = new BufferAttribute(array,array.length/spec.vertices,name==='normal' || name==='color');
      a.onUpload(() => {
        releaseUploadedArray.call(a);
        this.release();
      });
      g.setAttribute(name,a);
    }
    g.computeBoundingSphere();
    rememberGeometryHash(g);
    this.index = new BufferAttribute(new Uint16Array(count),1);
    g.setIndex(this.index);
    this.mesh = new Mesh(g,material);
    this.mesh.name = 'GA 400 corridor';
    this.mesh.raycast = () => {};
    // Until the upload, draw it wherever the camera looks. Off screen it would keep its arrays, and their budget.
    this.mesh.frustumCulled = false;
    this.write();
  }

  // Reuse the existing facade base. Every tagged triangle has faded to
  // asphalt before the index can leave its outward-rounded interval.
  private tagPaint(base: Int16Array) {
    for (const {near,paint} of this.runs) if (paint) {
      for (let j=0;j<near.length;j+=3) if (paint.bands[j+1])
        base[near[j]]=base[near[j+1]]=base[near[j+2]]=-32768;
    }
  }

  private get arrays() { return Object.values(this.mesh.geometry.attributes) as BufferAttribute[]; }
  private release() {
    if (this.arrays.some(a=>a.array.byteLength)) return;
    this.mesh.frustumCulled = true;
    this.freed?.();
  }

  /**
   * A new graphics context starts empty. With every array still here, three uploads them again by itself: false.
   * Otherwise it draws nothing until `restore`, as an indexed draw without vertices is an error: true.
   */
  lost() {
    const arrays = this.arrays;
    if (arrays.every(a=>a.array.byteLength)) return false;
    this.mesh.visible = false;
    if (arrays.some(a=>a.array.byteLength)) {
      for (const a of arrays) releaseUploadedArray.call(a);
      this.release();
    }
    return true;
  }

  restore(data: ArrayBuffer) {
    const fields = read(this.spec,data);
    if (this.paint) this.tagPaint(fields.aBase);
    this.mesh.frustumCulled = false;
    for (const [name,array] of Object.entries(fields)) {
      const a = this.mesh.geometry.attributes[name] as BufferAttribute;
      a.array = array;
      a.needsUpdate = true;
    }
    this.mesh.visible = true;
  }

  // Independent of the detail fetch. At a four-way corner all four road
  // pieces stay sharp, even if the two available child slots change hands.
  update(x: number, z: number, distance: number) {
    if (this.targetZ) this.targetZ.value = z;
    let changed = false;
    for (const run of this.runs) {
      const [u,v,r,b] = run.bounds;
      const d = Math.hypot(Math.max(u-x,0,x-r),Math.max(v-z,0,z-b));
      const sharp = run.sharp ? d<399 && distance<1350 : d<350 && distance<1200;
      if (run.paint?.update(z,sharp)) changed = true;
      if (sharp !== run.sharp) { run.sharp = sharp; changed = true; }
    }
    if (changed) this.write();
  }

  private write() {
    let count = 0;
    for (const r of this.runs) {
      if (r.sharp && r.paint) {
        count = r.paint.write(this.index.array as Uint16Array,count,r.near);
        continue;
      }
      const ix = r.sharp ? r.near : r.far;
      this.index.array.set(ix,count);
      count += ix.length;
    }
    if (this.paint && count>this.paint.peak) throw Error('Lane paint exceeds reservation');
    this.mesh.geometry.setDrawRange(0,count);
    this.index.needsUpdate = true;
  }
}
