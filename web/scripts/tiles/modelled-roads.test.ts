import { expect, it, vi } from 'vitest';
import { BufferGeometry, BufferAttribute, Color, Float16BufferAttribute } from 'three';
import { asphaltDecks, appendRoads, drawLenoxRoads, roadSheet } from './modelled-roads';
import { PAL } from '../../src/vignette/world';

it('follows the published diagonal across a crease and stays on the two Lenox leaves',()=>{
  const y=(x:number,z:number)=>-41+Math.abs(x-z-13200)*.03;
  let worst=0, left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
  const colours=new Set<string>();
  const metres=drawLenoxRoads(y,(a,b,c,paint)=>{
    colours.add(paint);
    const x=(a[0]+b[0]+c[0])/3, z=(a[2]+b[2]+c[2])/3;
    if (paint===PAL.asphalt || paint==='#d8bd79') {
      const lift=paint===PAL.asphalt ? a[1]-y(a[0],a[2]) : .044;
      worst=Math.max(worst,Math.abs((a[1]+b[1]+c[1])/3-y(x,z)-lift));
    }
    for(const [x,,z] of [a,b,c]){
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,z); bottom=Math.max(bottom,z);
    }
  });
  expect(worst).toBeLessThan(1e-6);
  expect(left).toBeGreaterThan(2650);
  expect(left).toBeLessThan(2761);
  expect(top).toBeGreaterThan(-10500);
  expect(bottom).toBeLessThan(-9700);
  expect(colours).toContain('#958e82');
  expect(metres).toBeGreaterThan(1100);
  expect(metres).toBeLessThan(1400);
  expect(right).toBeLessThan(3210);
  expect(right).toBeGreaterThan(3185);
});

it('fills the counted index interval without touching either rail neighbour',()=>{
  let triangles=0;
  const ground=()=>-43;
  const metres=drawLenoxRoads(ground,()=>triangles++);
  const size=triangles*3;
  const indices=new Uint32Array(size+2);
  const positions=new Float32Array((size+2)*3);
  const normals=new Int8Array(positions.length);
  const colours=new Float16BufferAttribute(positions.length,3);
  appendRoads(ground,positions,normals,colours,indices,1,1);
  expect(indices[0]).toBe(0);
  expect(indices.at(-1)).toBe(0);
  expect(indices.subarray(1,-1).every((v,i)=>v===i+1)).toBe(true);
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(triangles).toBeLessThan(45000);
  console.log({triangles,metres});
});

it('uses the local lawn and lights the pavement only inside the pool at night',()=>{
  for (const width of [512,1152]) {
    const no=()=>{};
    let restored=0;
    const ctx={fillStyle:'',save:no,beginPath:no,rect:no,clip:no,lineTo:no,fill:no,restore:no,
      putImageData:()=>restored++,
      getImageData:(_x:number,_y:number,w:number,h:number)=>{
        const data=new Uint8Array(4*w*h);
        for (let i=0;i<data.length;i+=4) data.set([181,189,151,i/4%w<w*.4 ? 255 : 153],i);
        return {data};
      },
    };
    const sheet={width,height:width,getContext:()=>ctx} as unknown as HTMLCanvasElement;
    const day=roadSheet(sheet,0), night=roadSheet(sheet,1), west=roadSheet(sheet,1,true);
    const colour=new Color(), base=new Color(PAL.asphalt);
    day.cover([[3040,0,-10100],[3044,0,-10100],[3044,0,-10105]]);
    expect(ctx.fillStyle).toBe('#b5bd97');
    expect(ctx).toHaveProperty('globalCompositeOperation','source-atop');
    day.restore();
    expect(restored).toBe(1);
    night.tint(colour.copy(base),[3040,0,-10100]);
    expect(colour).toEqual(base);
    day.tint(colour,[3101,0,-10096]);
    expect(colour).toEqual(base);
    night.tint(colour,[3101,0,-10096]);
    expect(colour.r).toBeGreaterThan(20*base.r);
    expect(colour.r).toBeGreaterThan(colour.g);
    expect(colour.g).toBeGreaterThan(colour.b);
    let invalid=0;
    drawLenoxRoads(()=>0,(a,b,c)=>{
      for (const point of [a,b,c]) {
        (point[0]<3000?west:night).tint(colour.copy(base),point);
        if (!Number.isFinite(colour.r+colour.g+colour.b)) invalid++;
      }
    });
    expect(invalid).toBe(0);
  }
});

