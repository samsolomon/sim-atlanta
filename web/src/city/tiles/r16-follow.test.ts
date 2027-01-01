import { BoxGeometry, BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { sceneToLonLat } from '../../core/places';
import { FollowHold } from '../follow-hold';
import { StripOpening } from './opening';
import type { RoutesFile, TrainState } from '../../model/types';
import type { TransportRun } from '../../terrain/transport-data';
import { Line, type P2 } from '../../vignette/geom';
import axes from '../fixtures/north-axes-study.json';
import rows from '../fixtures/midtown-rail.json';
import { createNorthLine, northLineTracks } from '../midtown-marta-rail';
import { VehicleFollow, leadFirst } from '../vehicle-follow';

const origin = { lon:-84.3916, lat:33.7539 };
const station = northLineTracks(rows['brookwood-station'] as TransportRun[], -5700);
const west = northLineTracks(axes.map(a => ({ name:a.name, pts:a.pts as P2[] })), -6500);

it.each([0, 1])('clips the consist at Brookwood and waits for track independently of visible car count on side %i', side => {
  const pts = [...station[side].pts, ...west[side].pts.slice(1)];
  const line = new Line(side ? pts : pts.reverse());
  const routeId = 'marta:route:GOLD';
  const path = { id:'test', coords:line.pts.flatMap(p => sceneToLonLat(origin, ...p)), cum:[...line.cum], routeId };
  const rf = { paths:[path], routes:[{ id:routeId, color:'#c6a243' }] } as unknown as RoutesFile;
  const north = createNorthLine({ group:new Group(), groundAt:() => -8.13 }, rf, origin, new Group())!;
  const rails = new BoxGeometry();
  rails.setAttribute('color', new BufferAttribute(new Float32Array(rails.getAttribute('position').count * 3), 3));
  const mesh = new Mesh(rails, new MeshBasicMaterial());
  const gate = new StripOpening({ ready:false, mask:[-1000,-11300,3500,-6500],
    prepare:() => new Promise<void>(()=>{}) }, ()=>{}, ()=>{});
  const hold = new FollowHold(), follow = new VehicleFollow();
  const bounds = { minX:-1000, maxX:1800, minZ:-6500, maxZ:-5700 };
  const awaiting = { active:true, ready:false, unavailable:false, bounds };
  const train = { kind:'train', id:'train', pathId:path.id, tier:'scheduled' } as const;
  follow.start(train);
  const sample = (offset:number) => {
    const value = side ? station[side].length + offset : west[side].length - offset;
    const {x,z} = line.at(value);
    const [lon,lat] = sceneToLonLat(origin,x,z);
    const t: TrainState = {
      id:train.id, pathId:path.id, routeId, lon, lat, heading:side ? 0 : 180,
      vehicleType:'cq400', headsign:'Test',
      s:{ value, tier:'scheduled', source:'marta-gtfs', asOf:'2026-12-29' },
      lengthM:{ value:138, tier:'inferred', source:'fixture', asOf:'2026-12-29' },
    };
    north([t], 0);
    const cars = leadFirst(north.cars());
    return { ...train, routeId, x, z, cars, aim:cars, hidden:null, cabBeyondStation:north.cabBeyondStation!(t) };
  };
  try {
    const camera = { x:880, z:-5695 };
    const counts = new Set<number>();
    for (let offset=-140; offset<=140; offset+=2) {
      const fix = sample(offset);
      counts.add(fix.cars.length);
      expect(north.bounds!.minZ).toBe(-5700);
      for (const car of fix.cars) if (car.z < -5700) expect(car.shown).toBeLessThan(1);
      // Front centre is 59.5 m ahead, before, during and after clipping.
      const wait = gate.holdTrain(fix, camera, awaiting, hold, 1000, 1000);
      expect(wait).toBe(side ? offset > -59.5 : offset > 59.5);
    }
    expect([...counts].sort()).toEqual([0,1,2,3,4,5,6]);
    const delayed = sample(150);
    expect(delayed.cars).toHaveLength(0);
    expect(gate.holdTrain(delayed, camera, awaiting, hold, 2000, 2000)).toBe(true);
    north.extend(mesh);
    const mounted = sample(150);
    expect(mounted.cars).toHaveLength(6);
    expect(mounted.cabBeyondStation).toBe(false);
    expect(gate.holdTrain(mounted, camera, {...awaiting,ready:true}, hold, 2100, 2100)).toBe(false);
    const next = hold.frame(camera,mounted.cars[0],2100,2100,false,false,follow)!;
    expect(Math.hypot(next.x-camera.x,next.z-camera.z)).toBeCloseTo(.0456,4);
    expect(north.canUnmountR16(false)).toBe(false);
    // A painted tile alone cannot carry MARTA without the shared through line.
    expect(north.canUnmountR16(true)).toBe(false);
    north.retract();
    expect(sample(150).cars).toHaveLength(0);
  } finally {
    gate.dispose();
    north.dispose();
    rails.dispose();
    mesh.material.dispose();
  }
});
