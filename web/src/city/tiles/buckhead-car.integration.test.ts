import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Frustum, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import type { RoutesFile, TrainState } from '../../model/types';
import { Schedule } from '../../sched/engine';
import { railInputs } from '../../testing/rail-inputs';
import { CAR_LENGTH } from '../../vignette/cq400';
import { createNorthLine } from '../midtown-marta-rail';
import { pickVehicle } from '../pick';
import { drawnCar, inNorthBore, keptCar, leadFirst, VehicleFollow } from '../vehicle-follow';
import { branchVisibility } from './buckhead-car';
import { frames, sites } from './buckhead-stations';
import { railSection } from './buckhead-track';
import { northWay } from './north-way';

vi.hoisted(() => { (globalThis as {location?:unknown}).location ??= {search:''}; });
const data = resolve(__dirname, '../../../public/data');
const staged = railInputs(data, ['ga/routes.json', 'ga/timetable.json', 'ga/vehicle-types.json']);
const origin = { lon: -84.3916, lat: 33.7539 };

it.skipIf(!staged).each(['RED','GOLD'] as const)('runs %s through both hood cuts to its last visible end', route => {
  const read = (name: string) => JSON.parse(readFileSync(resolve(data, 'ga', name + '.json'), 'utf8'));
  const rf: RoutesFile = read('routes');
  const schedule = new Schedule(rf, read('timetable'), read('vehicle-types'));
  const way = northWay(undefined, 'low'), cars = new Group();
  const line = createNorthLine({group:new Group(),groundAt:()=>-67},rf,origin,cars)!;
  const site = route === 'RED' ? 'buckhead' : 'lenox';
  const camera = new PerspectiveCamera(45,1,1,300);
  camera.up.set(0,0,-1);
  const board = {minX:-2000,maxX:3500,minZ:-11300,maxZ:-6500};
  const directions = new Set<number>();
  const tap = (at: Vector3) => {
    camera.position.copy(at).y += 65;
    camera.lookAt(at);
    camera.updateMatrixWorld();
    return pickVehicle(250,250,500,500,camera,cars,[],[],[]);
  };
  try {
    line.connect(way, false, schedule.stopDistances.bind(schedule));
    for (const path of rf.paths.filter(p=>p.routeId==='marta:route:'+route)) {
      const dir = Math.sign(path.coords.at(-1)! - path.coords[1]);
      const stop = sites[site].stops.flatMap(s=>schedule.stopDistances(path.id,'marta:stop:'+s))[0];
      if (stop === undefined) continue;
      const id = 'sweep', tier = 'scheduled', pathId = path.id;
      const at = (s: number, source = 'scheduled') => {
        const train = {id, pathId, routeId:path.routeId, s:{value:s,tier:source}, lengthM:{value:137.4}} as TrainState;
        line([train],1);
        cars.updateMatrixWorld(true);
        return line.cars().sort((a,b)=>a.userData.consistIndex-b.userData.consistIndex);
      };
      const call = at(stop);
      expect(call).toHaveLength(6);
      for (const car of call) {
        expect(Math.abs(frames[site].local(car.position.x,car.position.z)[0])).toBeLessThan(sites[site].half - 11);
        expect(!!drawnCar(car)).toBe(route==='RED');
        expect(car.userData.lenox).toBe(route==='GOLD');
      }
      expect(tap(call[2].position)?.id).toBe(route==='RED' ? id : undefined);
      const scheduled = call[0].position.clone();
      expect(at(stop,'live')[0].position.distanceTo(scheduled)).toBeGreaterThan(10);
      expect(at(stop,'inferred')[0].position.distanceTo(scheduled)).toBeLessThan(.001);
      if (directions.has(dir)) continue;
      directions.add(dir);
      const side = dir > 0 ? 1 : 0;
      const follow = new VehicleFollow();
      follow.start({kind:'train',id,pathId,tier});
      const phases: string[] = [];
      let partial = false, seam = false, split = false;
      // Sweep outward on both mains, including the reverse of a returning trip.
      for (let d = -3400; d <= 1500; d += 4) {
        const set = at(stop + dir*d);
        if (set.length && set[0].position.z > -7400) continue;
        const drawn = leadFirst(set);
        const aim = set.flatMap(car => {
          const end = (sign:number) => new Vector3(0,0,sign*CAR_LENGTH/2).applyMatrix4(car.matrixWorld);
          const a = end(-1), b = end(1);
          const parts = branchVisibility(route, side, [a.x,a.z], [b.x,b.z]);
          const kept = keptCar(a,b,car.userData.northBoard,1,true);
          if (kept?.shown && car.position.z < -10000) partial = true;
          if (car.position.z < -8100 && car.position.z > -10300) {
            const p = railSection(route,car.position.z)[side ? 'right' : 'left'];
            expect(Math.abs(car.position.y - p.head)).toBeLessThan(.13);
          }
          if (parts.length === 2) {
            const solid = parts.find(p=>p.kind==='solid')!;
            expect(drawnCar(car)?.shown ?? 0).toBeCloseTo(solid.to-solid.from,1);
            if (!split) {
              camera.position.copy(car.position).y += 100;
              line.getBatches()!.finish(camera,new Frustum(),1000);
              const batches = way.mesh.children.filter(m=>m instanceof Mesh && m.visible && m.name.includes('/')) as Mesh[];
              expect(batches.some(m=>!Array.isArray(m.material) && m.material.clippingPlanes?.includes(car.userData.northHood))).toBe(true);
              split = true;
            }
          }
          return kept ?? [];
        });
        if (!seam && set.some(c=>Math.abs(c.position.z+9372)<2)) {
          expect(drawn).toHaveLength(6);
          expect(set.some(c=>c.userData.lenox)).toBe(false);
          for (const car of set) expect(Array.isArray(car.material) || car.material.visible).toBe(false);
          expect(tap(set[2].position)?.id).toBe(id);
          const before = set.map(c=>c.position.clone());
          line.extend(way.mesh);
          expect(at(stop + dir*d).map(c=>c.position)).toEqual(before);
          line.retract();
          seam = true;
        }
        const hidden = inNorthBore(set,id,way.clipZ) ? 'underground' : null;
        follow.frame({id,pathId,tier,x:3600,z:-11400,cars:drawn,aim,hidden},board,d,false);
        if (phases.at(-1)!==follow.phase) phases.push(follow.phase);
        if (!set.length) break;
      }
      expect(phases).toEqual(['drawn','underground','drawn',...(route==='GOLD'?['underground','drawn']:[]),'outside']);
      expect({partial,seam,split}).toEqual({partial:true,seam:true,split:true});
    }
    expect(directions.size).toBe(2);
  } finally { line.dispose(); way.dispose(); }
},30000);