it('carries asphalt through both mapped service mouths and leaves the bend kerb unstriped',()=>{
  const triangles:number[][][]=[];
  const walks:number[][][]=[];
  let extraWhite=0;
  drawLenoxRoads(()=>0,(a,b,c,paint)=>{
    if (paint===PAL.asphalt) triangles.push([a,b,c]);
    if (paint==='#cec8bb') walks.push([a,b,c]);
    if (paint==='#d7d5c9' && a[2]>-10090 && a[2]<-10040) extraWhite++;
  });
  expect(extraWhite).toBe(0);
  for (const [x,z] of [[3069.48,-10177.42],[3059.32,-10171.02],[3040,-10186.5],[3011.32,-10172.25],[2909.78,-10079.37],[2762.02,-10004.08],
      [3099.51,-10219.01],[3134.37,-10238.4],[3160,-10255],[3184,-10272],
      [3165,-10253],[2971.79,-10314.36],[2988.57,-10323.75],
      [3011.62,-10204.63],[3020.84,-10206.42],[3004.07,-10204.84],
      [3000,-10095.06],[3140,-10181.28],[3104,-10064],[3108,-10062.38],[3101,-10022],[3105.23,-10024.9]]) {
    const covers=(t:number[][])=>{
      const cross=t.map(([u,,v],i)=>{
        const [r,,s]=t[(i+1)%3];
        return (r-u)*(z-v)-(s-v)*(x-u);
      });
      return cross.some(d=>Math.abs(d)>.0001) && (cross.every(d=>d>=0)||cross.every(d=>d<=0));
    };
    if (x===3069.48 || x===3059.32) {
      expect(walks.some(covers)).toBe(true);
      expect(triangles.some(covers)).toBe(false);
      continue;
    }
    expect(triangles.some(covers)).toBe(true);
    // A drive under a continuous raised walk would also pass the asphalt check.
    expect(walks.some(covers), `walk over ${x},${z}`).toBe(false);
  }
});

it('places crosswalk markings on all four approaches to East Paces Ferry',()=>{
  const arms=new Set<string>();
  drawLenoxRoads(()=>0,(a,b,c,paint)=>{
    if (paint!=='#d7d5c9') return;
    const x=(a[0]+b[0]+c[0])/3-3053.01, z=(a[2]+b[2]+c[2])/3+10193.14;
    if (Math.hypot(x,z)>13) return;
    const along=.515*x+.857*z, across=.857*x-.515*z;
    if (Math.abs(along)>8) arms.add(along>0?'south':'north');
    if (Math.abs(across)>8) arms.add(across>0?'east':'west');
  });
  expect([...arms].sort()).toEqual(['east','north','south','west']);
});

it('keeps the west crossing and prices the continuous far surface without vertical faces or stripes',()=>{
  let west=0, far=0, full=0;
  const vertices=new Set<string>();
  drawLenoxRoads(()=>0,(a,b,c,ink)=>{
    full++;
    if (ink==='#d7d5c9' && Math.hypot(a[0]-2947.68,a[2]+10125.54)<6) west++;
    if (ink!==PAL.asphalt && ink!=='#cec8bb') return;
    far++;
    for (const [x,y,z] of [a,b,c]) vertices.add([ink,Math.fround(x),Math.fround(y),Math.fround(z)].join(','));
  });
  expect(west).toBeGreaterThan(8);
  expect(far).toBeLessThan(full);
  expect(vertices.size).toBeLessThan(65536);
  console.log({full,far,positions:vertices.size});
});

it('uses asphalt only on the two road treads and preserves the path, sides, soffit and lines',()=>{
  const other=[170,163,148,149,141,124,99,91,79,23,24,28];
  const bytes=Uint8Array.from([108,103,91,...other,108,103,91]);
  asphaltDecks(bytes);
  const road=new Color(PAL.asphalt).toArray().map(v=>Math.round(v*255));
  expect([...bytes]).toEqual([...road,...other,...road]);
});

