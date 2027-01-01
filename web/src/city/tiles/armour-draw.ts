import { drawFanStudy, extraBerths, fanStudy } from './armour-fan-study';
import { Matrix4, Mesh, type BufferGeometry } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from '../../vignette/geom';
import { buildArmourShopShell } from '../../models/landmarks/armour-shop';
import { drawArmourBuffer, silhouette } from '../../models/landmarks/armour-yard';
import { armourLayout, armourRailhead, armourWorld } from './armour-track';
import { LOW_PARKED_PAIRS, armourPair, armourParked, armourShuntAt, armourShuntId, indexedArmourCar } from './armour-stock';
import { landOriginY } from './upload';

export type ArmourOptions = { tier: 'low' | 'high'; pilot?: boolean };

export function armourCost({tier,pilot}: ArmourOptions) {
  if (pilot) return tier==='high' ? {bytes:256*1024,triangles:2250} : {bytes:128*1024,triangles:800};
  const mode=fanStudy();
  if(mode==='high') return {bytes:2800000,triangles:27000};
  if(mode==='ribbon') return {bytes:750000,triangles:7400};
  if(mode==='paint') return {bytes:685000,triangles:6500};
  return tier==='high' ? {bytes:1572864,triangles:27000} : {bytes:655360,triangles:6200};
}

export function armourGeometry(options: ArmourOptions) {
  const {berths,pilotLine,rimMetres,shuntLine}=armourLayout();
  const distant=indexedArmourCar(false);
  let detailed=!options.pilot && options.tier==='high' ? indexedArmourCar(true) : undefined;
  const parked=(options.pilot ? [] : armourParked().slice(0,options.tier==='low' ? LOW_PARKED_PAIRS : 4))
    .map((berth,i)=>({id:berth.id,matrices:armourPair(berth.line,berth.centre),geometry:i===1 && detailed ? detailed : distant}));
  const mode=!options.pilot && fanStudy();
  let shell: BufferGeometry | undefined;
  if(mode && mode!=='high') {
    const cars=new Builder();
    silhouette(cars,new Matrix4());
    const raw=cars.geometry();
    shell=mergeVertices(raw);
    raw.dispose();
  }
  if(mode) for(const [i,line] of extraBerths().entries()) {
    parked.push({id:'illustrative:yard:armour-storage-'+(i+5),matrices:armourPair(line,line.length-36-i*8),geometry:shell ?? distant});
  }
  const moving={id:armourShuntId,matrices:armourPair(options.pilot ? pilotLine : shuntLine,
    options.pilot ? rimMetres : armourShuntAt(0).metres),geometry:distant};
  const structure:{geometry: BufferGeometry; matrix:Matrix4; light:boolean}[]=[];
  if (!options.pilot) {
    const site=buildArmourShopShell(true,true);
    const [x,z]=armourWorld([0,0]);
    const matrix=new Matrix4().makeRotationY(-Math.atan2(.1522215,.9883464)).setPosition(x,landOriginY+249.6,z);
    for (const [i,child] of site.group.children.entries()) {
      if (!(child instanceof Mesh)) continue;
      const geometry=child.geometry as BufferGeometry;
      geometry.deleteAttribute('aSurface');
      structure.push({geometry:mergeVertices(geometry),matrix,light:i===1});
      geometry.dispose();
      child.material.dispose();
    }
    const stops=new Builder();
    for(const line of [...berths,shuntLine]) {
      const at=line.length-.48;
      drawArmourBuffer(stops,line,at,false,armourRailhead(line,at),false);
    }
    if(mode) drawFanStudy(stops,mode);
    const geometry=stops.geometry();
    structure.push({geometry:mergeVertices(geometry),matrix:new Matrix4(),light:false});
    geometry.dispose();
  }
  const sets=[moving,...parked];
  const components=[...sets.flatMap(set=>set.matrices.map(()=>set.geometry)),...structure.map(part=>part.geometry)];
  return {
    sets,moving,structure,
    vertices:components.reduce((n,g)=>n+g.attributes.position.count,0),
    indices:components.reduce((n,g)=>n+g.index!.count,0),
    releaseStatic() {
      for(const part of structure) part.geometry.dispose();
      structure.length=0;
      sets.length=0;
      shell?.dispose();
      detailed?.dispose();
      detailed=undefined;
    },
    dispose() { distant.dispose(); },
  };
}
