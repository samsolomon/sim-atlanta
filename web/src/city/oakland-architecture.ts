import { DoubleSide, Group, Matrix4, Mesh, MeshLambertMaterial } from 'three';
import { surfaces } from '../materials';
import { Builder, compactAttributes } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { lettering } from './inman-kit';

const white = surfaces.brick({ colour: 'painted' }).colour;
const red = surfaces.brick().colour;
const granite = '#989284', trim = '#d2caba', iron = '#393933';

// Walk-through semicircular opening. Fill the spandrels and the underside of
// the arch separately, so the open porch reads from both sides.
function arch(b: Builder, frame: Matrix4, u: number, spring: number, top: number, radius: number, depth: number, colour: string) {
  const m = frame.elements;
  const p = (x: number, y: number, z: number) => [m[12]+m[0]*(x+u)+m[8]*z, m[13]+y, m[14]+m[2]*(x+u)+m[10]*z];
  for (let i=0; i<10; i++) {
    const a = i*Math.PI/10, c = (i+1)*Math.PI/10;
    const x = radius*Math.cos(a), y = spring+radius*Math.sin(a);
    const X = radius*Math.cos(c), Y = spring+radius*Math.sin(c);
    for (const d of [-depth,depth]) b.quad(p(x,y,d),p(X,Y,d),p(X,top,d),p(x,top,d),colour);
    b.quad(p(x,y,depth),p(X,Y,depth),p(X,Y,-depth),p(x,y,-depth),colour);
  }
}

export const bellTowerId = 'osm:way:270494282';
export function bellTower(buildings: VBuilding[], site: VBuilding, base: number | null, ground: (x: number, z: number) => number | null) {
  if (site.id !== bellTowerId || base === null) return null;
  const shell = new Builder(), light = new Builder(), belfry = new Builder();
  const x = 1708.36, z = 575.34;
  const y = Math.max(...site.rings[0].map(([u,v]) => ground(u,v) ?? base)) - .25;
  shell.box(15.8, 2.6, 11.7, x,y-.48,z,granite);
  for (const floor of [.86,4.96,9.06]) shell.box(16,.26,11.9,x,y+floor,z,white);
  shell.box(15.6,.12,11.5,x,y+9.25,z,'#827e76');
  // Recessed rooms leave a continuous loggia along the outside.
  light.box(11,8,7,x,y+4.93,z,'#958678');
  for (let i=0; i<4; i++) {
    const a = i*Math.PI/2, n = i%2 ? 3 : 4;
    const d = i%2 ? 7.68 : 5.63, w = i%2 ? 11.7 : 15.8;
    const frame = new Matrix4().makeRotationY(a).setPosition(x+d*Math.sin(a),y,z+d*Math.cos(a));
    const pitch = w/n;
    for (let j=0; j<n; j++) {
      if (!i && j===1) continue;
      const u = (j+.5)*pitch-w/2;
      for (const h of [.98,5.08]) {
        arch(shell,frame,u,h+1.96,h+3.93,1.57,.22,white);
        for (const s of [-1,1]) {
          const width = pitch/2-1.57;
          shell.box(width,3.96,.44,u+s*(1.57+width/2),h+1.96,0,white,frame);
        }
        if (h>2) {
          shell.box(3.2,.07,.08,u,h+.9,0,iron,frame);
          for (let k=-4;k<=4;k++) shell.box(.045,.9,.045,u+k*.34,h+.45,0,iron,frame);
        }
      }
    }
    shell.box(w,.32,.52,0,9.34,0,white,frame);
  }
  const tx=x-1.975, tz=z+4.15;
  shell.box(4.01,9.05,4.05,tx,y+5.31,tz,white);
  for (const h of [4.92,9.76,13.62,14]) shell.box(4.33,.19,4.37,tx,y+h,tz,trim);
  light.box(1.06,2.32,.1,tx,y+7.13,tz+2.04,'#625f55');
  for (let i=0; i<4; i++) {
    const a=i*Math.PI/2;
    const frame=new Matrix4().makeRotationY(a).setPosition(tx+1.8*Math.sin(a),y,tz+1.8*Math.cos(a));
    arch(belfry,frame,0,11.44,13.6,1.08,.22,white);
    for (const s of [-1,1]) belfry.box(.94,3.83,.44,s*1.55,11.7,0,white,frame);
    belfry.box(4.07,.67,.44,0,14.23,0,white,frame);
    for (let k=-2;k<=2;k++) belfry.box(.52,.53,.46,k*.89,14.81,0,white,frame);
    light.box(2.16,.12,.45,0,9.91,0,'#ac9b7a',frame);
  }
  // Cut each riser into the sloping approach. The top tread meets the porch slab.
  const landing = ground(x+1.975,z+7.5) ?? base;
  const steps = Math.max(1,Math.ceil((y+.99-landing)/.18));
  for (let i=0;i<steps;i++) {
    const top = landing+(y+.99-landing)*(i+1)/steps;
    shell.box(3.1,top-base+.3,.31,x+1.975,(top+base-.3)/2,z+5.95+(steps-i-.5)*.3,granite);
  }
  const group = new Group();
  group.name = 'Oakland Bell Tower';
  const lamps = new MeshLambertMaterial({ vertexColors:true, emissive:'#ffbc62', emissiveIntensity:0 });
  const uplights = new MeshLambertMaterial({ vertexColors:true, side:DoubleSide, emissive:'#ffebc3', emissiveIntensity:0 });
  for (const [b,m] of [[belfry,uplights],[shell,new MeshLambertMaterial({vertexColors:true,side:DoubleSide})],[light,lamps]] as const) {
    const mesh = new Mesh(compactAttributes(b.geometry({byteNormals:true})),m);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, buildings: buildings.filter(b=>b.id!==site.id), triangles:(shell.vertices+light.vertices+belfry.vertices)/3,
    setNight(night:number) { lamps.emissiveIntensity=night*.85; uplights.emissiveIntensity=night*.45; } };
}

export function westGate(y: number) {
  const b=new Builder();
  const m=new Matrix4().makeRotationY(-Math.PI/2).setPosition(1525,y,717.53);
  arch(b,m,0,2.68,6,2.7,.54,red);
  for (const s of [-1,1]) {
    b.box(1.1,7.12,1.3,s*3.25,2.95,0,red,m);
    b.box(1.3,.22,1.48,s*3.25,6.56,0,granite,m);
    b.box(1.24,1.54,1.42,s*3.25,.16,0,granite,m);
    b.box(.52,3.56,.69,s*6.52,1.29,0,red,m);
    b.box(2.54,.12,.09,s*5.03,2.55,0,iron,m);
    for (let j=0;j<12;j++) b.box(.06,3,.06,s*(3.91+j*.21),1.25,0,iron,m);
  }
  b.box(5.43,.64,1.1,0,6.24,0,red,m);
  b.box(4.32,.83,.11,0,5.98,.6,trim,m);
  lettering('OAKLAND',.133,false,(a,c,h,k)=>{
    const p=(u:number,v:number)=>[1524.33,y+6.31+v,715.735+u];
    b.quad(p(a,h),p(c,h),p(c,k),p(a,k),iron);
  });
  return new Mesh(compactAttributes(b.geometry({byteNormals:true})),new MeshLambertMaterial({vertexColors:true,side:DoubleSide}));
}