it('cuts only the specified Phipps faces and preserves the shared sharp grid',async()=>{
  vi.stubGlobal('__PEACHTREE__',{});
  try {
    const {openApproaches,approachDrop}=await import('./peachtree-study');
    const ramp:[number,number,number][]=[[0,0,0],[45,0,3],[75,0,5]];
    expect(approachDrop([ramp],60,2)).toBe(4);
    expect(approachDrop([ramp],75,-2)).toBe(5);
    expect(approachDrop([ramp],60,6)).toBe(0);
    expect(approachDrop([ramp],80,0)).toBe(0);
    const {railGrid}=await import('../../src/city/tiles/rail-grid.fixture');
    const grid=railGrid(800,(x,z)=>100+2*x+4*z);
    const original=new BufferGeometry();
    original.setAttribute('position',new BufferAttribute(grid.p,3,true));
    original.setIndex(new BufferAttribute(grid.index,1));
    const cut=openApproaches(original,{cuts:[0,1],fill:[
      [0,0,0,0,125,125,125],[1,0,0,125,125,125,0],
    ]});
    expect([...cut.index!.array.slice(0,3)]).toEqual([1,162,163]);
    expect([...cut.attributes.position.array.slice(-9)]).toEqual([0,100,0,100,115,100,100,105,0]);
    expect([...grid.index.slice(0,6)]).toEqual([0,161,162,0,162,1]);
    expect(original.attributes.position.count).toBe(161*161);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('uses the narrower Lenox bus tile stride for portal cuts',async()=>{
  vi.stubGlobal('__PEACHTREE__',{});
  try {
    const {openApproaches}=await import('./peachtree-study');
    const {railGrid}=await import('../../src/city/tiles/rail-grid.fixture');
    const grid=railGrid(500,(x,z)=>100+2*x+4*z);
    const original=new BufferGeometry();
    original.setAttribute('position',new BufferAttribute(grid.p,3,true));
    original.setIndex(new BufferAttribute(grid.index,1));
    const cut=openApproaches(original,{cuts:[200],fill:[[200,0,250,0,375,125,375]]});
    expect([...cut.attributes.position.array.slice(-9)]).toEqual([0,120,200,0,130,300,100,135,300]);
    expect(original.attributes.position.count).toBe(101*161);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('fits the shared five-sided winter veil to each planted trunk',async()=>{
  vi.stubGlobal('__PEACHTREE__',{});
  try {
    const {lidVeil}=await import('./peachtree-study');
    const {Matrix4,MeshLambertMaterial}=await import('three');
    const base=new MeshLambertMaterial();
    const veil=lidVeil([[1,2,.9,0],[3,4,1.12,1.1]],{groundAt:()=>7},base);
    const a=new Matrix4(),b=new Matrix4();
    veil.getMatrixAt(0,a);
    veil.getMatrixAt(1,b);
    expect(veil.geometry.index!.count).toBe(30);
    expect(veil.material.transparent).toBe(true);
    expect(veil.material.opacity).toBe(.4);
    expect(a.elements[13]).toBeLessThan(10);
    expect(b.elements[13]).toBeLessThan(10);
    expect(a.elements[5]).toBeLessThan(b.elements[5]);
    expect(Math.abs(b.elements[2])).toBeGreaterThan(.5);
    veil.geometry.dispose();
    veil.material.dispose();
    veil.dispose();
    base.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('samples the bus lamp sheet using the short east span and full north span',async()=>{
  vi.stubGlobal('__PEACHTREE__',{});
  try {
    const {sheetIndex}=await import('./peachtree-study');
    const east={minX:3000,minZ:-10500,maxX:3500,maxZ:-9700};
    expect(sheetIndex(east,1001,113,400)).toBe(226+500*1001);
    expect(sheetIndex(east,1001,500,800)).toBe(1001**2-1);
    expect(sheetIndex({...east,minX:2200,maxX:3000},1001,400,400)).toBe(500+500*1001);
  } finally { vi.unstubAllGlobals(); }
});

it('joins only the two Phipps through routes for both snap and traffic lines',async()=>{
  const {studyParts,throughRoad}=await import('./phipps-study');
  const {roads}=(await import('../../src/city/tiles/traffic-paths.json')).default;
  expect([...studyParts(roads,false)]).toEqual(roads);
  const joined=[...studyParts(roads,true)].filter(p=>throughRoad(p.id));
  expect(joined).toHaveLength(2);
  for(const road of joined) {
    const key=road.id.slice(0,-1);
    const original=roads.filter(p=>p.id.startsWith(key));
    expect(road.points).toEqual(original.flatMap(p=>p.grade==='is_tunnel'?p.points.slice(1,-1):p.points));
  }
  expect(throughRoad(undefined)).toBe(false);
  expect(roads.filter(p=>p.name==='Lenox Road Northeast' && !throughRoad(p.id)).length).toBeGreaterThan(0);
});
