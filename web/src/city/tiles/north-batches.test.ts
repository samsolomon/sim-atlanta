import { expect, it, vi } from 'vitest';
import { BoxGeometry, Frustum, Matrix4, Mesh, PerspectiveCamera, Plane, Vector3 } from 'three';
import { lowFullSets, lowRailTriangles, lowTrainForms, NorthBatches, railTriangles, trainForms } from './north-batches';
import { CAR_GAP, CAR_LENGTH, cq400Geometry, cq400RunningGear, cq400DistantGeometry, cq400LowGeometry } from '../../vignette/cq400';

it('holds the Low form between 900 and 1000 m', () => {
  let forms = lowTrainForms(new Map(), new Map());
  const at = (d: number) => {
    forms = lowTrainForms(new Map([['red',d]]), forms);
    return forms.get('red');
  };
  expect([at(900),at(999),at(1000),at(901),at(900)]).toEqual(['full','full','distant','distant','full']);
  expect(at(3500)).toBe('distant');
});

it('requires a 50 m advantage to displace a nearby incumbent on Low', () => {
  const distances = new Map([['a',400],['b',200],['c',300],['d',100]]);
  let forms = lowTrainForms(distances,new Map());
  expect(forms.get('a')).toBe('distant');
  for (const d of [300,280,250,249]) {
    distances.set('a',d);
    forms = lowTrainForms(distances,forms);
    expect(forms.get('a')).toBe(d < 250 ? 'full' : 'distant');
    expect([...forms.values()].filter(f=>f==='full')).toHaveLength(lowFullSets);
  }
  expect(forms.get('c')).toBe('distant');
  distances.set('a',301);
  expect(lowTrainForms(distances,forms).get('a')).toBe('full');
});

it('draws a whole Low set from its nearest car and keeps the overflow in a single lit batch', () => {
  const root = new Mesh(), camera = new PerspectiveCamera();
  const batches = new NorthBatches(root,{value:1},[],true);
  camera.position.z = 500;
  batches.begin();
  for (let i=0;i<52;i++) for (let j=0;j<6;j++) {
    const car = new Mesh();
    car.userData.trainId = String(i);
    car.position.z = -200-i*100-j*(CAR_LENGTH+CAR_GAP);
    batches.add(car,j===0 ? 1 : j===5 ? -1 : 0,'#123456');
  }
  const count = (key: string) => (root.getObjectByName('North Line '+key) as
    Mesh<import('three').InstancedBufferGeometry>).geometry.instanceCount;
  try {
    batches.finish(camera,new Frustum(),1,'51');
    expect(count('cab')+count('middle')).toBe(18);
    expect(count('distant')).toBe(49*6);
    const cab = (root.getObjectByName('North Line cab') as Mesh).geometry.attributes.railFrame;
    expect(Array.from(cab.array).filter((_,i)=>i%16===14)).toContain(-400);
    expect(root.getObjectByName('North Line box')).toBeUndefined();
    expect(root.getObjectByName('North Line distant+')).toBeUndefined();
  } finally { batches.dispose(); }
});

it('prices three separated luminous panes on each Low side and keeps the car pitch', () => {
  const g = cq400LowGeometry();
  const {position,aKind} = g.attributes;
  expect(position.count/3).toBe(64);
  const faces = Array.from({length:position.count/6},(_,i)=>6*i);
  const lamps = faces.filter(i=>aKind.getX(i)===8);
  expect(lamps).toHaveLength(2);
  expect(position.getX(lamps[0]+1)).toBeLessThan(-1);
  expect(position.getX(lamps[1])).toBeGreaterThan(1);
  const glass = faces.filter(i=>aKind.getX(i)===7);
  expect(glass).toHaveLength(1);
  expect(position.getZ(glass[0])-position.getZ(glass[0]+2)).toBeGreaterThan(1);
  const panes = faces.filter(i=>aKind.getX(i)===3);
  expect(panes).toHaveLength(6);
  for (const sign of [-1,1]) {
    const spans = panes.filter(i=>Math.sign(position.getX(i))===sign)
      .map(i=>[sign*position.getZ(i),sign*position.getZ(i+2)]);
    expect(spans).toHaveLength(3);
    expect(spans[1][0]-spans[0][1]).toBeGreaterThan(2);
    expect(spans[2][0]-spans[1][1]).toBeGreaterThan(2);
  }
  g.computeBoundingBox();
  expect(g.boundingBox!.max.z-g.boundingBox!.min.z).toBeLessThan(CAR_LENGTH+CAR_GAP);
  expect(lowRailTriangles).toBe(84232);
  g.dispose();
});

