import { runSync } from '../../core/slice';
import { drawFanSteps } from './armour-fan';
import { Matrix4, Mesh, type BufferGeometry } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from '../../vignette/geom';
import { buildArmourShopShell } from '../../models/landmarks/armour-shop';
import { drawArmourBuffer, silhouette } from '../../models/landmarks/armour-yard';
import { armourLayout, armourRailhead, armourWorld, drawArmourTrack } from './armour-track';
import { armourPair, armourParked, armourShuntAt, armourShuntId, indexedArmourCar } from './armour-stock';
import { landOriginY } from './upload';

export type ArmourOptions = { tier: 'low' | 'high'; pilot?: boolean };

export function armourCost({tier,pilot}: ArmourOptions) {
  if (pilot) return tier==='high' ? {bytes:256*1024,triangles:2250} : {bytes:128*1024,triangles:800};
  return tier==='high' ? {bytes:1572864,triangles:27000} : {bytes:704000,triangles:8100};
}

export function armourGeometry(...args: Parameters<typeof armourGeometrySteps>) {
  return runSync(armourGeometrySteps(...args));
}

export function* armourGeometrySteps(options: ArmourOptions) {
  const {berths,pilotLine,rimMetres,shuntLine}=armourLayout();
  const distant=indexedArmourCar(false);
  const high=options.tier==='high';
  // One flat stripe per car. Mirror blue, gold and orange around the
  // coupled middle. All three shells are released after the static copy.
  const shells=options.pilot || high ? [] : ['#2f6fc0','#efbd2f','#ec8a2b'].map(stripe=>{
    const cars=new Builder();
    silhouette(cars,new Matrix4(),stripe);
    const raw=cars.geometry();
    const shell=mergeVertices(raw);
    raw.dispose();
    return shell;
  });
  const parked=options.pilot ? [] : armourParked();
  const moving={id:armourShuntId,matrices:armourPair(options.pilot ? pilotLine : shuntLine,
    options.pilot ? rimMetres : armourShuntAt(0).metres),geometry:distant};
  const structure:{geometry: BufferGeometry; matrix:Matrix4; light:boolean}[]=[];
  let complete = false;
  try {
    if (!options.pilot) {
      yield 'Armour cars';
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
      yield 'Armour shop';
      const stops=new Builder();
      for(const line of [...berths,shuntLine]) {
        const at=line.length-.48;
        drawArmourBuffer(stops,line,at,false,armourRailhead(line,at),false);
      }
      yield 'Armour buffers';
      drawArmourTrack(stops,high,false);
      yield 'Armour track';
      yield* drawFanSteps(stops,high);
      yield 'Armour fan';
      const geometry=stops.geometry();
      structure.push({geometry:mergeVertices(geometry),matrix:new Matrix4(),light:false});
      geometry.dispose();
    }
    complete = true;
  } finally {
    if (!complete) {
      for (const part of structure) part.geometry.dispose();
      for (const shell of shells) shell.dispose();
      distant.dispose();
    }
  }
  // High parks in the distant batch. Keep the same pick and Follow matrices.
  const sets=[{...moving,cars:moving.matrices.map(()=>distant)},...parked.map(set=>({
    ...set,cars:shells.length ? set.matrices.map((_,i)=>shells[Math.min(i,5-i)]) : [],
  }))];
  const components=[...sets.flatMap(set=>set.cars),...structure.map(part=>part.geometry)];
  return {
    sets,moving,structure,
    vertices:components.reduce((n,g)=>n+g.attributes.position.count,0),
    indices:components.reduce((n,g)=>n+g.index!.count,0),
    releaseStatic() {
      for(const part of structure) part.geometry.dispose();
      structure.length=0;
      sets.length=0;
      for(const shell of shells)shell.dispose();
    },
    dispose() { distant.dispose(); },
  };
}
