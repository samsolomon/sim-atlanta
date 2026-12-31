import { BufferAttribute, BufferGeometry, Mesh, type Material } from 'three';
import { releaseUploadedArray } from '../../core/geometry-bytes';
import { rememberGeometryHash } from '../../core/geometry-hash';
import type { Box, Packet, Row } from './packets';
import { LANE_BLUE, LANE_MIDDLE, LANE_SHOULDER, LANE_WIDTH } from '../../materials/facade';
import { lanePaint, paintBytes, type LanePaint, type PaintProof } from './lane-paint';
import { cost, type Tier } from './selection';

export interface RoadPacket extends Packet {
  vertices: number;
  /** `plain` counts the indices at the end of both lists that are I-85's plain deck (pipeline/prototypes/ga400/i85_plain.py). */
  runs: { key: string; near: number; far: number; plain?: number }[];
}

/** The plain deck's top carries lane positions in place of its colour: red 23; green the lanes in quarters, 1 to 17 for
 * three to seven and 33 to 40 for one to under three, plus 128 on the median side. Code 18 is the centre of three lanes at the GA 13 seam. Blue half metres along since a dash began. No road colour has red 23 with such a green:
 * asphalt has 24. The shared shader draws the lines from them (materials/facade.ts, LANE_MIDDLE), for no triangles. */
function lanes(color: Uint8Array, style: Int8Array, base: Int16Array) {
  for (let i=0; i<style.length; i++) {
    const [red,mark,along] = [color[3*i],color[3*i+1],color[3*i+2]];
    const code = mark&127, few = code>=33 && code<=40;
    const centre = mark===18;
    if (red!==23 || !centre && !few && (code<1 || code>17)) continue;
    // From three lanes: less than none for one and two.
    const quarters = centre ? 0 : code-(few ? 41 : 1), half = centre ? 0 : 100*((3+quarters/4)*LANE_WIDTH/2+LANE_SHOULDER);
    base[i] = LANE_MIDDLE+Math.round(mark&128 ? -half : half);
    style[i] = along-128;
    color.set([23,24,LANE_BLUE+quarters],3*i);
  }
}

// One vertex pool and two lists per leaf. A sub-400 m radius intersects at
// most two columns and two rows. Price each possible two-by-two block.
function roadPlan(spec: RoadPacket, paint: PaintProof | null | undefined, tier: Tier) {
  const { vertices, runs } = spec;
  if (!Number.isSafeInteger(vertices) || vertices < 1 || vertices > 65535 ||
      !runs.length || runs.length > 36 || new Set(runs.map(r=>r.key)).size !== runs.length ||
      runs.some(({near,far,plain=0})=> ![near,far].every(n=>Number.isSafeInteger(n) && n>0 && n%3===0) || far>near ||
        !Number.isSafeInteger(plain) || plain<0 || plain%3!==0 || plain>far))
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
  // Keep enough working indices for the entire sharp block even when
  // paint removes faces. The source retains both lists for every cell.
  const capacity = tier === 'low' ? peak : near;
  if (paint) {
    if (paint.hash!==spec.hash || paint.bytes!==paintBytes(spec) || !Number.isSafeInteger(paint.peak) ||
        paint.peak%3 || paint.peak<far) throw Error('Invalid lane paint proof');
    peak = Math.min(peak,paint.peak);
  }
  // Source buffer includes the immutable index lists. CPU and GPU each
  // own a working index and the facade attributes. CPU also owns a 3-byte colour copy per vertex.
  return {capacity, ticket:cost(spec.bytes + (paint?.bytes ?? 0) + vertices*27 + 4*capacity, peak/3, 1)};
}

export function roadCost(spec: RoadPacket, paint?: PaintProof | null, tier: Tier = 'high') {
  return roadPlan(spec,paint,tier).ticket;
}

/** Page memory the road gives back once the packet and its five vertex arrays are on the graphics card. */
export const releasedBytes = (spec: RoadPacket) => 24*spec.vertices;
/** Page memory a restored road holds until its upload: the packet, plus colour, style and base arrays. The index lists are still here. */
export const restoreBytes = (spec: RoadPacket) => spec.bytes + 6*spec.vertices;
/** And while the packet arrives. The server may send it in one piece, which then stands beside the buffer it is copied to. */
export const restorePeak = (spec: RoadPacket) => restoreBytes(spec) + spec.bytes;

/** The packet's vertices as arrays. They go to the graphics card once and are not read again. */
function read(spec: RoadPacket, data: ArrayBuffer) {
  const n = spec.vertices;
  if (data.byteLength !== spec.bytes) throw Error('Short strip road');
  const position = new Float32Array(data,0,n*3);
  if (!position.every(Number.isFinite)) throw Error('Invalid strip road geometry');
  // A copy of the colours: the same packet may be read again.
  const color = new Uint8Array(data,15*n,3*n).slice(), aStyle = new Int8Array(n).fill(-1), aBase = new Int16Array(n).fill(1);
  lanes(color,aStyle,aBase);
  return {
    position,
    normal: new Int8Array(data,12*n,3*n),
    color,
    aStyle,
    aBase,
  };
}

class RoadCapacityError extends Error {}

