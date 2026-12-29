// Private R16 southbound I-85 trial. Heights in scene metres, station follows OSM 38983384.
import { conformCutEdgesSteps } from '../../../web/src/terrain/conform-cut-edges';
import { runSync, type Build } from '../../../web/src/core/slice';
import sections from './sb-sections.json';
import median from './deering-sections.json';
import exitSections from './exit-sections.json';
import { ClipScratch, splitConvex } from '../../../web/src/terrain/openings';
type Point = [number, number, number, number]; // x, z, design Y, blend weight
type Bounds = {minX:number; maxX:number; minZ:number; maxZ:number};
type Face = {points:[Point,Point,Point]; bounds:Bounds; det:number; planes:((x:number,y:number,z:number)=>number)[]};
type Mesh = {pos:number[]; uv:number[]; indices:number[]; starts?:Uint32Array};

const bins=new Map<string,Face[]>();
const cross=(a:Point,b:Point,x:number,z:number)=>(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]);
function rowPoints([s,x,z,rx,rz,y,grade]:number[]):Point[] {
  const along=Math.max(0,Math.min(1,(s-40)/10,(535-s)/20));
  // The five-lane travel band remains planar. Across the outside shoulder the
  // upper bench meets 2018 lower returns near +12..+15 m. The face is inferred.
  return [[-14,0],[-11.075,1],[8.875,1],[10.6,1],[14,0]].map(([u,w])=>
    [x+rx*u,z+rz*u,y+grade*u,along*w]);
}
function binRange(b:Bounds,visit:(key:string)=>void){
  for(let i=Math.floor(b.minX/25);i<=Math.floor(b.maxX/25);i++)
    for(let j=Math.floor(b.minZ/25);j<=Math.floor(b.maxZ/25);j++)visit(i+','+j);
}
function register(points:[Point,Point,Point]){
  const [a,b,c]=points, det=cross(a,b,c[0],c[1]);
  const bounds={minX:Math.min(a[0],b[0],c[0]),maxX:Math.max(a[0],b[0],c[0]),minZ:Math.min(a[1],b[1],c[1]),maxZ:Math.max(a[1],b[1],c[1])};
  const face={points,det,bounds,planes:points.map((p,i)=>(x:number,_y:number,z:number)=>Math.sign(det)*cross(p,points[(i+1)%3],x,z))};
  binRange(bounds,key=>{const bin=bins.get(key);if(bin)bin.push(face);else bins.set(key,[face]);});
}
function registerRows(rows:Point[][]){
  for(let j=1;j<rows.length;j++)for(let i=1;i<rows[j].length;i++){
    const a=rows[j-1][i-1],b=rows[j][i-1],c=rows[j][i],d=rows[j-1][i];
    register([a,b,c]);register([a,c,d]);
  }
}
registerRows(sections.filter(r=>r[0]>=40 && r[0]<=535).map(rowPoints));

// Deering median branch at its measured stripe positions. The outside stripe is
// the hard lateral limit so the neighboring four-lane branch keeps its surface.
registerRows(median.filter(row=>row[0]>=32 && row[0]<=78).map(([s,ax,az,bx,bz,y,slope])=>{
  const width=Math.hypot(bx-ax,bz-az), nx=(bx-ax)/width, nz=(bz-az)/width;
  const t=Math.max(0,Math.min(1,(s-32)/8,(78-s)/8));
  const weight=t*t*(3-2*t);
  return [[-.65,0],[0,1],[width-.60,1],[width,0]].map(([u,w]):Point =>
    [ax+u*nx,az+u*nz,y+(u-width*.5)*slope,w*weight]);
}));
// The second fork's outside lane follows the same painted edge through the node.
 // Class-2 pavement on either side supplies the inferred section beneath the overpass.
