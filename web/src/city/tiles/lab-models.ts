// @lab-models
import { BufferAttribute, Vector3, type BufferGeometry, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { createSalesforceTower, salesforceTowerFar } from '../../models/landmarks/salesforce-tower';
import { createTwoAlliance, twoAllianceFar } from '../../models/landmarks/two-alliance';
import { createThreeAlliance, threeAllianceFar } from '../../models/landmarks/three-alliance';
import { createElora, eloraFar } from '../../models/landmarks/elora';
import { createParkPlacePeachtree, parkPlacePeachtreeFar } from '../../models/landmarks/park-place-peachtree';
import { createPeachtree2828, peachtree2828Far } from '../../models/landmarks/peachtree-2828';
import { createRealm, realmFar } from '../../models/landmarks/realm';
import { createMonarchTower, monarchTowerFar, createTowerPlace, towerPlaceFar } from '../../models/landmarks/buckhead-offices';
import { landOriginY, unitsPerMetre } from './upload';
import { mergeForm, StripLandmark } from './strip-landmark';
import { cost, type Selection } from './selection';
import type { Row } from './packets';

// First mapped corner and ring length identify a whole extrusion in expand() order.
// Coordinates use the Five Points frame. The base is the strip shell's street level.
function site(id: string, row: string, x: number, y: number, z: number, firstX: number, firstZ: number,
    sides: number, far: () => Group, near: (low: boolean) => {group: Group; setNight(level: number): void},
    low: number, high: number) {
  return { id, row, x, y, z, firstX, firstZ, sides, far, near, low, high };
}
export const sites = [
  site('park-place-peachtree','0/38/29',317.85,-44,-8179.94,287.84,-8196.5,16,parkPlacePeachtreeFar,createParkPlacePeachtree,1478,5088),
  site('2828-peachtree','0/38/29',578.10,-37.12,-8799.74,592.94,-8813.1,5,peachtree2828Far,createPeachtree2828,1027,2269),
  site('tower-place-100','0/40/27',1908.65,-26.87,-10401.61,1904.28,-10430.39,68,towerPlaceFar,createTowerPlace,592,1338),
  site('realm','0/40/27',2060.82,-18.87,-10217.48,2021.96,-10283.89,17,realmFar,createRealm,1296,3966),
  site('monarch-tower','0/41/26',2510.70,-29.24,-10884.91,2495.32,-10919.81,26,monarchTowerFar,createMonarchTower,1094,2660),
  site('two-alliance','0/41/26',2308.74,-33.48,-10810.11,2332.66,-10842.41,8,twoAllianceFar,createTwoAlliance,258,798),
  site('three-alliance','0/41/26',2230.55,-35.49,-10914.54,2280.86,-10919.06,7,threeAllianceFar,createThreeAlliance,482,1768),
  site('elora','0/41/26',2275.50,-22.26,-10538.5,2240.76,-10536.12,8,eloraFar,createElora,514,1584),
  site('salesforce-tower','0/42/27',3188.53,-36.59,-10326.50,3146.19,-10349.07,7,salesforceTowerFar,createSalesforceTower,372,762),
];
type Site = typeof sites[number];

function shell(row: Row, g: BufferGeometry, s: Site) {
  const p = g.attributes.position.array, ix = g.index!.array;
  const [left, top] = row.coverage;
  const x = (s.firstX-left+300)*unitsPerMetre, z = (s.firstZ-top+300)*unitsPerMetre;
  const y = (s.y+100)*unitsPerMetre;
  const count = 6*s.sides + 3*(s.sides-2);
  for (let i=0; i+count<=ix.length; i+=3) {
    const k = 3*ix[i];
    if (Math.abs(p[k]-x)>.51 || Math.abs(p[k+2]-z)>.51 || Math.abs(p[k+1]-y)>.51) continue;
    // Every wall starts on the same floor and the last one closes the ring.
    for (let j=i; j<i+6*s.sides; j+=6) {
      const next = j+6===i+6*s.sides ? i : j+6;
      if (p[3*ix[j]+1]!==p[k+1] || ix[j]!==ix[j+3] || ix[j+2]!==ix[j+4] ||
          p[3*ix[j+1]]!==p[3*ix[next]] || p[3*ix[j+1]+2]!==p[3*ix[next]+2]) return;
    }
    return { start:i, end:i+count };
  }
}

// The atlas and sharp land have different diagonals and grades. Extend the walls
// down to the lowest vertex of the triangles under this footprint, leaving the
// surveyed roof and window base alone. No ground plane or lift under the building.
function foundation(row: Row, land: BufferGeometry, s: Site, radius: number) {
  const p = land.attributes.position.array, ix = land.index!.array;
  const x = (s.x-row.coverage[0])*unitsPerMetre, z = (s.z-row.coverage[1])*unitsPerMetre;
  const r = radius*unitsPerMetre;
  let y = s.y;
  for (let i=0; i<ix.length; i+=3) {
    const a=ix[i]*3, b=ix[i+1]*3, c=ix[i+2]*3;
    if (Math.min(p[a],p[b],p[c])>x+r || Math.max(p[a],p[b],p[c])<x-r ||
        Math.min(p[a+2],p[b+2],p[c+2])>z+r || Math.max(p[a+2],p[b+2],p[c+2])<z-r) continue;
    y = Math.min(y,landOriginY+Math.min(p[a+1],p[b+1],p[c+1])/unitsPerMetre);
  }
  return y;
}

// Replace before Skyline.pack, preserving the crown and lamp suffix. Reuse only slots
// exclusive to the removed shells. The original packet reservation covers both copies.
// Elora's 6.4 m generic building is absent from the overview. Its neighbours free room.
export function replaceLabShells(row: Row, g: BufferGeometry, overview: boolean, land: BufferGeometry) {
  const models = sites.filter(s=>s.row===row.key);
  if (!models.length) return [];
  const ranges = [];
  for (const s of models) {
    if (overview && s.id==='elora') continue;
    const range = shell(row,g,s);
    if (!range) return [];
    ranges.push(range);
  }
  ranges.sort((a,b)=>a.start-b.start);
  const ix = g.index!.array, free = new Set<number>();
  for (const {start,end} of ranges) for (let i=start; i<end; i++) free.add(ix[i]);
  let cursor = 0;
  for (const {start,end} of ranges) {
    while (cursor<start) free.delete(ix[cursor++]);
    cursor = end;
  }
  while (cursor<ix.length) free.delete(ix[cursor++]);
  const removed = ranges.reduce((n,r)=>n+r.end-r.start,0);
  if (free.size<24*models.length || removed<36*models.length) return [];
  // Compact towards the end, leaving the new boxes at the beginning.
  let to = ix.length;
  for (const {start,end} of ranges.reverse()) {
    to -= cursor-end;
    ix.copyWithin(to,end,cursor);
    cursor = start;
  }
  ix.copyWithin(removed,0,cursor);
  const first = removed-36*models.length;
  const index = new BufferAttribute(ix.subarray(first),1);
  g.setIndex(index);
  const slots = free.values();
  return models.map((s,i)=>{
    const floor = foundation(row,land,s,s.id==='realm' ? 72 : 45);
    const group = s.far();
    group.updateMatrixWorld();
    const mesh = group.children[0] as Mesh<BufferGeometry,MeshLambertMaterial>;
    const {position,normal} = mesh.geometry.attributes;
    const {position:p, normal:n, color, aBase, aStyle} = g.attributes;
    const point = new Vector3(), axis = new Vector3(), paint = mesh.material.color;
    const vertices = new Map<number,number>();
    for (let j=0; j<36; j++) {
      point.fromBufferAttribute(position,j);
      axis.fromBufferAttribute(normal,j);
      // A unit box has four distinct corners per face.
      const key = Math.floor(j/6)*8 + Number(point.x>0)*4 + Number(point.y>0)*2 + Number(point.z>0);
      if (!vertices.has(key)) {
        const v = slots.next().value!;
        vertices.set(key,v);
        const foot = point.y===0;
        point.applyMatrix4(mesh.matrixWorld);
        axis.transformDirection(mesh.matrixWorld);
        const u = s.x+point.x, w = s.z+point.z;
        p.array[3*v] = Math.round((u-row.coverage[0]+300)*unitsPerMetre);
        p.array[3*v+1] = Math.round((100+(foot ? floor : s.y+point.y))*unitsPerMetre);
        p.array[3*v+2] = Math.round((w-row.coverage[1]+300)*unitsPerMetre);
        n.setXYZ(v,axis.x,axis.y,axis.z);
        color.setXYZ(v,paint.r,paint.g,paint.b);
        aStyle.setX(v,Math.abs(axis.y)<.1 ? 19 : -1);
        aBase.setX(v,Math.round(s.y));
      }
      index.setX(i*36+j,vertices.get(key)!);
    }
    mesh.material.dispose();
    return { site:s, floor, start:i*36 };
  });
}

export function nearForm(s: Site, low: boolean, floor: number) {
  const model = s.near(low);
  // Keep each lamp run's tint, including Tower Place's green strips. The strip's
  // lit-vertex shader substitute uses linear colour in the static building draw.
  model.setNight(1);
  const glow: number[] = [];
  for (const child of model.group.children.slice(1)) {
    const lamp = child as Mesh<BufferGeometry,MeshLambertMaterial>;
    const rgb = lamp.material.emissive.clone().multiplyScalar(32*lamp.material.emissiveIntensity);
    for (let i=0; i<lamp.geometry.attributes.position.count; i++) glow.push(rgb.r,rgb.g,rgb.b);
  }
  const form = mergeForm(model.group);
  const p = form.geometry.attributes.position;
  for (let i=0; i<p.count; i++) if (p.getY(i)<=0) p.setY(i,Math.min(p.getY(i),floor-s.y));
  form.geometry.computeBoundingSphere();
  return { ...form, glow:Float32Array.from(glow), lit:Uint16Array.from(form.lit) };
}

export function placeLabModels(group: Group, mesh: Mesh, ranges: ReturnType<typeof replaceLabShells>,
    selection: Selection, night: {value:number}, release: (()=>void)[]) {
  // The LOD must switch the index before Three uploads the row on this frame.
  group.remove(mesh);
  const low = selection.tier==='low';
  for (const {site:s,start,floor} of ranges) {
    const index = mesh.geometry.index!, box = index.array.slice(start,start+36);
    const triangles = low ? s.low : s.high;
    // Two copies of 29 bytes per vertex plus lit indices and day/night RGB.
    const landmark = new StripLandmark({
      id:s.id, origin:[s.x,s.y,s.z], turn:0, enter:620, leave:700,
      farCost:cost(0), nearCost:cost(3*triangles*(58+26),triangles,1),
      build:()=>nearForm(s,low,floor),
      packedFar: {
        mesh,
        show(visible) {
          if (visible) index.array.set(box,start);
          else index.array.fill(box[0],start,start+36);
          index.needsUpdate = true;
        },
      },
    },night,selection,[mesh.material].flat()[0].clippingPlanes);
    group.add(landmark);
    release.push(()=>landmark.dispose());
  }
  group.add(mesh);
}
