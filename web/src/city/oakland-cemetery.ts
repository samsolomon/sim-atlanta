import { CylinderGeometry, DodecahedronGeometry, Group, InstancedMesh, Matrix4, Quaternion, MeshLambertMaterial, Vector3 } from 'three';
import { surfaces } from '../materials';
import { roadWidth } from '../terrain/transport-data';
import { Builder, cellRandom, compactAttributes, pointInRing, segDist, type P2 } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import type { TerrainCity } from '../terrain/transport-data';
import { westGate } from './oakland-architecture';

type Ground = (x: number, z: number) => number | null;
type Shape = 'tablet' | 'ledger' | 'obelisk' | 'vault' | 'wall' | 'oak' | 'magnolia';
const brick = surfaces.brick({ colour: 'deepRed' }).colour;
const pale = surfaces.limestone().colour;
const ash = '#a09d90', iron = '#343933';

function template(shape: Shape) {
  const b = new Builder();
  if (shape === 'oak' || shape === 'magnolia') {
    const oak = shape === 'oak';
    b.addGeometry(new CylinderGeometry(.014, .035, .64, 6).translate(0, .29, 0), '#645446');
    for (let i=0; i<6; i++) {
      const a = i*2.4, h = oak ? .62+.065*(i%3) : .33+i*.092;
      const r = oak ? .28 : .23-i*.026;
      const x = r*Math.cos(a), z = r*Math.sin(a);
      const limb = new Vector3(x,h-.29,z);
      const branch = new CylinderGeometry(.009,.02,limb.length(),5);
      branch.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),limb.normalize()));
      b.addGeometry(branch.translate(x/2,(h+.29)/2,z/2),'#655546');
      b.addGeometry(new DodecahedronGeometry(1).scale(r*1.28,.205,r*1.28).translate(x,h,z),
        oak ? ['#637e41','#80904c','#74904a'][i%3] : ['#315539','#416839','#536e39'][i%3]);
    }
    b.addGeometry(new DodecahedronGeometry(1).scale(oak ? .41 : .24,.226,oak ? .41 : .24).translate(0,.78,0),
      oak ? '#849b54' : '#507540');
  } else if (shape === 'wall') {
    b.box(1, 2.6, .38, 0, .5, 0, brick);
    b.box(1, .14, .48, 0, 1.87, 0, '#ac7257');
    b.box(.14, 2.8, .55, 0, .6, 0, '#984d39');
  } else if (shape === 'tablet') {
    b.box(.94, .4, .53, 0, 0, 0, ash);
    b.box(.72, .87, .21, 0, .62, 0, pale);
    b.addGeometry(new CylinderGeometry(.36, .36, .21, 8).rotateX(Math.PI/2).translate(0, 1, 0), pale);
  } else if (shape === 'ledger') {
    b.box(.91, .48, 1.88, 0, -.03, 0, '#bcb8ab');
    b.box(.81, .13, 1.78, 0, .26, 0, '#d6d0bd');
  } else if (shape === 'obelisk') {
    b.box(1.64, .65, 1.64, 0, -.04, 0, ash);
    b.box(1.19, .92, 1.19, 0, .7, 0, '#b6b3aa');
    b.box(1.39, .18, 1.39, 0, 1.2, 0, pale);
    for (const [top, base, h, y] of [[.36, .56, 3.4, 2.97], [0, .36, .46, 4.9]])
      b.addGeometry(new CylinderGeometry(top, base, h, 4).rotateY(Math.PI/4).translate(0, y, 0), pale);
  } else {
    b.box(4.3, 1.3, 5, 0, -.31, 0, ash);
    b.box(3.8, 2.73, 3.8, 0, 1.68, -.45, '#b5b1a6');
    b.box(1.48, 2.25, .12, 0, 1.43, 1.46, iron);
    for (const x of [-1.54, 1.54]) {
      b.addGeometry(new CylinderGeometry(.18, .23, 2.59, 8).translate(x, 1.64, 2), pale);
      for (const y of [.44, 2.88]) b.box(.59, .23, .59, x, y, 2, pale);
    }
    b.box(4.27, .39, 5.07, 0, 3.1, 0, pale);
    for (const s of [-1, 1]) {
      b.tri([0, 4, s*2.5], [-2*s, 3.28, s*2.5], [2*s, 3.28, s*2.5], ash);
      b.box(2.38, .18, 5.28, 0, 0, 0, '#827e71', new Matrix4().makeRotationZ(-s*.34).setPosition(s*1.08, 3.68, 0));
    }
  }
  return compactAttributes(b.geometry({ byteNormals: true }));
}

// Illustrative family plots on a global grid. Only the clipped ground polygon belongs
// to the section. Its straight cuts on the board edges must never become walls.
export function oaklandCanopy(city: TerrainCity) {
  const ring = city.ground?.find(g => g.name === 'Oakland Cemetery')?.rings[0];
  return ring && (([x,z,h,r]: number[]) => h>=10 && r>=4 && pointInRing(x,z,ring));
}