registerRows(exitSections.map(([s,x,z,nx,nz,y,slope]): Point[] => {
  const blend = Math.max(0,Math.min(1,(s-174)/12,(364.245932-s)/12));
  const along = blend*blend*(3-2*blend);
  return [[-6,0],[-4.15,1],[0.40,1],[1.9,.85],[3.8,.42],[5.2,.1],[6.5,0]].map(([offset,weight]) =>
    [x+offset*nx,z+offset*nz,y+offset*slope,along*weight]);
}));
function blended(f:Face,x:number,z:number,y:number){
  const [a,b,c]=f.points, wa=cross(b,c,x,z)/f.det,wb=cross(c,a,x,z)/f.det,wc=1-wa-wb;
  const weight=Math.max(0,Math.min(1,wa*a[3]+wb*b[3]+wc*c[3]));
  return y+weight*(wa*a[2]+wb*b[2]+wc*c[2]-y);
}
/** Source target for trial comparisons. Use the mounted board triangle query for vehicle contact. */
export function sbTrialHeight(x:number,z:number,ground:number){
  const near=bins.get(Math.floor(x/25)+','+Math.floor(z/25));
  const f=near?.find(cell=>cell.planes.every(test=>test(x,0,z)>=-1e-7));
  return f?blended(f,x,z,ground):ground;
}
/** Replace only existing board faces, after slots and rail/trail cuts; retain UVs and block ownership. */
export function gradeSouthboundBoard<T extends Mesh>(mesh:T,bounds:Bounds,far?: {settled: boolean}):T{
  return runSync(gradeSouthboundSteps(mesh,bounds,far));
}
export function isR16Ground(bounds: Bounds) {
  return bounds.minX === -1000 && bounds.maxX === 1800 && bounds.minZ === -6500 && bounds.maxZ === -5700;
}