/**
 * The vertex arrays leave the page's memory after their upload. Only the two index lists stay, for `update`.
 * Nothing else reads the vertices: the mesh takes no raycast, and its bounds are worked out here.
 * A lost graphics context needs them again, so `restore` takes the same packet a second time.
 */
export class StripRoad {
  readonly mesh: Mesh;
  private runs: { key: string; bounds: Box; near: Uint16Array; far: Uint16Array; plain: number; sharp: boolean; covered: boolean; paint?: LanePaint }[];
  private readonly index: BufferAttribute;
  private readonly targetZ?: {value:number};
  /** Called each time the last of the five arrays has left the page's memory. */
  freed?: () => void;

  constructor(readonly spec: RoadPacket, data: ArrayBuffer, rows: Row[], material: Material,
      private readonly paint?: PaintProof | null, tier: Tier = 'high') {
    const {capacity} = roadPlan(spec,paint,tier);
    const fields = read(spec,data);
    // A copy: a view would keep the whole packet alive.
    const source = new Uint16Array(data,spec.vertices*18).slice();
    if (source.some(i=>i>=spec.vertices)) throw Error('Invalid strip road geometry');
    let offset = 0;
    this.runs = spec.runs.map(r=>{
      const bounds = rows.find(row=>row.key===r.key)?.coverage;
      if (!bounds) throw Error('Unknown strip road cell');
      const near = source.subarray(offset,offset+r.near);
      offset += r.near;
      const far = source.subarray(offset,offset+r.far);
      offset += r.far;
      return { key: r.key, bounds, near, far, plain: r.plain ?? 0, sharp:false, covered:false,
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
    this.index = new BufferAttribute(new Uint16Array(capacity),1);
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

  // Separating axes for a footing and a pavement triangle in plan.
  clearFootprint(x: number, z: number, dx: number, dz: number, across: number, along: number) {
    const p = this.mesh.geometry.attributes.position.array;
    if (!p.byteLength) return false;
    const radius = Math.hypot(across, along);
    for (const {near, bounds: [l,t,r,b]} of this.runs) {
      if (x+radius < l || x-radius > r || z+radius < t || z-radius > b) continue;
      for (let i = 0; i < near.length; i += 3) {
        const a = near[i]*3, c = near[i+1]*3, e = near[i+2]*3;
        const ax = p[a]-x, az = p[a+2]-z, bx = p[c]-x, bz = p[c+2]-z, cx = p[e]-x, cz = p[e+2]-z;
        if (Math.min(ax,bx,cx) > radius || Math.max(ax,bx,cx) < -radius ||
            Math.min(az,bz,cz) > radius || Math.max(az,bz,cz) < -radius) continue;
        const apart = (u: number, v: number) => {
          const h = along*Math.abs(dx*u+dz*v) + across*Math.abs(dx*v-dz*u);
          const A = ax*u+az*v, B = bx*u+bz*v, C = cx*u+cz*v;
          return Math.min(A,B,C) > h || Math.max(A,B,C) < -h;
        };
        if (!apart(dx,dz) && !apart(-dz,dx) && !apart(az-bz,bx-ax) &&
            !apart(bz-cz,cx-bx) && !apart(cz-az,ax-cx)) return false;
      }
    }
    return true;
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
    this.checkCapacity();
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

  // A malformed cell must not interrupt the composer before it draws
  // the restored far range. Keep the failing packet on far until replaced.
  private farOnly = false;
  updateFrame(x: number, z: number, distance: number) {
    if (this.farOnly) return;
    try {
      this.update(x,z,distance);
    } catch (error) {
      if (!(error instanceof RoadCapacityError)) throw error;
      this.farOnly = true;
      console.warn(error.message);
    }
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

  // Check before touching any index. Out-of-range element writes in
  // the lane-paint loop would otherwise be silently discarded.
  private checkCapacity() {
    let required = 0;
    for (const run of this.runs) required += run.sharp ? run.near.length : run.far.length;
    if (required <= this.index.array.length) return;
    // Invalid coverage may span more than the priced block. Publish the
    // complete far range before reporting it, including for a later restore.
    for (const run of this.runs) {
      run.sharp = false;
      run.paint?.update(0, false);
    }
    this.writeIndices();
    throw new RoadCapacityError(`Strip road needs ${required} indices, allocated ${this.index.array.length}`);
  }
  /** The squares that draw City's own sharp I-85 from this frame on: their plain deck goes, so there is never both. */
  cover(keys: ReadonlySet<string>) {
    let changed = false;
    for (const run of this.runs) {
      const covered = run.plain>0 && keys.has(run.key);
      if (covered !== run.covered) { run.covered = covered; changed = true; }
    }
    if (changed) this.write();
  }

  private write() {
    this.checkCapacity();
    this.writeIndices();
  }

  private writeIndices() {
    let count = 0;
    for (const r of this.runs) {
      const list = r.sharp ? r.near : r.far, ix = r.covered ? list.subarray(0,list.length-r.plain) : list;
      if (r.sharp && r.paint) {
        count = r.paint.write(this.index.array as Uint16Array,count,ix);
        continue;
      }
      this.index.array.set(ix,count);
      count += ix.length;
    }
    if (this.paint && count>this.paint.peak) throw Error('Lane paint exceeds reservation');
    this.mesh.geometry.setDrawRange(0,count);
    this.index.needsUpdate = true;
  }
}
