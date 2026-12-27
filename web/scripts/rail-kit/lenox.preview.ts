import { forecourts } from './access';
import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { CAR_FLOOR, CAR_WIDTH, cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import { gap } from './station-panel';
import type { Fixture } from './preview';

export const studySite = { base:0, left:-14, right:14, street:6.5 };
const metal = '#364653', stone = '#b4aea4', glass = '#507184', cream = '#e6e1d5';
export function lenox(low: boolean, cut: boolean, site = studySite, access = false) {
  const { base,left,right,street } = site;
  if (![base,left,right,street].every(Number.isFinite) || left > -10 || right < 14 || street < 6.4)
    throw Error('Inadequate tunnel section');
  const b = new Builder(), lights = new Builder(), context = new Builder();
  const parts: Record<string, number> = {};
  function part(name: string, draw: () => void) {
    const start = b.vertices;
    draw();
    parts[name] = (b.vertices-start)/3;
  }
  function box(x: number, z: number, w: number, l: number, y: number, h: number, c: string, target = b) {
    target.box(w,h,l,x,y+h/2,z,c);
  }
  // The lab cut removes only the near half of the overburden. Keep
  // both glazed entrances in place. The development is a neutral proxy.
  const west = cut ? -1 : left-4, east = right+4;
  box((left+right)/2,0,right-left+8,600,-.68,.5,'#918675',context);
  box((west+east)/2,14,east-west,512,street-.75,.75,'#ab9e88',context);
  box((west+east)/2,-110,east-west,60,street,7.5,'#aaa49b',context);
  for (const x of [left,right]) {
    if (!cut || x === right) box(x,14,1,512,-.18,street-.57,stone,context);
    for (const z of [-257,285]) box(x,z,1,30,-.18,street+.18,stone,context);
  }
  for (const x of [-6.8,7.4]) {
    box(x,0,3.2,600,-.18,.11,'#74695e',context);
    for (const side of [-1,1]) box(x+side*.7175,0,.1,600,-.07,.07,cream,context);
  }
  part('portals', () => {
    const l = cut ? west : left+.5, r = right-.5;
    for (const z of [-241.5,269.5]) {
      box((l+r)/2,z,r-l,1,street-1.25,.5,metal);
      box((l+r)/2,z,r-l,1.15,street-1.4,.15,cream);
    }
  });
  part('island', () => {
    const lip = CAR_WIDTH/2+gap, l = -6.8+lip, r = 7.4-lip;
    box((l+r)/2,0,r-l,174,-.18,CAR_FLOOR+.18,'#ba9b7c');
    for (const x of [l+.18,r-.18]) box(x,0,.36,174,CAR_FLOOR,.01,'#f2ce74');
    for (let z = -80; z <= 80; z += low ? 20 : 10)
      box(.3,z,.45,.45,CAR_FLOOR,street-.75-CAR_FLOOR,stone);
  });
  function entrance(z: number) {
    const sill = street+3.6, panels = low ? 6 : 12;
    const arch = (i: number) => [8-6.45*Math.cos(i*Math.PI/panels),sill+4.25*Math.sin(i*Math.PI/panels)];
    if (access) {
      // Recess the south-facing doors behind the canopy. The arch
      // and side walls continue across the full vestibule.
      box(8,z-1.5,12,20,street,3.6,glass);
      for (const x of [3.5,12.5]) box(x,z+10,3,3,street,3.6,glass);
      box(8,z+10,6,3,street+2.65,.65,stone);
    } else box(8,z,12,23,street,3.6,glass);
    box(8,z,12.6,23.6,sill-.3,.3,stone);
    for (let i = 0; i < panels; i++) {
      const [x,y] = arch(i), [u,v] = arch(i+1);
      const len = Math.hypot(u-x,v-y);
      const m = new THREE.Matrix4().makeRotationZ(Math.atan2(v-y,u-x));
      m.setPosition((x+u)/2,(y+v)/2,z);
      b.box(len+.04,.16,25,0,0,0,'#71909a',m);
      if (!low) for (const dz of [-8,-4,0,4,8]) b.box(len+.07,.26,.16,0,0,dz,metal,m);
      for (const side of [-1,1]) {
        b.box(len+.08,.44,.56,0,0,side*12.25,metal,m);
        const a = [8,sill,z+side*11.5], l = [x,y,a[2]], r = [u,v,a[2]];
        b.tri(a,side>0?r:l,side>0?l:r,glass);
      }
    }
    for (const side of [-1,1]) {
      const front = z+side*11.5;
      // Meet the actual faceted arch on both tiers. Avoid bars floating
      // above the lower six-panel vault.
      for (let i = 2; i <= panels-2; i += low ? 1 : 2) {
        const [x,y] = arch(i);
        box(x,front,.16,.26,sill,y-sill,metal);
      }
      box(8,front,12.9,.26,sill,.16,metal);
      for (const x of [3,13]) box(x,front,.74,.74,street,3.6,stone);
      const doors = access && side > 0 ? front-3 : front;
      box(8,doors+side*.18,6,.4,street,2.65,'#33434a');
      for (const x of [6,8,10]) {
        box(x,doors+side*.42,.14,.16,street,2.65,cream);
        box(x,front+side*.03,1.65,.05,sill+.25,.58,'#dbbb8d',lights);
      }
      for (const dz of (low ? [-9,0,9] : [-10,-6,-2,2,6,10]))
        box(8+side*6,z+dz,.28,.32,street,3.6,metal);
      box(8+side*6,z,.14,22,street+2.7,.22,'#ffedcf',lights);
    }
    box(8,z+17,16,11,street,.04,stone);
    box(8,z+15,12,7,street+3.1,.4,stone);
    for (const x of [3,13]) box(x,z+17,.62,.62,street,3.1,stone);
    box(1,z+16,.16,.16,street,4.6,metal);
    box(1,z+16,1.9,.48,street+4.6,.24,metal);
  }
  // The four pole lamps also burn by day. Keep them first in the
  // same draw and expose the rest of the fittings only at night.
  for (const z of [-12,149]) {
    for (const x of [.35,1.65]) box(x,z+16,.6,.54,street+4.4,.22,'#ffdd99',lights);
  }
  const lampVertices = lights.vertices;
  if (access) forecourts(context,lights,street,east);
  part('north entrance', () => entrance(-12));
  part('south entrance', () => entrance(149));
  function mesh(builder: Builder, name: string, lit = false) {
    const m = new THREE.Mesh(compactAttributes(builder.geometry({byteNormals:true})),lit
      ? new THREE.MeshBasicMaterial({vertexColors:true}) : new THREE.MeshLambertMaterial({vertexColors:true}));
    m.name = name;
    m.position.y = base;
    m.castShadow = m.receiveShadow = !lit;
    return m;
  }
  const station = mesh(b,'Lenox');
  station.userData.parts = parts;
  return { station, lampVertices, lights:mesh(lights,'Night fittings',true), ground:mesh(context,'Study cover') };
}

const preview: Fixture = (params, low, night) => {
  const before = params.has('before'), cut = params.has('section');
  const { station,lights,ground,lampVertices } = lenox(low,cut,studySite,params.has('access'));
  const colour = LINE_COLORS.blue;
  const car = new THREE.Mesh(cq400Geometry({cab:true,u0:0,u1:.25},colour),cq400Material(colour,{value:1},night));
  car.name = 'Scale CQ400';
  car.position.set(-6.8,studySite.base,cut ? 59 : 284);
  car.castShadow = true;
  station.visible = !before;
  lights.visible = !before;
  function setNight(on: boolean) {
    lights.geometry.setDrawRange(0, on ? Infinity : lampVertices);
  }
  setNight(!!night.value);
  return { title:'Lenox', meshes:[ground,station,lights,car],
    setNight };
};
export default preview;