/** gradeSouthboundBoard as a build that yields every few hundred blocks (same triangles). */
export function* gradeSouthboundSteps<T extends Mesh>(mesh:T,bounds:Bounds,far?: {settled: boolean}):Build<T>{
  if(bounds.minX!==-1000 || bounds.maxX!==1800)return mesh;
  const east=isR16Ground(bounds);
  const deering=bounds.minZ===-4900 && bounds.maxZ===-4100;
  if(!east && !deering)return mesh;
  const window=east ? [1080,1540,-6300,-5870] : [-400,-240,-4900,-4575];
  const {pos,uv,indices}=mesh;
  // The distant quadtree already stitches neighbouring leaves. Sample its
  // shared vertices; a settled level must also stay below its original cap.
  if (deering && far) {
    for (let v = 0; v < pos.length; v += 3) {
      if (v % 12288 === 12285) yield 'far normals';
      const x = pos[v], z = pos[v+2];
      if (x < window[0] || x > window[1] || z < window[2] || z > window[3]) continue;
      const height = sbTrialHeight(x, z, pos[v+1]);
      pos[v+1] = far.settled ? Math.min(pos[v+1], height) : height;
    }
    return mesh;
  }
  const stitchBlocks = new Set<number>();
  // Most triangles pass through unchanged. Reserve their slots once.
  const next = new Array<number>(indices.length);
  let written = 0;
  function triangle(a:number,b:number,c:number) {
    next[written++]=a; next[written++]=b; next[written++]=c;
  }
  // Index the rounded triples without building a string for each cut. Keep
  // collisions in insertion chains and compare all three full precision keys.
  const heads = new Int32Array(16384).fill(-1), links:number[]=[];
  const first = pos.length/3;
  const add=(x:number,y:number,z:number)=>{
    const a=Math.round(x*1e7), b=Math.round(y*1e7), c=Math.round(z*1e7);
    const slot=Math.imul(a ^ Math.imul(b,31) ^ Math.imul(c,997),0x9e3779b1) >>> 18;
    for(let i=heads[slot];i>=0;i=links[i-first]) {
      if(Math.round(pos[3*i]*1e7)===a && Math.round(pos[3*i+1]*1e7)===b && Math.round(pos[3*i+2]*1e7)===c) return i;
    }
    const i=pos.length/3;
    links.push(heads[slot]); heads[slot]=i;
    pos.push(x,y,z);
    uv.push((x-bounds.minX)/(bounds.maxX-bounds.minX),(bounds.maxZ-z)/(bounds.maxZ-bounds.minZ));
    return i;
  };
  function planArea(a:number,b:number,c:number){
    return (pos[3*b]-pos[3*a])*(pos[3*c+2]-pos[3*a+2])-(pos[3*b+2]-pos[3*a+2])*(pos[3*c]-pos[3*a]);
  }
  function emit(poly:number[]){
    for(let i=2;i<poly.length;i++){
      if(Math.abs(planArea(poly[0],poly[i-1],poly[i]))>1e-10)triangle(poly[0],poly[i-1],poly[i]);
    }
  }
  // starts[] indexes the same original per-block face ranges as GroundSurface.sampleScene.
  // Tessellate the original board on a common barycentric lattice across
  // the exit shoulder. Both sides of an old board edge share its split
  // positions and the same sampled height, including in the curved feather.
  function exitFace(abc: number[]) {
    const [a,b,c]=abc.map(i => pos.slice(3*i,3*i+3));
    const n=4;
    let previous: number[]=[];
    for(let j=0;j<=n;j++) {
      const row: number[]=[];
      for(let k=0;k<=n-j;k++) {
        const at=(axis:number) => ((n-j-k)*a[axis]+j*b[axis]+k*c[axis])/n;
        const x=at(0), z=at(2), y=at(1);
        row.push(add(x,sbTrialHeight(x,z,y),z));
      }
      if(j>0)for(let k=0;k<row.length;k++) {
        triangle(previous[k],row[k],previous[k+1]);
        if(k+1<row.length)triangle(row[k],row[k+1],previous[k+1]);
      }
      previous=row;
    }
  }
  const starts=mesh.starts,oldStarts=starts?.slice(),blocks=oldStarts?oldStarts.length-1:1;
  const scratch = new ClipScratch();
  let pieces: number[][] = [], remain: number[][] = [];
  const box = {minX:0,maxX:0,minZ:0,maxZ:0};
  const nearby = new Set<Face>();
  const collect = (key:string) => {
    const bin = bins.get(key);
    if (!bin) return;
    for (let i=0;i<bin.length;i++) {
      const b=bin[i].bounds;
      if(box.maxX>=b.minX && box.minX<=b.maxX && box.maxZ>=b.minZ && box.minZ<=b.maxZ) nearby.add(bin[i]);
    }
  };
  let work = 0, splits = 0;
  for(let block=0;block<blocks;block++){
    if(east ? block%128===127 : block%256===255) yield east ? 'ground grade' : 'ground rows';
    if(starts)starts[block]=written;
    const end=oldStarts?oldStarts[block+1]:indices.length;
    for(let j=oldStarts?oldStarts[block]:0;j<end;j+=3){
      // An unblocked far mesh is one long run.
      if(!oldStarts && j%384===381) yield 'far grade';
      if (east && oldStarts && ++work % 512 === 0) yield 'ground grade';
      const ia=indices[j],ib=indices[j+1],ic=indices[j+2];
      const a=3*ia,b=3*ib,c=3*ic;
      box.minX=Math.min(pos[a],pos[b],pos[c]); box.maxX=Math.max(pos[a],pos[b],pos[c]);
      box.minZ=Math.min(pos[a+2],pos[b+2],pos[c+2]); box.maxZ=Math.max(pos[a+2],pos[b+2],pos[c+2]);
      // Include the ungraded triangle on the other side of a split edge.
      if (deering && starts && box.maxX >= window[0] && box.minX <= window[1] &&
          box.maxZ >= window[2] && box.minZ <= window[3]) stitchBlocks.add(block);
      if(Math.abs(planArea(ia,ib,ic))<1e-10||box.maxX<window[0]||box.minX>window[1]||box.maxZ<window[2]||box.minZ>window[3]){triangle(ia,ib,ic);continue;}
      nearby.clear();
      binRange(box,collect);
      if(!nearby.size){triangle(ia,ib,ic);continue;}
      scratch.reset();
      const abc=scratch.face();
      abc.push(ia,ib,ic);
      if(deering && box.minZ > -4820) {
        exitFace(abc);
        continue;
      }
      pieces.length=1; pieces[0]=abc;
      for(const f of nearby){
        while(remain.length)remain.pop();
        for(const p of pieces){
          if (east && ++splits % 128 === 0) yield 'grade cuts';
          const {inside,outside}=splitConvex(p,f.planes,pos,add,scratch);remain.push(...outside);
          if(inside)emit(inside.map(i=>{const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2];return add(x,blended(f,x,z,y),z);}));
        }
        const previous=pieces; pieces=remain; remain=previous;
        if(!pieces.length)break;
      }
      for(const p of pieces)emit(p);
    }
  }
  next.length=written;
  if(starts)starts[blocks]=written;
  mesh.indices=next;
  if (starts && stitchBlocks.size) {
    const fitted = {pos, uv, indices: next, starts};
    yield* conformCutEdgesSteps(fitted, stitchBlocks);
    mesh.indices = fitted.indices;
  }
  return mesh;
}

// Blend lighting across the resampled grass only. The original coarse board
// interpolated vertex normals across these faces before they were subdivided.
export function exitBankNormalWeight(x: number, z: number) {
  if (x < -350 || x > -228 || z < -4770 || z > -4560) return 0;
  let nearest = Infinity, weight = 0;
  for (const [station, sx, sz, nx, nz] of exitSections) {
    const dx = x - sx, dz = z - sz, distance = dx * dx + dz * dz;
    if (distance >= nearest) continue;
    nearest = distance;
    const outward = dx * nx + dz * nz;
    weight = Math.max(0, Math.min(1, (outward - 0.4) / 1.5, (13 - outward) / 3,
      (station - 174) / 10, (364.245932 - station) / 10));
  }
  return weight * weight * (3 - 2 * weight);
}