it('protects only the current selection and keeps large cars through a close pass', () => {
  const sizes = new Map([['a',10],['b',9],['c',8],['d',7],['e',0]]);
  const first = trainForms(sizes,new Map());
  sizes.set('d', 30);
  expect(trainForms(sizes,first).get('c')).toBe('full');
  const next = trainForms(sizes,first,'e');
  expect(next.get('e')).toBe('full');
  expect(next.get('c')).toBe('distant');
  const last = trainForms(sizes,next,'d');
  expect(last.get('e')).toBe('distant');
  expect(last.get('d')).toBe('full');
  sizes.set('d',6.4);
  const small = trainForms(sizes,last);
  expect(small.get('d')).toBe('distant');
  sizes.set('d',7.9);
  sizes.set('a',0);
  expect(trainForms(sizes,small).get('d')).toBe('distant');
  sizes.set('d',8);
  expect(trainForms(sizes,small).get('d')).toBe('full');
});

it.each([7,14,21,53])('submits every car of %i six-car sets and retains the selected owner', count => {
  const root = new Mesh(), camera = new PerspectiveCamera(22,1,1,5000);
  const view = new Frustum().setFromProjectionMatrix(new Matrix4().copy(camera.projectionMatrix));
  const batches = new NorthBatches(root,{value:0},[]);
  const warning = vi.spyOn(console,'warn').mockImplementation(()=>{});
  try {
    batches.begin();
    for (let i=0;i<count;i++) for (let j=0;j<6;j++) {
      const car = new Mesh();
      car.position.z = -150-i;
      car.userData.trainId = String(i);
      batches.add(car,j===0 ? 1 : j===5 ? -1 : 0,'#123456');
    }
    batches.finish(camera,view,1800,String(count-1));
    const instances = (prefix:string) => root.children.filter(m=>m.name.startsWith('North Line '+prefix))
      .reduce((n,m)=>n+
        (m as Mesh<import('three').InstancedBufferGeometry>).geometry.instanceCount,0);
    expect(instances('cab')+instances('middle')).toBe(18);
    expect(instances('distant')).toBe(Math.min(17,count-3)*6);
    expect(instances('box')).toBe(Math.max(0,count-20)*6);
    expect(warning).toHaveBeenCalledTimes(count>52 ? 1 : 0);
    expect(railTriangles).toBe(98312);
  } finally { batches.dispose(); warning.mockRestore(); }
});

it('closes all five couplings with reversed rear cars and keeps the two noses clear',()=>{
  const g=cq400DistantGeometry('distant','batch');
  const {position,aKind}=g.attributes;
  const span=Array.from({length:6},(_,i)=>{
    const outer=i===0||i===5;
    const z=Array.from({length:position.count},(_,k)=>k).filter(k=>!outer || aKind.getX(k)!==-1)
      .map(k=>(i<3?1:-1)*position.getZ(k)-i*(CAR_LENGTH+CAR_GAP));
    return [Math.min(...z),Math.max(...z)];
  });
  expect(span[0][1]).toBeCloseTo(CAR_LENGTH/2,1);
  expect(span[5][0]).toBeCloseTo(-5*(CAR_LENGTH+CAR_GAP)-CAR_LENGTH/2,1);
  for(let i=1;i<6;i++)expect(span[i][1]).toBeCloseTo(span[i-1][0],4);
  g.dispose();
});

it('preserves independent bogie and axle poses in the single gear submission',()=>{
  const root=new Mesh(), car=new Mesh(), camera=new PerspectiveCamera(22,1,1,5000);
  const batches=new NorthBatches(root,{value:0},[]);
  car.position.set(12,3,-150);
  car.rotation.y=0.36;
  car.userData.trainId='selected';
  for(let i=0;i<6;i++){
    const part=new Mesh();
    part.position.set(0,i/10,i-3);
    part.rotation.x=0.02*i;
    car.add(part);
  }
  try {
    batches.begin();
    batches.add(car,1,'#123456');
    batches.finish(camera,new Frustum().setFromProjectionMatrix(camera.projectionMatrix),1800,'selected');
    const g=(root.getObjectByName('North Line gear') as Mesh<import('three').InstancedBufferGeometry>).geometry;
    expect(g.instanceCount).toBe(2);
    car.updateMatrixWorld(true);
    for(let i=0;i<6;i++){
      const name=i<2?'railFrame':i%2?'axleB':'axleA';
      const a=g.attributes[name], j=i<2?i:Math.floor((i-2)/2);
      const expected=car.children[i].matrixWorld.elements.filter((_,k)=>i<2||k%4!==3 && (k<8||k>=12));
      expect(Array.from(a.array.slice(j*a.itemSize,(j+1)*a.itemSize))).toEqual(expected.map(Math.fround));
    }
  } finally { batches.dispose(); }
});

