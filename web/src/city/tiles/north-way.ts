import { drawTerminalRails, terminalTriangles } from './atlanta-terminal';
import { runSync } from '../../core/slice';
import { ApproachRecord, recordRefused, type FaceBuffer } from './approach-record';
import { stationFarAllowance, stationGeometry, stationIds, writeRailLamp } from './station-mount';
import { approachTicket, drawApproach, farApproachTriangles } from './north-detail';
import { cost, type Selection } from './selection';
import { ringPoint, trackRing, type GroundAt } from './buckhead-bores';
import { drawBuckheadNsLine, drawBuckheadNsFar, drawBuckheadNsLowDetail, nsRoute } from './buckhead-ns-line';
import { drawLindbergh, type Gain } from './lindbergh';
import { drawCrossings } from './north-crossings';
import { drawLindberghBusTread } from './lindbergh-bus-roads';
import { BufferAttribute, BufferGeometry, Color, Float16BufferAttribute, DoubleSide, Mesh, MeshLambertMaterial, Vector3, type Matrix4 } from 'three';
import { NorthBatches, wayTriangles } from './north-batches';
import { sweepRailSteps } from '../rail-sweep';
import { extensions } from '../north-profile-study';
import { clipZ, mouthZ, bed, directedRoads, mains, gradeCuts, cross, stationBerths, shortTurns } from './north-track';
import { armourLayout, drawArmourBacking, drawArmourTrack } from './armour-track';
import { armourPair, armourShuntAt, armourShuntId } from './armour-stock';
import { northTurnout } from './armour-fan';
import { armourGeometrySteps, type armourGeometry, type ArmourOptions } from './armour-draw';

// One indexed draw. The southern suffix is present only while the detailed
// R16 is absent. Keep its buffers through a reversal, with no second copy
// of the route graph and no build at the moment of eviction.
export const freightTriangles = 9000, lowFreightTriangles = 396;
type Freight = { ground: Parameters<typeof drawBuckheadNsLine>[1]; clear: Parameters<typeof drawBuckheadNsLine>[2] };
export function northWay(...args: Parameters<typeof northWaySteps>) {
  return runSync(northWaySteps(...args));
}

export function* northWaySteps(armour?: ArmourOptions, tier = armour?.tier, freight?: Freight, ledger?: Selection, goldMask = 0, painted = false) {
  const stock = armour && (yield* armourGeometrySteps(armour));
  let transferred = false;
  try {
    yield 'Armour stock';
    const way = yield* assemble(stock, armour, tier, freight, ledger, goldMask, painted);
    transferred = true;
    return way;
  } finally {
    if (!transferred && stock) {
      stock.releaseStatic();
      stock.dispose();
    }
  }
}

