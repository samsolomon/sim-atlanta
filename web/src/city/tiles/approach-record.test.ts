import { Color, Float16BufferAttribute, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { drawBuckheadNsLowDetail, nsRoute } from './buckhead-ns-line';
import type { RailDraw } from './buckhead-bores';
import { drawApproach, farApproachTriangles } from './north-detail';
import { northWay } from './north-way';
import { cost, limits, Selection } from './selection';

// Reference the old direct writer, independently of the packed page encoder.
// Include the whole base and the R16 tail, not just the local vertex count.
it('matches every uploaded byte through all eligible Low freight cells without re-fitting the approach', () => {
  const ledger = new Selection('low');
  const way = northWay({tier:'low'},'low',undefined,ledger,(1<<20)-1,true);
  const far = way.mesh.geometry;
  way.setR16(true);
  const north = far.drawRange.count;
  way.setR16(false);
  const start = north - 3*farApproachTriangles;
  const base = far.attributes.position.count;
  const positions = new Float32Array(3*65535);
  const normals = new Int8Array(3*65535);
  const colours = new Float16BufferAttribute(3*65535,3);
  const indices = new Uint16Array(far.index!.count + 6*65535/4);
  positions.set(far.attributes.position.array);
  normals.set(far.attributes.normal.array);
  colours.array.set(far.attributes.color.array.subarray(0,base*3));
  indices.set(far.index!.array.subarray(0,start));
  let vertices = base, count = start;
  const rgb=new Color(), u=new Vector3(), v=new Vector3();
  const reference: RailDraw = {quad(a,b,c,d,colour) {
    rgb.set(colour);
    rgb.setRGB(Math.round(rgb.r*255)/255,Math.round(rgb.g*255)/255,Math.round(rgb.b*255)/255);
    u.fromArray(b).sub(v.fromArray(a));
    v.fromArray(c).sub(new Vector3().fromArray(a));
    u.cross(v).normalize();
    const i=vertices;
    for (const p of [a,b,c,d]) {
      positions.set(p,3*vertices);
      colours.setXYZ(vertices,rgb.r,rgb.g,rgb.b);
      normals.set([Math.round(u.x*127),Math.round(u.y*127),Math.round(u.z*127)],3*vertices++);
    }
    indices.set([i,i+1,i+2,i,i+2,i+3],count);
    count+=6;
  }};
  let samples=0, cells=0;
  const ground=()=>{ samples++; return -64; };
  try {
    drawApproach(reference,'low',14,ground,(1<<20)-1);
    const fixed=vertices, offset=count, once=samples;
    samples=0;
    for (let z=-6500; z>=-10800; z-=100) for (let x=1000; x<=3500; x+=100) {
      if (!nsRoute[0].points.some(([a,b])=>Math.hypot(a-x,b-z)<340)) continue;
      way.approachDetail(14,1,ground,[x,z]);
      expect(samples).toBe(once);
      vertices=fixed;
      count=offset;
      drawBuckheadNsLowDetail(reference,[x,z]);
      indices.set(far.index!.array.subarray(north),count);
      const g=way.mesh.geometry;
      for (const [actual, expected] of [
        [g.attributes.position.array,positions.subarray(0,3*vertices)],
        [g.attributes.normal.array,normals.subarray(0,3*vertices)],
        [g.attributes.color.array,colours.array.subarray(0,3*vertices)],
        [g.index!.array,indices.subarray(0,count+far.index!.count-north)],
      ]) {
        const bytes=(a: ArrayBufferView)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
        if (!bytes(actual).equals(bytes(expected))) throw Error(`Geometry mismatch at ${x},${z}`);
      }
      cells++;
    }
    console.log('Byte-matched Low freight cells',cells);
    expect(cells).toBeGreaterThan(250);
    way.approachDetail(14,2,ground,[2880,-9372]);
    expect(samples).toBe(2*once);
    way.approachDetail(12,2,ground,[2880,-9372]);
    expect(samples).toBeGreaterThan(2*once);
    way.setR16(true);
    expect(ledger.total()).toEqual(cost(0));
  } finally { way.dispose(); }
},30000);

it('charges the recording, rolls back refusal and retries only after relief', () => {
  const ledger=new Selection('low');
  const way=northWay({tier:'low'},'low',undefined,ledger,0,true);
  const far=way.mesh.geometry;
  let n=0;
  const ground=()=>{ n++; return -64; };
  const draw=()=>way.approachDetail(14,1,ground,[2880,-9372]);
  try {
    ledger.charge('pressure',cost(limits.low.bytes-1_000_000));
    draw();
    expect(n).toBeGreaterThan(0);
    expect(way.mesh.geometry).toBe(far);
    expect(ledger.total()).toEqual(cost(limits.low.bytes-1_000_000));
    const failed=n;
    draw();
    expect(n).toBe(failed);
    ledger.release('pressure');
    draw();
    const g=way.mesh.geometry;
    expect(g).not.toBe(far);
    const bytes=Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,g.index!.array.byteLength);
    expect(ledger.total().bytes).toBeGreaterThan(2*bytes);
    expect(ledger.total().draws).toBe(0);
  } finally { way.dispose(); }
  expect(ledger.total()).toEqual(cost(0));
});
