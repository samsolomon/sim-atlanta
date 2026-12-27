import { cutReturns } from './access';
import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { CAR_FLOOR, CAR_WIDTH, cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import { gap } from './station-panel';
import { pocketRails } from './pocket';
import type { Fixture } from './preview';

export const section = { base: 0, left: -16, right: 16, street: 6.4 };
const stone = '#b7b2a5', metal = '#485865', glass = '#476378', cream = '#e2ded0';
export function lindbergh(low: boolean, cut: boolean, site = section, access = false) {
  const { base, left, right, street } = site;
  if (![base,left,right,street].every(Number.isFinite) || left > -10 || right < 15 || street < 5.9)
    throw Error('Station section clearance');
  const b = new Builder(), glow = new Builder(), ground = new Builder();
  const costs: Record<string, number> = {};
  function part(name: string, draw: () => void) {
    const start = b.vertices;
    draw();
    costs[name] = (b.vertices - start) / 3;
  }
  function box(x: number, z: number, w: number, l: number, y: number, h: number, c: string, target = b) {
    target.box(w, h, l, x, y+h/2, z, c);
  }
  // Street and cut walls are disposable. The section removes the near
  // half of the building and deck, keeping both boarding surfaces.
  box(-42, 225, 160, 740, -.68, .5, '#988d79', ground);
  for (const edge of [left, right]) {
    if (cut && edge === left) continue;
    box(edge, 0, 1, 260, -.18, street+.18, '#8f877e', ground);
    box(edge + Math.sign(edge)*5.5, 0, 10, 260, street-.6, .6, '#bdb5a5', ground);
  }
  if (access && !cut) cutReturns(ground, glow, left, right, street);
  const lip = CAR_WIDTH/2 + gap;
  part('platforms', () => {
    for (const [l,r] of [[-6+lip,6.3-lip],[6.3+lip,6.3+lip+6]]) {
      box((l+r)/2, 0, r-l, 189, -.18, CAR_FLOOR+.18, '#c39875');
      box(l+.18, 0, .36, 189, CAR_FLOOR, .01, '#eeca69');
      if (l < 0) box(r-.18, 0, .36, 189, CAR_FLOOR, .01, '#eeca69');
    }
  });
  part('canopies', () => {
    for (const x of [0,11]) {
      box(x, 68, 6, 52, 4.64, .32, metal);
      for (const sign of [-1,1]) {
        box(x+sign*2.88,68,.24,52,4.58,.28,cream);
        box(x+sign*2.88,68,.26,51,4.52,.08,'#ffe1a8',glow);
      }
      for (let z = 47; z <= 89; z += low ? 21 : 10.5) {
        box(x,z,.45,.45,CAR_FLOOR,4.64-CAR_FLOOR,stone);
        if (!low) box(x,z,5.6,.3,4.36,.28,stone);
      }
    }
  });
  const west = cut ? 0 : left+.5, east = right-.5;
  part('deck', () => {
    box((west+east)/2,-34,east-west,150,street-.6,.6,stone);
    for (const x of [0,11]) {
      box(x,41,5,.1,street-.57,.11,'#ffdd9a',glow);
      for (const z of [-90,-55,-20,15,38])
        box(x,z,.65,.65,CAR_FLOOR,street-.6-CAR_FLOOR,stone);
    }
  });
  function hall(z: number) {
    const mid = (west+east)/2, w = east-west, eave = street+5.55;
    box(mid,z,w,24,street,5.55,glass);
    // Folded shoulders, deep projecting eaves and fascia over the doors.
    const profile = [[west-1.8,0],[west+2,0],[mid-w*.2,1.75],
      [mid+w*.2,1.75],[east-2,0],[east+1.8,0]];
    for (let i = 1; i < profile.length; i++) {
      const [a,h] = profile[i-1], [r,k] = profile[i];
      const m = new THREE.Matrix4().makeRotationZ(Math.atan2(k-h,r-a));
      m.setPosition((a+r)/2,eave+(h+k)/2,z);
      b.box(Math.hypot(k-h,r-a)+.06,.46,30,0,0,0,metal,m);
      for (const side of [-1,1]) {
        b.box(Math.hypot(k-h,r-a)+.06,.19,.16,0,0,side*15,cream,m);
        if (h+k) {
          const p = z+side*12;
          const l = [a,eave,p], u = [a,eave+h,p], v = [r,eave+k,p], q = [r,eave,p];
          if (h) b.tri(l,side>0?v:u,side>0?u:v,glass);
          if (k) b.tri(l,side>0?q:v,side>0?v:q,glass);
        }
      }
    }
    for (const sign of [-1,1]) {
      const front = z + sign*12;
      for (const x of [west+1,east-1]) {
        box(x,front+sign*1.25,.75,.75,street,5.55,cream);
        box(x,front+sign*1.25,1.25,1.25,eave-.55,.4,stone);
      }
      const bays = low ? 5 : 12;
      for (let i = 0; i <= bays; i++)
        box(west+.09+(w-.18)*i/bays,front,.18,.31,street,5.55,metal);
      for (const h of [2.3,4.2]) box(mid,front,w,.34,street+h,.15,metal);
      box(mid,front+sign*.65,w*.45,1.6,street+2.75,.24,metal);
      for (let i = -1; i <= 1; i++) {
        const x = mid+i*w*.18;
        box(x,front+sign*.03,w*.18,.045,street+3,1.2,['#398c87','#5772c4','#725ea6'][i+1],glow);
        box(x,front+sign*1.6,.8,.48,street+2.56,.2,'#fff0ca',glow);
      }
      if (!low) for (let i = -2; i <= 2; i++) {
        box(mid+i*1.28,front+sign*.16,1.16,.22,street,2.3,'#294453');
        box(mid+i*1.28,front+sign*.31,.85,.1,street+.9,.09,cream);
      }
    }
  }
  part('south hall', () => hall(14));
  part('north hall', () => hall(-77));
  function mesh(data: Builder, name: string, night = false) {
    const m = new THREE.Mesh(compactAttributes(data.geometry({ byteNormals:true })),night
      ? new THREE.MeshBasicMaterial({ vertexColors:true }) : new THREE.MeshLambertMaterial({ vertexColors:true }));
    m.name = name;
    m.position.y = base;
    m.receiveShadow = m.castShadow = !night;
    return m;
  }
  const station = mesh(b,'Lindbergh');
  station.userData.parts = costs;
  return { station, ground:mesh(ground,'Study cut'), lights:mesh(glow,'Night fittings',true) };
}

const preview: Fixture = (params, low, night) => {
  const before = params.has('before'), cut = params.has('section');
  const { station, ground, lights } = lindbergh(low, cut, section, params.has('access'));
  const rails = new THREE.Mesh(compactAttributes(pocketRails(low,before).geometry({ byteNormals:true })),
    new THREE.MeshLambertMaterial({ vertexColors:true }));
  rails.name = 'Running rails';
  rails.receiveShadow = true;
  const colour = LINE_COLORS.blue;
  const car = new THREE.Mesh(cq400Geometry({cab:true,u0:0,u1:.25},colour),cq400Material(colour,{value:1},night));
  car.name = 'Scale CQ400';
  car.position.set(-6,0,cut ? 38 : 68);
  car.castShadow = true;
  station.visible = !before;
  lights.visible = !before && !!night.value;
  return { title:'Lindbergh Center', meshes:[station,ground,rails,lights,car],
    setNight(on) { lights.visible = !before && on; } };
};
export default preview;