it('fits the selected Lenox island and six body outlines in the existing ghost reservation', () => {
  const cab = cq400Geometry({cab:true,u0:0,u1:1},'#888888',true);
  const middle = cq400Geometry({cab:false,u0:0,u1:1},'#888888',true);
  const gear = cq400RunningGear(), island = new BoxGeometry();
  try {
    const bodies = (2*cab.attributes.position.count + 4*middle.attributes.position.count)/3;
    const trucks = 12*gear.attributes.position.count/3;
    expect(bodies + trucks).toBeLessThanOrEqual(14024);
    expect(bodies + island.index!.count/3).toBeLessThanOrEqual(14024);
    console.info('North Line triangles', {bodies,trucks,island:island.index!.count/3});
  } finally {
    for (const g of [cab,middle,gear,island]) g.dispose();
  }
});

it.each([true,false])('submits each car once across a hood and clears the cut on reuse, Low=%s', low => {
  const root = new Mesh(), camera = new PerspectiveCamera();
  const plane = new Plane(new Vector3(0,0,1), 200);
  const batches = new NorthBatches(root,{value:0},[],low);
  const cars = [-170,-195,-220].map(z=>{
    const car = new Mesh();
    car.userData.trainId = 'trip';
    car.position.z = z;
    return car;
  });
  const draw = (view = new Frustum()) => {
    batches.begin();
    for (const car of cars) batches.add(car,0,'#123456',plane);
    batches.finish(camera,view,1000,'trip');
    return root.children.filter(m=>m.visible).map(m=>{
      const mesh = m as Mesh<import('three').InstancedBufferGeometry,import('three').Material>;
      return [mesh.geometry.instanceCount,mesh.material.clippingPlanes!.includes(plane)];
    });
  };
  try {
    expect(draw()).toEqual([[1,false],[1,true]]);
    const away = new Frustum();
    away.planes[0].set(new Vector3(0,0,1), 175);
    expect(draw(away)).toEqual([[1,false]]);
    expect(draw()).toEqual([[1,false],[1,true]]);
    for (const car of cars) car.position.z += 90;
    expect(draw()).toEqual([[3,false]]);
  } finally { batches.dispose(); }
});

it('submits timetable cars first across fast advances and backward seeks past a full yard',()=>{
  const root=new Mesh(), camera=new PerspectiveCamera();
  const parked=Array.from({length:8},(_,i)=>({
    matrices:Array.from({length:6},(_,j)=>new Matrix4().makeTranslation(100+i,0,-j*24)),
  }));
  const batches=new NorthBatches(root,{value:0},[],false,parked);
  const view=new Frustum();
  for(const p of view.planes)p.constant=1e6;
  const distant=()=> (root.getObjectByName('North Line distant') as Mesh<import('three').InstancedBufferGeometry>).geometry;
  try {
    batches.begin();
    batches.finish(camera,view,1);
    expect(distant().instanceCount).toBe(48);
    const plane=new Plane();
    batches.connectBoard([plane]);
    const material=(root.children[0] as Mesh).material;
    expect(!Array.isArray(material) && material.clippingPlanes?.[0]).toBe(plane);
    const cars=Array.from({length:120},(_,i)=>{
      const car=new Mesh();
      car.userData.trainId=String(Math.floor(i/6));
      return car;
    });
    for(const t of [0,60,120,900,5,0]) {
      batches.begin();
      for(const [i,car] of cars.entries()) {
        car.position.set(i,0,-1000-t);
        batches.add(car,0,'#ffffff');
      }
      batches.finish(camera,view,1);
      const g=distant();
      expect(g.instanceCount).toBe(168);
      expect(root.children).toHaveLength(1);
      for(let i=0;i<120;i++) {
        expect(g.attributes.railFrame.array[16*i+14]).toBe(-1000-t);
        expect(g.attributes.railService.getW(i)).toBe(0);
      }
      for(let i=120;i<168;i++)expect(g.attributes.railService.getW(i)).toBe(i%6===0||i%6===5?2:3);
    }
    view.planes[0].set(new Vector3(-1,0,0),50);
    batches.begin();
    batches.finish(camera,view,1);
    expect(distant().instanceCount).toBe(0);
  } finally { batches.dispose(); }
});