export function oakland(city: TerrainCity, trees: readonly number[][], ground: Ground, high: boolean) {
  const ring = city.ground?.find(g => g.name === 'Oakland Cemetery')?.rings[0];
  if (!ring) return null;
  const group = new Group();
  group.name = 'Oakland Cemetery';
  const batches = new Map<Shape, number[]>();
  const matrix = new Matrix4(), scale = new Vector3();
  function place(shape: Shape, x: number, z: number, angle: number, w: number, h: number, d: number) {
    const y = ground(x,z);
    if (y === null) return;
    let data = batches.get(shape);
    if (!data) batches.set(shape, data = []);
    matrix.makeRotationY(angle).scale(scale.set(w,h,d)).setPosition(x,y,z).toArray(data, data.length);
  }
  const blocked = new PlacementIndex<{ a: P2; b: P2; r: number }>(14);
  function avoid(a: P2, b: P2, r: number) {
    blocked.add({ a, b, r }, [a,b], r+4);
  }
  for (const road of [...city.roads, ...(city.terrainTransport?.roads ?? [])]) {
    if (!road.pts.some(([x,z]) => x>1500 && x<2190 && z>360 && z<820)) continue;
    const r = roadWidth(road)/2 + .5;
    for (let i=1; i<road.pts.length; i++) avoid(road.pts[i-1],road.pts[i],r);
  }
  for (const [x,z] of trees) if (x>1520 && x<2170 && z>380 && z<800) avoid([x,z],[x,z],.65);
  const buildings = new PlacementIndex<P2[]>(18);
  for (const site of city.buildings) {
    if (!site.rings[0].some(([x,z]) => x>1510 && x<2175 && z>370 && z<805)) continue;
    buildings.add(site.rings[0], site.rings[0]);
    const p = site.rings[0];
    for (let i=0; i<p.length; i++) avoid(p[i],p[(i+1)%p.length],1);
  }
  const {minX,maxX,minZ,maxZ} = city.bounds;
  for (let i=0; i<ring.length; i++) {
    const a = ring[i], b = ring[(i+1)%ring.length];
    avoid(a,b,.7);
    const dx = b[0]-a[0], dz = b[1]-a[1];
    if ((!dx && [minX,maxX].includes(a[0])) || (!dz && [minZ,maxZ].includes(a[1]))) continue;
    const length = Math.hypot(dx,dz), n = Math.ceil(length/4);
    for (let j=0; j<n; j++) {
      const t = (j+.5)/n, x = a[0]+dx*t, z = a[1]+dz*t;
      if (x<1530 && Math.abs(z-717.53)<6) continue;
      if (Math.hypot(x-1692,z-783)<2.5 || Math.hypot(x-2156,z-791)<2.6) continue;
      place('wall', x,z,-Math.atan2(dz,dx),length/n+.04,1,1);
    }
  }
  const y = minX<1525 && maxX>1525 && minZ<717 && maxZ>718 ? ground(1525,717.53) : null;
  const gate = y === null ? null : westGate(y);
  if (gate) {
    gate.name = 'Oakland Avenue gate';
    gate.castShadow = gate.receiveShadow = true;
    group.add(gate);
  }
  const canopy = oaklandCanopy(city);
  if (canopy) for (const tree of trees) {
    if (!canopy(tree)) continue;
    const [x,z,h,r] = tree, u = cellRandom(x,z);
    place(u<.36 ? 'magnolia' : 'oak',x,z,u*Math.PI*2,r*1.65,h,r*1.65);
  }
  const step = high ? 3.6 : 5.8;
  // Reserve family vaults before the smaller headstones on the tighter grid.
  for (const large of [true,false]) for (let x=1525; x<Math.min(maxX,2165); x+=step) for (let z=384; z<Math.min(maxZ,792); z+=step) {
    if (x<minX || z<minZ || !pointInRing(x,z,ring)) continue;
    const u = cellRandom(x,z), v = cellRandom(z,x);
    if (u>.88 || large !== (u<.024)) continue;
    const shape = u<.024 ? 'vault' : u<.09 ? 'obelisk' : u<.27 ? 'ledger' : 'tablet';
    const radius = shape==='vault' ? 3.6 : 1.2;
    if (blocked.at(x,z).some(e => segDist(x,z,e.a,e.b)<radius+e.r)) continue;
    if (buildings.at(x,z).some(b => pointInRing(x,z,b))) continue;
    if (large) avoid([x,z],[x,z],radius);
    const size = .76+v*.3;
    place(shape,x,z, x>1880 ? -.71 : -.02,size,shape==='vault' ? size : .62+v*.84,size);
  }
  // Same program as City species limbs. No per-instance colours or custom attributes.
  const material = new MeshLambertMaterial({ vertexColors: true });
  const meshes: InstancedMesh[] = [];
  for (const [shape,data] of batches) {
    const mesh = new InstancedMesh(template(shape),material,data.length/16);
    mesh.name = shape;
    mesh.instanceMatrix.array.set(data);
    mesh.castShadow = mesh.receiveShadow = true;
    meshes.push(mesh);
    group.add(mesh);
  }
  return { group, dispose() {
    for (const m of meshes) { m.dispose(); m.geometry.dispose(); }
    gate?.geometry.dispose();
    gate?.material.dispose();
    material.dispose();
  } };
}
