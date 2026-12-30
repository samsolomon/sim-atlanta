// @lab-models
import { BufferAttribute, Color, Vector3, type BufferGeometry, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { createSalesforceTower, salesforceTowerFar } from '../../models/landmarks/salesforce-tower';
import { createTwoAlliance, twoAllianceFar } from '../../models/landmarks/two-alliance';
import { createThreeAlliance, threeAllianceFar } from '../../models/landmarks/three-alliance';
import { createElora, eloraFar } from '../../models/landmarks/elora';
import { createParkPlacePeachtree, parkPlacePeachtreeFar } from '../../models/landmarks/park-place-peachtree';
import { createPeachtree2828, peachtree2828Far } from '../../models/landmarks/peachtree-2828';
import { createRealm, realmFar } from '../../models/landmarks/realm';
import { createMonarchTower, monarchTowerFar, createTowerPlace, towerPlaceFar } from '../../models/landmarks/buckhead-offices';
import { createVillageNorth, createVillageNorthFar, createVillagePeachtree, createVillagePeachtreeFar,
  createVillageSouth, createVillageSouthFar } from '../../models/landmarks/village-district';
import { OFFICE_BOX } from '../../materials/facade';
import { SURFACE_KINDS } from '../../materials/glsl';
import { litHash, seedOf } from '../skin-kit';
import { landOriginY, unitsPerMetre } from './upload';
import { mergeForm, StripLandmark } from './strip-landmark';
import { cost, type Selection } from './selection';
import type { Row } from './packets';

// First mapped corner and ring length identify a whole extrusion in expand() order.
// Coordinates use the Five Points frame. The base is the strip shell's street level.
interface Ring { firstX: number; firstZ: number; y: number; sides: number; sharpOnly?: boolean }
function site(id: string, row: string, x: number, y: number, z: number, firstX: number, firstZ: number,
    sides: number, far: () => Group, near: (low: boolean) => {group: Group; setNight(level: number): void},
    low: number, high: number, extra: Ring[] = [], sharpOnly = false) {
  return { id, row, x, y, z, rings:[{ firstX, firstZ, sides, y, sharpOnly }, ...extra], far, near, low, high };
}
export const sites = [
  site('park-place-peachtree','0/38/29',317.85,-44,-8179.94,287.84,-8196.5,16,parkPlacePeachtreeFar,createParkPlacePeachtree,1478,5088),
  site('2828-peachtree','0/38/29',578.10,-37.12,-8799.74,592.94,-8813.1,5,peachtree2828Far,createPeachtree2828,1027,2269),
  site('tower-place-100','0/40/27',1908.65,-26.87,-10401.61,1904.28,-10430.39,68,towerPlaceFar,createTowerPlace,592,1338),
  site('realm','0/40/27',2060.82,-18.87,-10217.48,2021.96,-10283.89,17,realmFar,createRealm,1296,3966),
  site('monarch-tower','0/41/26',2510.70,-29.24,-10884.91,2495.32,-10919.81,26,monarchTowerFar,createMonarchTower,1094,2660),
  site('two-alliance','0/41/26',2308.74,-33.48,-10810.11,2332.66,-10842.41,8,twoAllianceFar,createTwoAlliance,258,798),
  site('three-alliance','0/41/26',2230.55,-35.49,-10914.54,2280.86,-10919.06,7,threeAllianceFar,createThreeAlliance,482,1768),
  site('elora','0/41/26',2275.50,-22.26,-10538.5,2240.76,-10536.12,8,eloraFar,createElora,514,1584,[],true),
  site('salesforce-tower','0/42/27',3188.53,-36.59,-10326.50,3146.19,-10349.07,7,salesforceTowerFar,createSalesforceTower,372,762),
  // Village plans are relative to the projected 33.8395, -84.380 origin plus VILLAGE_ORIGINS.
  site('village-north','0/39/28',1171.43,-16.33,-9428.30,1172.86,-9456.57,20,createVillageNorthFar,createVillageNorth,996,3132,
    [{firstX:1172.86,firstZ:-9456.57,y:-15.90,sides:18}]),
  site('village-south','0/39/28',1035.43,-17.70,-9313.30,974.70,-9292.35,22,createVillageSouthFar,createVillageSouth,493,1945,
    [{firstX:979.60,firstZ:-9307.38,y:-19.03,sides:5}]),
  site('village-peachtree','0/39/28',1063.43,-18.18,-9428.30,1086.05,-9422.32,5,createVillagePeachtreeFar,createVillagePeachtree,174,474,
    [{firstX:1080.64,firstZ:-9477,y:-17.29,sides:5,sharpOnly:true}],true),
];
type Site = typeof sites[number];

function shell(row: Row, g: BufferGeometry, s: Ring) {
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
  for (const model of models) for (const s of model.rings) {
    if (overview && s.sharpOnly) continue;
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
  const forms = models.map(s=>{
    const radius = s.id.startsWith('village-') ? 90 : s.id==='realm' ? 72 : 45;
    const floor = foundation(row,land,s,radius);
    return { site:s, floor, ...farVertices(s,floor) };
  });
  const count = forms.reduce((n,f)=>n+f.order.length,0);
  if (free.size<forms.reduce((n,f)=>n+f.vertices.length,0) || removed<count) return [];
  // Compact towards the end, leaving the new boxes at the beginning.
  let to = ix.length;
  for (const {start,end} of ranges.reverse()) {
    to -= cursor-end;
    ix.copyWithin(to,end,cursor);
    cursor = start;
  }
  ix.copyWithin(removed,0,cursor);
  const index = new BufferAttribute(ix.subarray(removed-count),1);
  g.setIndex(index);
  const slots = free.values();
  let at = 0;
  const {position:p, normal:n, color, aBase, aStyle} = g.attributes;
  return forms.map(({site,floor,vertices,order})=>{
    const start = at;
    const ids = vertices.map(({point,axis,paint})=>{
      const v = slots.next().value!;
      p.array[3*v] = Math.round((point.x-row.coverage[0]+300)*unitsPerMetre);
      p.array[3*v+1] = Math.round((100+point.y)*unitsPerMetre);
      p.array[3*v+2] = Math.round((point.z-row.coverage[1]+300)*unitsPerMetre);
      n.setXYZ(v,axis.x,axis.y,axis.z);
      color.setXYZ(v,paint.x,paint.y,paint.z);
      aStyle.setX(v,Math.abs(axis.y)<.1 ? 19 : -1);
      aBase.setX(v,Math.round(site.y));
      return v;
    });
    for (const i of order) index.setX(at++,ids[i]);
    return { site, floor, start, end:at };
  });
}

// The Lab boxes carry colour and scale on the mesh. Village's multi-part forms
// carry colour per vertex. Weld only identical corners, preserving hard normals.
function farVertices(s: Site, floor: number) {
  const group = s.far();
  group.updateMatrixWorld();
  const mesh = group.children[0] as Mesh<BufferGeometry,MeshLambertMaterial>;
  const {position,normal,color} = mesh.geometry.attributes;
  const vertices: {point:Vector3; axis:Vector3; paint:Vector3}[] = [];
  const order: number[] = [], seen = new Map<string,number>();
  const tint = new Vector3().fromArray(mesh.material.color.toArray());
  for (let i=0; i<position.count; i++) {
    const point = new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
    point.x += s.x;
    point.z += s.z;
    point.y = point.y===0 ? floor : s.y+point.y;
    const axis = new Vector3().fromBufferAttribute(normal,i).transformDirection(mesh.matrixWorld);
    const paint = new Vector3().fromBufferAttribute(color,i).multiply(tint);
    const key = [...point,...axis,...paint].join(',');
    if (!seen.has(key)) {
      seen.set(key,vertices.length);
      vertices.push({point,axis,paint});
    }
    order.push(seen.get(key)!);
  }
  mesh.material.dispose();
  // farTower owns a shared unit box. Village builds its own geometry.
  if (s.id.startsWith('village-')) mesh.geometry.dispose();
  return {vertices,order};
}

// Like the Financial Center, let City's facade material supply the room grid,
// one-third occupancy, amber colour and per-room brightness on the glass alone.
// The residential and stone models draw their glass as patches in these paints.
const glassPaint: Record<string,string> = {
  elora:'#b4cfdc', '2828-peachtree':'#4f7ea6', 'park-place-peachtree':'#5d6c6f',
  realm:'#6fa9bd', 'tower-place-100':'#6d909f', 'monarch-tower':'#566a7e',
};

function towerWindows(s: Site, geometry: BufferGeometry, lamps: ArrayLike<number>, green: number) {
  const {position,normal,color,aSurface} = geometry.attributes, n = position.count;
  // Normalized RGB plus the two facade bytes take five bytes instead of six.
  const rgb = new BufferAttribute(new Uint8Array(3*n),3,true);
  const style = new Int8Array(n).fill(-1), base = new Int8Array(n).fill(Math.round(s.y));
  const glass = glassPaint[s.id] ? new Color(glassPaint[s.id]) : undefined;
  const curtain = SURFACE_KINDS.indexOf('curtain-glass');
  for (let i=0; i<n; i++) {
    const r=color.getX(i), g=color.getY(i), b=color.getZ(i);
    rgb.setXYZ(i,r,g,b);
    if (Math.abs(normal.getY(i))<.1 && (Math.round(aSurface.getX(i))===curtain ||
        (glass && Math.max(Math.abs(glass.r-r),Math.abs(glass.g-g),Math.abs(glass.b-b))<.0025)))
      style[i]=OFFICE_BOX;
  }
  // Authored panes are whole quads. Keep more warm suites in the apartments.
  const home = ['elora','2828-peachtree','park-place-peachtree','realm'].includes(s.id);
  const seed = seedOf(s.id);
  for (let i=0; i<lamps.length-green; i+=6) {
    const v=lamps[i];
    const accent = (s.id==='two-alliance' && color.getX(v)>.8) ||
      (s.id==='three-alliance' && position.getY(v)<7);
    const kind = accent || litHash(seed,0,i/6,0)<(home ? .08 : .32) ? -4 : -2;
    for (let j=i; j<Math.min(i+6,lamps.length-green); j++) style[lamps[j]]=kind;
  }
  // Only Tower Place's green verticals need a colour swap at dusk.
  style.fill(-5,n-green);
  geometry.setAttribute('color',rgb);
  geometry.setAttribute('aStyle',new BufferAttribute(style,1));
  geometry.setAttribute('aBase',new BufferAttribute(base,1));
}

export function nearForm(s: Site, low: boolean, floor: number) {
  const model = s.near(low);
  const village = s.id.startsWith('village-');
  model.setNight(1);
  const glow: number[] = [];
  for (const child of model.group.children.slice(village ? 1 : 2)) {
    const lamp = child as Mesh<BufferGeometry,MeshLambertMaterial>;
    const rgb = lamp.material.emissive.clone().multiplyScalar(village ? 32*lamp.material.emissiveIntensity : 1);
    for (let i=0; i<lamp.geometry.attributes.position.count; i++) glow.push(rgb.r,rgb.g,rgb.b);
  }
  const form = mergeForm(model.group);
  const p = form.geometry.attributes.position;
  for (let i=0; i<p.count; i++) if (p.getY(i)<=0) p.setY(i,Math.min(p.getY(i),floor-s.y));
  form.geometry.computeBoundingSphere();
  if (!village) towerWindows(s,form.geometry,form.lit,glow.length/3);
  const lit = new Uint16Array(glow.length/3);
  for (let i=0; i<lit.length; i++) lit[i]=form.lit[form.lit.length-lit.length+i];
  return { ...form, glow:Float32Array.from(glow), lit };
}

export function placeLabModels(group: Group, mesh: Mesh, ranges: ReturnType<typeof replaceLabShells>,
    selection: Selection, night: {value:number}, release: (()=>void)[]) {
  // The LOD must switch the index before Three uploads the row on this frame.
  group.remove(mesh);
  const low = selection.tier==='low';
  const windows = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  for (const {site:s,start,end,floor} of ranges) {
    const index = mesh.geometry.index!, box = index.array.slice(start,end);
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
          else index.array.fill(box[0],start,end);
          index.needsUpdate = true;
        },
      },
    },night,selection,windows.clippingPlanes,undefined,windows);
    group.add(landmark);
    release.push(()=>landmark.dispose());
  }
  group.add(mesh);
}
