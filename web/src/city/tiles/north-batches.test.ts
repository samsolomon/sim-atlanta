import { expect, it, vi } from 'vitest';
import { Frustum, Matrix4, Mesh, PerspectiveCamera } from 'three';
import { NorthBatches, railTriangles, trainForms } from './north-batches';
import { CAR_GAP, CAR_LENGTH, cq400DistantGeometry } from '../../vignette/cq400';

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