function* assemble(stock: ReturnType<typeof armourGeometry> | undefined, armour?: ArmourOptions, tier = armour?.tier, freight?: Freight, ledger?: Selection, goldMask = 0, painted = false) {
  const ribbon = painted && tier === 'low';
  const high = tier === 'high' && freight;
  // Sleepers occupy a variable prefix. The R16 switch owns the suffix.
  const prefix = high ? 2600 : 0;
  const railAllowance = armour?.pilot ? (armour.tier==='high' ? 1782 : 314) : 0;
  const limit = (ledger ? terminalTriangles[ledger.tier] : 0) + wayTriangles + railAllowance + (high ? freightTriangles : ribbon ? lowFreightTriangles : 0) + (ledger ? farApproachTriangles + stationFarAllowance[ledger.tier] : 0);
  let positions = new Float32Array(limit*6+(stock?.vertices??0)*3), colours = new Float16BufferAttribute(positions.length,3);
  const lamps:{i:number; r:number; g:number; b:number; gain:Gain; length?:number}[]=[];
  let normals = new Int8Array(positions.length);
  let indices: Uint16Array | Uint32Array = new Uint16Array(limit*3+(stock?.indices??0));
  let vertices = prefix * 2, count = prefix * 3;
  // Every sleeper uses the same six indices, including after a reversal.
  for (let i=0; i<vertices; i+=4) indices.set([i,i+1,i+2,i,i+2,i+3], i/4*6);
  const rgb = new Color(), u=new Vector3(), v=new Vector3();
  function writeFace(out: FaceBuffer, i: number, a:number[], b:number[], c:number[], d:number[],
      colour:Parameters<typeof rgb.set>[0], gain:Gain=0) {
    rgb.set(colour);
    // Retain the previous byte palette on the existing spans and bed.
    if(!gain) rgb.setRGB(Math.round(rgb.r*255)/255,Math.round(rgb.g*255)/255,Math.round(rgb.b*255)/255);
    u.fromArray(b).sub(v.fromArray(a));
    v.fromArray(c).sub(new Vector3().fromArray(a));
    u.cross(v).normalize();
    if(gain) lamps.push({i,r:rgb.r,g:rgb.g,b:rgb.b,gain});
    const nx=Math.round(u.x*127), ny=Math.round(u.y*127), nz=Math.round(u.z*127);
    for (const p of [a,b,c,d]) {
      out.positions.set(p,3*i);
      out.colours.setXYZ(i,rgb.r,rgb.g,rgb.b);
      out.normals[3*i]=nx;
      out.normals[3*i+1]=ny;
      out.normals[3*i+2]=nz;
      i++;
    }
  }
  function quad(a:number[],b:number[],c:number[],d:number[],colour:Parameters<typeof rgb.set>[0],gain:Gain=0) {
    if (count+6 > indices.length || vertices+4 > Math.min(indices instanceof Uint16Array ? 65535 : Infinity,positions.length/3)) throw Error('North Line triangle allowance');
    const i=vertices;
    writeFace({positions,normals,colours},i,a,b,c,d,colour,gain);
    vertices+=4;
    if (count >= prefix*3) indices.set([i,i+1,i+2,i,i+2,i+3], count);
    count+=6;
  }
  function writeAt(source:BufferGeometry,matrix:Matrix4,start:number) {
    const pos=source.attributes.position, normal=source.attributes.normal;
    for(let i=0,j=start*3;i<pos.count;i++,j+=3) {
      u.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray(positions,j);
      v.fromBufferAttribute(normal,i).transformDirection(matrix).multiplyScalar(127);
      normals[j]=Math.round(v.x);
      normals[j+1]=Math.round(v.y);
      normals[j+2]=Math.round(v.z);
    }
  }
  function append(source:BufferGeometry,matrix:Matrix4,lit=false,yardRoof=false) {
    const col=source.attributes.color, end=vertices+col.count, index=source.index!;
    if (end>positions.length/3 || end>65535 || count+index.count>indices.length)
      throw Error('Armour Yard geometry allowance');
    writeAt(source,matrix,vertices);
    for(let i=0;i<col.count;i++) {
      const r=col.getX(i),g=col.getY(i),b=col.getZ(i);
      colours.setXYZ(vertices+i,r,g,b);
      // Cool reflected mast light on all yard roofs. Keep adjacent vertices
      // of the same paint together in the existing night update.
      // Low parked shells share the roof height with full-height side faces.
      // Keep mast reflection off those sides and cab ends.
      if(yardRoof && source.attributes.position.getY(i)>3.4 &&
         source.attributes.normal.getY(i)>.99) {
        const last=lamps.at(-1);
        if(last && last.gain===4 && last.length && last.i+last.length===vertices+i &&
           last.r===r && last.g===g && last.b===b) last.length++;
        else lamps.push({i:vertices+i,r,g,b,gain:4,length:1});
      }
      if(lit) {
        // Only the shop clerestories are tall and west of the mast row.
        // Keep their glass neutral and the door and mast lights prominent.
        const height=source.attributes.position.getY(i);
        const roof=height>10 && source.attributes.position.getX(i)<100;
        const gain=roof ? (tier==='high' ? 32 : 40) : height>13 ? 125 : height<6 ? 52 : 14;
        const red=roof ? g*1.06 : r, blue=roof ? g*.94 : b;
        colours.setXYZ(vertices+i,red,g,blue);
        lamps.push({i:vertices+i,r:red,g,b:blue,gain,length:1});
      }
    }
    for(let i=0;i<index.count;i++) indices[count++]=vertices+index.getX(i);
    vertices=end;
  }
  // Mapped Armour Drive abutments on NL and NR. Keep each road's
  // actual end and allow a six-metre return away from the opening.
  const abutments = [[-6614.94,-6576.633],[-6612.694,-6574.509]];
  const creek = [[-6917.057,-6805.873],[-6913.476,-6805.94]];
  const mouths=[mouthZ,-7719];
  const cuts = [...gradeCuts, ...mouths.flatMap(z=>[z-5,z+7]), ...[...abutments,...creek].flatMap(([n,s])=>[n-6,s+6])].sort((a,b)=>a-b);
  const roads = directedRoads();
  for (const id of ['NL','NR'] as const) {
    const pts = roads.get(id)!;
    const x = cross(mains[id==='NL' ? 0 : 1].pts,clipZ);
    pts.splice(0,pts.findIndex(p=>p[1]>clipZ),[x,clipZ]);
  }
  const tracks = [...roads.values()];
  if(armour && !armour.pilot)tracks.push(...northTurnout(roads.get('NR')!));
  // Add grade breaks to each crossing of the section. In the pocket all
  // roads use the same height at a given z, including the four frogs.
  const lines = tracks.map(pts=>pts.flatMap(([x,z],i)=>{
    const out=[pts[i]];
    if (i+1===pts.length) return out;
    const [x1,z1]=pts[i+1];
    for (const t of cuts) if (t>z && t<z1) out.push([x+(x1-x)*(t-z)/(z1-z),t]);
    return out;
  }));
  // The R16 rings are perpendicular to the last chord. Unproject the
  // sweep's z-section there so both forms use exactly the same six edges.
  const ports = extensions.map(({line})=>line.at(line.length));
  function point([x,h,z]:number[]) {
    const left = z>-6545 && x<(cross(mains[0].pts,z)+cross(mains[1].pts,z))/2;
    if (ledger && z === clipZ) {
      // Snap the last trunk ring to the signed bore, including the
      // sub-millimetre grade rounding at the back of the old hood.
      const side = x < (cross(mains[0].pts,z)+cross(mains[1].pts,z))/2 ? 0 : 1;
      const path = mains[side].pts, centre = cross(path,z);
      const scale = Math.hypot(1,cross(path,z+1)-centre);
      return ringPoint(trackRing('GOLD',side,z),(x-centre)/scale,.07+h);
    }
    const y = bed(z,left)+.07+h;
    if(z!==-6500) return [x,y,z];
    const i = left ? 0 : 1, port = ports[i];
    const w = (x-port.x)*mains[i].at(0).dz;
    return [port.x+w*port.nx,y,port.z+w*port.nz];
  }
  function down([x,y,z]:number[],d:number) { return [x,y-d,z]; }
  function sides(a:number[],b:number[],c:number[],d:number[],span:boolean) {
    const depth = span ? 1.5 : 20;
    const colour = span ? '#aaa498' : '#968c77';
    quad(a,b,down(b,depth),down(a,depth),colour);
    quad(c,d,down(d,depth),down(c,depth),colour);
    if (span) quad(down(a,depth),down(d,depth),down(c,depth),down(b,depth),'#716e68');
  }
  yield* sweepRailSteps({quad(a,b,c,d,colour) {
    const l=point(a),r=point(b),u=point(c),v=point(d);
    const z=(a[2]+b[2])/2;
    let gain=0;
    if(z>mouthZ-5 && z<mouths[1]+7) {
      const mid=(cross(mains[0].pts,z)+cross(mains[1].pts,z))/2;
      const front=mouths[(a[0]+b[0])/2<mid?0:1];
      if(z>front-5 && z<front+7) gain=a[1]===-.07?4:7;
    }
    quad(l,r,u,v,colour,gain);
    if (a[1]!==-.07) return;
    if (z > -6640 && z < -6556 || z > -6930 && z < -6790) {
      const west = (l[0]+v[0])/2 < (cross(mains[0].pts,a[2])+cross(mains[1].pts,a[2]))/2;
      const [n,s] = (z < -6790 ? creek : abutments)[west ? 0 : 1];
      if (z > n && z < s) {
        sides(l,r,u,v,true);
        for (const [left,right] of [[l,v],[r,u]]) {
          if (left[2]===n || left[2]===s)
            quad(down(left,1.5),down(right,1.5),down(right,20),down(left,20),'#aaa498');
        }
        return;
      }
      if (z > n-6 && z < s+6) {
        // Slope the exposed wing cap into the brown approach wall.
        const cap = (p:number[])=>down(p,1.5+Math.min(Math.abs(p[2]-n),Math.abs(p[2]-s)));
        for (const [a,b] of [[l,r],[u,v]]) {
          quad(a,b,cap(b),cap(a),'#aaa498');
          quad(cap(a),cap(b),down(b,20),down(a,20),'#968c77');
        }
        return;
      }
    }
    sides(l,r,u,v,false);
  }},lines,1.435,true);
  yield 'North tracks';

  // Estimated twin piers on the mapped creek span. The deepest measured
  // bed-to-ground drop is 17.6 m. Keep the channel at -6865 clear.
  for(const line of mains) for(const z of [-6828,-6848,-6883,-6900]) {
    const x=cross(line.pts,z), y=bed(z)-1.4;
    const dx=cross(line.pts,z+1)-x, scale=.82/Math.hypot(1,dx);
    const corners = [[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b])=>
      [x+scale*(a+b*dx),y,z+scale*(b-a*dx)]);
    for(const [i,a] of corners.entries()) {
      const b=corners[(i+1)%4];
      quad(a,b,down(b,19),down(a,19),'#a89f8e');
    }
  }
  drawCrossings(quad);
  yield 'North crossings';
  drawLindbergh(quad);
  drawLindberghBusTread(quad);
  yield 'Lindbergh';
  if (armour?.pilot) drawArmourTrack({quad},armour.tier==='high',true);
  const stockStart = vertices;
  const yardSets:{id:string; matrices:readonly Matrix4[]; faces:readonly [number,number]}[]=[];
  if (stock) {
    for(const set of stock.sets) {
      const first=count/3;
      for(const [i,car] of set.cars.entries()) append(car,set.matrices[i],false,!armour?.pilot);
      yield 'Armour set';
      yardSets.push({id:set.id,matrices:set.matrices,faces:[first,count/3]});
    }
    for(const part of stock.structure) {
      append(part.geometry,part.matrix,part.light);
      yield 'Armour structure';
    }
    stock.releaseStatic();
  }
  // Stay in the resident prefix even when R16 owns the southern suffix.
  const terminalStart=vertices;
  // Low also receives its first ground revision before the first draw.
  // The two rails advance in parallel. On each straight chord reuse
  // the previous far pair (d,c) as the next near pair (a,b). A bend
  // starts fresh because its lateral offsets have changed.
  const ends=[-1,-1];
  if (ledger) drawTerminalRails((a,b,c,d,colour,edge,join)=>{
    quad(a,b,c,d,colour);
    if (edge===undefined) return;
    if (join) {
      const last=ends[edge], base=vertices-4;
      for (const field of [positions,normals,colours.array]) field.copyWithin(3*base,3*(base+2),3*vertices);
      indices.set([last+1,last,base,last+1,base,base+1],count-6);
      vertices-=2;
    }
    ends[edge]=vertices-2;
  },high ? high.ground : ()=>-78.3,!!high);
  const terminalEnd=vertices;
  yield 'Armour yard';
  // Only weld static freight. Moving sleepers, yard trains and lamps
  // must never share a vertex with it. Match the packed attributes exactly.
  const freightStart = vertices;
  const sleepers = high && drawBuckheadNsLine({quad(a,b,c,d,colour) {
    quad(a,b,c,d,colour);
    const base = vertices-4;
    vertices = base;
    for (let i=base;i<base+4;i++) {
      let j=Math.max(freightStart,base-32);
      for (;j<vertices;j++) {
        let k=0;
        while (k<3 && positions[3*i+k]===positions[3*j+k] && normals[3*i+k]===normals[3*j+k] &&
               colours.array[3*i+k]===colours.array[3*j+k]) k++;
        if (k===3) break;
      }
      if (j===vertices) {
        for (const field of [positions,normals,colours.array]) field.copyWithin(3*j,3*i,3*i+3);
        vertices++;
      }
      for (let k=count-6;k<count;k++) if (indices[k]===i) indices[k]=j;
    }
  }}, high.ground, high.clear, null, painted);
  if (ribbon) {
    const start=count;
    drawBuckheadNsFar({quad},undefined,true);
    if (count-start > 3*lowFreightTriangles) throw Error('Low freight allowance');
  }
  yield 'Freight';
  const stations: {id: typeof stationIds[number]; first: number; count: number}[] = [];
  if (ledger) for (const id of stationIds) {
    const {geometry,lamps: light} = stationGeometry(id,'far',ledger.tier);
    const first=count, n=geometry.attributes.position.count;
    if (vertices+n>65535) throw Error('Station vertex allowance');
    positions.set(geometry.attributes.position.array,3*vertices);
    normals.set(geometry.attributes.normal.array,3*vertices);
    colours.array.set(geometry.attributes.color.array,3*vertices);
    for (const i of geometry.index!.array) indices[count++]=vertices+i;
    for (let i=0;i<light.length;i+=5) lamps.push({i:vertices+light[i],r:light[i+1],g:light[i+2],
      b:light[i+3],gain:light[i+4],length:1});
    vertices+=n;
    geometry.dispose();
    stations.push({id,first,count:count-first});
    yield id;
  }
  const approachStart = count;
  if (ledger) {
    // Adjacent far ballast quads share a ring. Reuse the last quad's
    // outgoing edge only when all uploaded attributes match, keeping the
    // High freight batch inside Uint16 without changing flat shading.
    let previous = -1;
    drawApproach({quad(a,b,c,d,colour) {
      const start = count;
      quad(a,b,c,d,colour);
      const same = (i:number,j:number) => [0,1,2].every(k =>
        positions[3*i+k] === positions[3*j+k] && normals[3*i+k] === normals[3*j+k] &&
        colours.array[3*i+k] === colours.array[3*j+k]);
      const base = vertices-4;
      if (previous >= 0 && same(previous,base) && same(previous+1,base+3)) {
        for (const field of [positions,normals,colours.array])
          field.copyWithin(3*base,3*(base+1),3*(base+3));
        indices.set([previous,base,base+1,previous,base+1,previous+1],start);
        vertices -= 2;
      }
      previous = vertices === base+2 ? base : base+1;
    }},ledger.tier,0);
  }
  yield 'North approaches';
  const northCount=count;
  // Keep actual profile stations at bends. Split a chord if it leaves
  // the surveyed rail by more than 4 cm horizontally or vertically.
  for (const {line,at} of extensions) {
    function draw(s:number,t:number) {
      const a=line.at(s),b=line.at(t),y=at(s),h=at(t);
      for (let i=1;i<4;i++) {
        const f=i/4,k=s+(t-s)*f,p=line.at(k);
        if (t-s>20 || Math.hypot(p.x-a.x-f*(b.x-a.x),p.z-a.z-f*(b.z-a.z),at(k)-y-f*(h-y))>.04) {
          const mid=(s+t)/2;
          draw(s,mid); draw(mid,t); return;
        }
      }
      const p=(r:typeof a,rise:number,w:number)=>[r.x+r.nx*w,rise,r.z+r.nz*w];
      for(const offset of [0,-.7175,.7175]) {
        const w=offset ? .045 : 1.6,lift=offset ? .07 : 0;
        quad(p(a,y+lift,offset-w),p(b,h+lift,offset-w),p(b,h+lift,offset+w),p(a,y+lift,offset+w),offset?'#c0b7a9':'#786d5e');
      }
      sides(p(a,y,-1.6),p(b,h,-1.6),p(b,h,1.6),p(a,y,1.6),false);
    }
    draw(0,line.length);
  }
  if (armour) drawArmourBacking({quad});
  let g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(positions.subarray(0,3*vertices),3));
  g.setAttribute('normal',new BufferAttribute(normals.subarray(0,3*vertices),3,true));
  g.setAttribute('color',colours);
  // A culled way may wait several frames for upload. Preserve pending
  // sleeper writes alongside the yard and lamp range without growing a list.
  function markRange(attr: BufferAttribute, start: number, length: number) {
    const end = start + length;
    if (attr.updateRanges.some(r => r.start <= start && r.start + r.count >= end)) return;
    const pending = attr.updateRanges.find(r => r.start + r.count === end);
    if (pending) {
      pending.start = Math.min(pending.start, start);
      pending.count = end - pending.start;
    } else attr.addUpdateRange(start,length);
  }
  const shunt = {moving:false,eastbound:false,metres:NaN};
  function poseArmour(metres?: number) {
    if (!stock) return;
    const {pilotLine,shuntLine,rimMetres}=armourLayout();
    const line = armour?.pilot ? pilotLine : shuntLine;
    const at = metres ?? (armour?.pilot ? rimMetres : armourShuntAt(0).metres);
    if (Math.abs(at-shunt.metres)<.01) return;
    shunt.metres=at;
    const source=stock.moving.geometry, size=source.attributes.position.count;
    for (const [i,matrix] of armourPair(line,at).entries()) {
      stock.moving.matrices[i].copy(matrix);
      writeAt(source,matrix,stockStart+i*size);
    }
    for(const name of ['position','normal']) {
      const attr=g.getAttribute(name) as BufferAttribute;
      markRange(attr,stockStart*3,size*6);
      attr.needsUpdate=true;
    }
  }
  poseArmour();
  function advanceArmour(ms:number) {
    if (!stock || armour?.pilot) return;
    const at=armourShuntAt(ms);
    shunt.moving=at.moving;
    shunt.eastbound=at.eastbound;
    poseArmour(at.metres);
  }
  let level=0;
  function night(value:number) {
    const next=Math.round(value*64);
    if(next===level) return;
    level=next;
    for(const {i,r,g,b,gain,length=4} of lamps) {
      // Compensate the blue night fill on the lit surfaces. At noon
      // the multiplier returns to one in all three channels.
      for(let k=0;k<length;k++) {
        writeRailLamp(colours,i+k,r,g,b,typeof gain==='number'?gain:gain[k],level/64);
      }
    }
    const first=lamps[0].i;
    const last=lamps.at(-1)!;
    markRange(colours,first*3,(last.i+(last.length??4)-first)*3);
    colours.needsUpdate=true;
  }
  g.setIndex(new BufferAttribute(indices.subarray(0,count),1));
  const mesh=new Mesh(g,new MeshLambertMaterial({vertexColors:true,side:DoubleSide}));
  // The yard can open before Brookwood connects the timetable.
  const yardBatch = tier==='high' && yardSets.length>1
    ? new NorthBatches(mesh,{value:0},[],false,yardSets.slice(1)) : undefined;
  let first = prefix * 3, r16 = false, lastX = Infinity, lastZ = Infinity;
  const far = {positions,normals,colours,indices,g,vertices,count};
  let form = 0, revision = -1;
  let record: ApproachRecord | undefined, fixed = 0;
  let denied: {mask: number; generation: number; bytes: number; triangles: number} | undefined;
  function releaseApproach() {
    denied = undefined;
    record?.dispose();
    record = undefined;
    restoreFar();
  }
  function restoreFar() {
    if (!form) return;
    // Preserve the moving yard, local freight sleepers and lamp colours.
    // No route graph, stock or material changes owner during this swap.
    far.positions.set(positions.subarray(0,3*far.vertices));
    far.normals.set(normals.subarray(0,3*far.vertices));
    far.colours.array.set(colours.array.subarray(0,3*far.vertices));
    g.dispose();
    ({positions,normals,colours,indices,g,vertices,count} = far);
    mesh.geometry = g;
    for (const name of ['position','normal','color']) {
      const attr = g.getAttribute(name) as BufferAttribute;
      attr.clearUpdateRanges();
      // An empty list means a full upload only until the next partial write.
      // Keep the entire restore pending through reclaim and culled frames.
      attr.addUpdateRange(0,attr.array.length);
      attr.needsUpdate = true;
    }
    ledger!.release(approachTicket);
    form = 0;
    submit();
  }
  let freightCell = 0, freightCentre: [number,number] | undefined;
  function approachDetail(mask: number, generation: number, ground: GroundAt, eye?: [number,number]) {
    if (!ledger || r16) return;
    // Hold a 100 m cell until the next move. The detail extends beyond
    // the cell, while the full line remains in the resident prefix.
    let centre: [number,number] | undefined;
    if (ribbon && eye && eye[0]>=1000 && eye[0]<=3500 && eye[1]>=-10800 && eye[1]<=-6500) {
      const x=Math.round(eye[0]/100), z=Math.round(eye[1]/100);
      const cell=x-64*z;
      if (freightCell!==cell) {
        freightCell=cell;
        freightCentre=nsRoute[0].points.some(([u,v])=>Math.abs(v-100*z)<340 && Math.hypot(u-100*x,v-100*z)<340)
          ? [100*x,100*z] : undefined;
      }
      centre=freightCentre;
      if (centre) mask |= cell<<4;
    }
    if (!mask) { releaseApproach(); return; }
    if (mask === form && revision === generation) return;
    if (denied?.mask === mask && denied.generation === generation) {
      const total = ledger.total();
      if (total.bytes >= denied.bytes && total.triangles >= denied.triangles) return;
    }
    // Tier and Gold clearance are fixed for the lifetime of this way.
    // Only the high bits describe the moving 100 m overlay.
    if (generation !== revision || (form & 15) !== (mask & 15)) releaseApproach();
    else restoreFar();
    const refuse = () => {
      releaseApproach();
      denied = {mask,generation,...ledger.total()};
    };
    try {
      if (!record) {
        record = new ApproachRecord(ledger,writeFace);
        drawApproach(record,ledger.tier,mask & 15,ground,goldMask);
        fixed = record.vertices;
      }
      record.vertices = fixed;
      if (centre) drawBuckheadNsLowDetail(record,centre,325,record.freightHeights());
    } catch (error) {
      if (error === recordRefused) return refuse();
      releaseApproach();
      throw error;
    }
    const triangles = record.vertices/2;
    const size = vertices + triangles*2;
    const length = count - (northCount-approachStart) + triangles*3;
    const Index = size > 65535 ? Uint32Array : Uint16Array;
    const price = cost(2*(21*size+Index.BYTES_PER_ELEMENT*length),triangles-farApproachTriangles);
    if (!ledger.charge(approachTicket,price)) return refuse();
    denied = undefined;
    positions = new Float32Array(3*size);
    normals = new Int8Array(3*size);
    colours = new Float16BufferAttribute(3*size,3);
    indices = new Index(length);
    positions.set(far.positions.subarray(0,vertices*3));
    normals.set(far.normals.subarray(0,vertices*3));
    colours.array.set(far.colours.array.subarray(0,vertices*3));
    indices.set(far.indices.subarray(0,approachStart));
    count = approachStart;
    record.copy({positions,normals,colours},vertices);
    for (; vertices<size; vertices+=4) {
      const i=vertices;
      indices.set([i,i+1,i+2,i,i+2,i+3],count);
      count+=6;
    }
    indices.set(far.indices.subarray(northCount,far.count),count);
    count = length;
    g = new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(positions,3));
    g.setAttribute('normal',new BufferAttribute(normals,3,true));
    g.setAttribute('color',colours);
    g.setIndex(new BufferAttribute(indices,1));
    mesh.geometry = g;
    form = mask;
    revision = generation;
    submit();
  }
  function submit() {
    g.setDrawRange(first, (r16 ? northCount : g.index!.count) - first);
  }
  // Keep a finite baseline on Low as well as High before the first detail swap.
  submit();
  function freightDetail(x: number, z: number, distance: number) {
    if (!sleepers) return;
    if (distance > 1200) {
      first = prefix * 3;
      lastX = lastZ = Infinity;
      submit();
      return;
    }
    if (Math.hypot(x-lastX,z-lastZ) < 100) return;
    lastX = x;
    lastZ = z;
    const end = count, size = vertices;
    first = prefix * 3;
    sleepers({quad(a,b,c,d,colour) {
      first -= 6;
      if (first < 0) throw Error('Freight sleeper allowance');
      count = first;
      vertices = first / 3 * 2;
      quad(a,b,c,d,colour);
    }}, [x,z]);
    count = end;
    vertices = size;
    if (first < prefix * 3) {
      for (const name of ['position','normal','color']) {
        const attr = g.getAttribute(name) as BufferAttribute;
        markRange(attr,first * 2, (prefix * 3 - first) * 2);
        attr.needsUpdate = true;
      }

    }
    submit();
  }
  let terminalRevision = -1;
  function updateTerminal(generation:number, ground:GroundAt) {
    if (terminalStart===terminalEnd || terminalRevision===generation) return;
    terminalRevision=generation;
    const p=g.getAttribute('position') as BufferAttribute;
    // The same profile seats the deck, ties and rails. Replay only the
    // heights into their contiguous resident range when terrain swaps.
    let i=terminalStart;
    drawTerminalRails((a,b,c,d,_colour,_edge,join)=>{
      if (!join) { p.setY(i++,a[1]); p.setY(i++,b[1]); }
      p.setY(i++,c[1]); p.setY(i++,d[1]);
    },ground,!!high);
    markRange(p,terminalStart*3,(terminalEnd-terminalStart)*3);
    p.needsUpdate=true;
  }
  mesh.name='North Line through track';
  mesh.receiveShadow=true;
  return {mesh, yardBatch, stations, ribbon, night, updateTerminal, approachDetail, releaseApproach, freightDetail, poseArmour, advanceArmour, yardSets, tier,
    armourMoving: (id:string)=>id===armourShuntId && shunt.moving,
    armourEastbound: (id:string)=>id===armourShuntId && shunt.eastbound,
    stationBerths, bed, mains, clipZ, shortTurns, roads, NorthBatches, setR16(on:boolean){if(on) releaseApproach(); r16=on; submit();},
    dispose(){yardBatch?.dispose();releaseApproach();mesh.removeFromParent();mesh.material.dispose();g.dispose();stock?.dispose();}};
}
