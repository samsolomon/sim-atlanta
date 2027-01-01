import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { sceneToLonLat } from '../core/places';
import { makeProjector } from '../core/scene-data';
import { clock } from '../core/clock';
import { TrainSource } from '../core/trains';
import type { LiveMarta } from '../live/marta';
import { cityFreightCard, trainCard } from '../map/card';
import type { BoardRect, BoardsFile, TimetableFile, LiveBus, RoutesFile, TrainState } from '../model/types';
import { atlanta, ordinaryDay } from '../testing/feed-days';
import { railInputs } from '../testing/rail-inputs';
import { Schedule, pointAt } from '../sched/engine';
import type { TransportRun } from '../terrain/transport-data';
import { GroundGrid } from '../terrain/grid';
import { createSurfaceTransport } from '../terrain/transport';
import { Line, type P2 } from '../vignette/geom';
import { createBrookwood, stationEnd, crescentPlacement } from './brookwood';
import { FREIGHT_SLOT_MS, norcrossPassage } from './brookwood-freight';
import { CityBuses, busRuns } from './buses';
import { prepareEastCut } from './east-cut';
import { CityFreight, DOWNTOWN_PROFILE, FREIGHT_ID, TERMINAL_SLOT_MS } from './freight';
import { maxTrainLength } from './freight-consist';
import { northFreightMain } from './norcross-north-study';
import { pickVehicle } from './pick';
import { withoutTram } from './streetcar';
import { createStreetcarCars } from './streetcar-cars';
import { TerminalRoute, eastMain, northMain } from './terminal-route';
import { drawnCar, inNorthBore, leadFirst } from './vehicle-follow';
import { eastPassengerTracks, eastCarClip } from './east-train-paths';
import { createNorthLine, northCar, northLinePaths, northLineTracks } from './midtown-marta-rail';
import { civicTrainEdge } from './civic-center';
import rows from './fixtures/midtown-rail.json';
import { northWay } from './tiles/north-way';
import { LINDBERGH } from '../sched/lindbergh-terminal';
import { mains, shortTurns } from './tiles/north-track';
import { CAR_GAP, CAR_LENGTH } from '../vignette/cq400';
import { branchLine, railSection } from './tiles/buckhead-track';
import axes from './fixtures/north-axes-study.json';
import fixes from './fixtures/bus-seams.json';

// TrainSource reads the page clock when it loads.
vi.hoisted(() => {
  (globalThis as { location?: unknown }).location ??= { search: '' };
});

const pin = Date.parse('2026-12-18T17:52:40.600Z');
const root = resolve(__dirname, '../../public/data');
const read = (name: string) => JSON.parse(readFileSync(resolve(root, name + '.json'), 'utf8'));
const origin = { lon: -84.3916, lat: 33.7539 },
  project = makeProjector(origin);
const staged = railInputs(root, [
  'ga/routes.json', 'ga/timetable.json', 'ga/vehicle-types.json', 'scene/boards.json',
  'scene/downtown/vignette.json', 'scene/downtown/scene.json', 'scene/downtown/ground.json',
  'scene/downtown/ground.i16', 'scene/square-board/brookwood-station/context.json',
  'scene/square-board/r16/context.json',
]);

it('allows an unstaged checkout locally but rejects missing and empty release inputs', () => {
  const dir = mkdtempSync(resolve(tmpdir(), 'rail-inputs-'));
  try {
    writeFileSync(resolve(dir, 'empty'), '');
    const files = ['missing', 'empty'];
    expect(railInputs(dir, files, false)).toBe(false);
    expect(() => railInputs(dir, files, true)).toThrow('Missing or empty rail inputs: missing, empty');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('keeps disconnected rows separate and never moves a train when a row mounts', () => {
  const white = new Set(['east-s10']);
  const route = new TerminalRoute(
    2634,
    (row) => !white.has(row),
    () => 0
  );
  const fleet = new CityFreight(
    [
      [
        { s: 0, position: new Vector3(1000, 0, 556) },
        { s: 2634, position: new Vector3(-605, 0, -1300) },
      ],
    ],
    [],
    true,
    () => route
  );
  const time = pin + ((-910 - fleet.at(pin).head) / 4.5) * 1000;
  const train = fleet.at(time);
  expect(route.intervals()).toHaveLength(2);
  fleet.update(time);
  expect(leadFirst(fleet.poses.children).length).toBeLessThan(train.units.length);
  expect(fleet.followCars(time).length).toBeLessThan(train.units.length);
  white.clear();
  fleet.update(time);
  expect(fleet.at(time)).toEqual(train);
  expect(leadFirst(fleet.poses.children)).toHaveLength(train.units.length);
  expect(fleet.followCars(time)).toHaveLength(train.units.length);
  expect((fleet.spanM + maxTrainLength(DOWNTOWN_PROFILE)) / 4.5).toBeLessThan(TERMINAL_SLOT_MS / 1000);
  fleet.dispose();
});

describe.skipIf(!staged)('City route sweep with staged board and feed', () => {
  const rf: RoutesFile = staged ? read('ga/routes') : ({ paths: [] } as unknown as RoutesFile);
  const boxes: BoardRect[] = staged ? read('scene/boards').boards.map((b: { bounds: BoardRect }) => b.bounds) : [];

  const brookwood = northLineTracks(rows['brookwood-station'] as TransportRun[], -5700);
  const r16 = northLineTracks(axes.map(a => ({ name: a.name, pts: a.pts as P2[] })), -6500);
  const drawnNorthPaths = () => northLinePaths(rf, origin,
    brookwood.map((line, i) => new Line([...line.pts, ...r16[i].pts.slice(1)])));

  it.each(['RED','GOLD'] as const)('projects every published %s pattern through Canterbury to its own edge', route=>{
    const lines=brookwood.map((line,i)=>branchLine(new Line([...line.pts,...r16[i].pts.slice(1),
      ...mains[i].pts.slice(1)]),route,i));
    const paths=rf.paths.filter(p=>p.routeId==='marta:route:'+route);
    const runs=northLinePaths({paths},origin,lines);
    for (const [id,run] of shortTurns({paths},origin,lines)) runs.set(id,run);
    expect([...new Set([...runs.values()].map(r=>r.dir))].sort()).toEqual([-1,1]);
    for (const path of paths) {
      const run=runs.get(path.id)!;
      expect(run,path.id).toBeDefined();
      const end=run.dir>0?run.points.at(-1)!:run.points[0];
      const edge=northCar(run,end.s)!;
      expect(route==='RED'?edge.z:edge.x).toBeCloseTo(route==='RED'?-11300:3500,3);
      expect(northCar(run,end.s+run.dir*10)).not.toBeNull();
      expect(northCar(run,end.s+run.dir*12)).toBeNull();
    }
  });

  it('takes every car of a six-car Gold train across Canterbury in both directions', () => {
    const lines = brookwood.map((line, i) => branchLine(new Line([...line.pts,
      ...r16[i].pts.slice(1), ...mains[i].pts.slice(1)]), 'GOLD', i));
    const paths = rf.paths.filter(p => p.routeId === 'marta:route:GOLD');
    const runs = northLinePaths({ paths }, origin, lines);
    expect(new Set([...runs.values()].map(run => run.dir))).toEqual(new Set([-1, 1]));
    for (const run of runs.values()) {
      let lo = run.points[0].s, hi = run.points.at(-1)!.s;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if ((northCar(run, mid)!.z + 9372) * run.dir > 0) lo = mid;
        else hi = mid;
      }
      const crossed = new Set<number>();
      let error = 0;
      for (let step = -80; step <= 80; step++) {
        for (let car = 0; car < 6; car++) {
          const pose = northCar(run, lo + step + (2.5 - car) * (CAR_LENGTH + CAR_GAP))!;
          const track = railSection('GOLD', pose.z)[run.dir > 0 ? 'right' : 'left'];
          error = Math.max(error, Math.abs(pose.x - track.x));
          if ((pose.z + 9372) * run.dir < 0) crossed.add(car);
        }
        if (step === -80) expect(crossed.size).toBe(0);
      }
      expect([...crossed]).toEqual([0, 1, 2, 3, 4, 5]);
      expect(error).toBeLessThan(.001);
    }
  });

  it('reaches the actual tunnel north of Lindbergh on both through tracks',()=>{
    const routes=northLinePaths(rf, origin,brookwood.map((line,i)=>
      new Line([...line.pts,...r16[i].pts.slice(1),...mains[i].pts.slice(1)])));

    for(const route of ['marta:route:RED','marta:route:GOLD']) {
      for (const dir of [-1,1]) expect([...routes.values()].some(r=>r.route===route&&r.dir===dir)).toBe(true);
    }
  });
  it('retains the Lindbergh shuttles and a southern short turn on their own side of the stop',()=>{
    const joined=brookwood.map((line,i)=>new Line([...line.pts,...r16[i].pts.slice(1),...mains[i].pts.slice(1)]));
    const tf: TimetableFile=read('ga/timetable');
    const feed=tf.timetables.find(t=>t.feed==='marta')!;
    const routes=shortTurns(rf,origin,joined);
    const shuttleDirections=new Set<number>();
    const line=createNorthLine({group:new Group(),groundAt:()=>-67},rf,origin,new Group())!;
    const way=northWay();
    line.connect(way,true);
    for (const pat of feed.patterns.filter(p=>p.routeId==='marta:route:RED')) {
      const path=rf.paths.find(p=>p.id===pat.pathId)!;
      const dir=Math.sign(path.coords.at(-1)!-path.coords[1]);
      const terminal=dir>0?pat.dist[0]:pat.dist.at(-1)!;
      const p=pointAt({coords:Float64Array.from(path.coords),cum:Float64Array.from(path.cum)},terminal);
      const [,z]=project(p.lon,p.lat);
      if(Math.abs(z+7615)>180) continue;
      const run=routes.get(path.id)!;
      expect(run,path.id).toBeDefined();
      expect(run.dir).toBe(dir);
      for(let car=0;car<6;car++){
        const at=northCar(run,terminal+(car-2.5)*23.8)!;
        expect(Math.abs(at.z-z)).toBeLessThan(90);
      }
      expect(northCar(run,terminal+dir*145)!.z).toBeLessThan(z-100);
      // Southbound shape continues past the published stop by 180 m.
      const shapeEnd=dir>0?0:path.cum.at(-1)!;
      expect(northCar(run,shapeEnd-dir*100)).toBeNull();
      const train={id:'shuttle',routeId:pat.routeId,pathId:pat.pathId,
        s:{value:terminal},lengthM:{value:137.4}} as TrainState;
      line([train],0);
      expect(line.cars()).toHaveLength(6);
      line.retract();
      line([train],0);
      expect(line.cars()).toHaveLength(6);
      line.extend(way.mesh);
      shuttleDirections.add(dir);
    }
    line.dispose(); way.dispose();
    expect(shuttleDirections.size).toBe(2);
    const full=rf.paths.find(p=>p.routeId==='marta:route:RED'&&p.coords[1]<33.7)!;
    const n=full.cum.findIndex((_,i)=>project(full.coords[2*i],full.coords[2*i+1])[1]<-7600);
    const short={...full,coords:full.coords.slice(0,2*n+2),cum:full.cum.slice(0,n+1)};
    const run=shortTurns({paths:[short]},origin,joined).get(short.id)!;
    expect(run).toBeDefined();
    expect(northCar(run,short.cum.at(-1)!-200)!.z).toBeLessThan(-7000);
    expect(northCar(run,short.cum.at(-1)!+60)).not.toBeNull();
    expect(northCar(run,short.cum.at(-1)!+240)).toBeNull();
  });
  it('keeps each scheduled car on its own track across R16 retirement',()=>{
    const tf: TimetableFile=read('ga/timetable');
    const schedule=new Schedule(rf,tf,read('ga/vehicle-types'));
    const day=ordinaryDay(tf.timetables.find(t=>t.feed==='marta')!.services);
    const line=createNorthLine({group:new Group(),groundAt:()=>-67},rf,origin,new Group())!;
    const way=northWay();
    const beforeMount = { ...line.bounds };
    const setR16 = vi.spyOn(way, 'setR16');
    const build = line.prepareConnection!(way);
    let projections = 0;
    let step = build.next();
    while (!step.done) {
      if (step.value === 'north line paths') projections++;
      step = build.next();
    }
    expect(projections).toBeGreaterThan(1);
    expect(line.bounds).toEqual(beforeMount);
    expect(line.getBatches()).toBeUndefined();
    expect(setR16).not.toHaveBeenCalled();
    const attach = step.value!;
    attach(true);
    expect(setR16).toHaveBeenCalledWith(true);
    expect(line.getBatches()).toBeDefined();
    expect(line.bounds!.minZ).toBeLessThan(-6500);
    attach(false);
    expect(setR16).toHaveBeenCalledTimes(1);
    setR16.mockRestore();
    const observed=new Set<number>();
    for (const clock of ['14:00','21:00']) {
      const seen=new Set<number>();
      const start=atlanta(day,clock).getTime();
      for(let i=0;i<1800 && seen.size<2;i+=1) {
        const now=new Date(start+i*1000);
        const states=schedule.trainsAt(now);
        const through=states.filter(t=>t.routeId==='marta:route:RED'||t.routeId==='marta:route:GOLD');
        for (const t of through) {
          const path=schedule.path(t.pathId)!;
          const point=pointAt(path,t.s.value);
          const [x,z]=project(point.lon,point.lat);
          if(Math.abs(z+6500)>15 || Math.abs(x-1427)>60) continue;
          const dir=Math.sign(path.coords[1]-path.coords.at(-1)!);
          if (seen.has(dir)) continue;
          seen.add(dir);
          observed.add(dir);
          const sample=()=>{
            line([t],0);
            return line.cars().map(car=>[car.userData.trainId,car.userData.consistIndex,...car.position.toArray()]);
          };
          const before=sample();
          console.log(clock,now.toISOString(),t.id,t.pathId,t.lengthM.value,before.length,before[0],before.at(-1));
          expect(before).toHaveLength(6);
          expect(Math.min(...before.map(p=>p[4]))).toBeLessThan(-6500);
          expect(Math.max(...before.map(p=>p[4]))).toBeGreaterThan(-6500);
          expect(line.canUnmountR16(false)).toBe(false);
          expect(line.canUnmountR16(true)).toBe(true);
          line.retract();
          expect(sample()).toEqual(before);
          line.extend(way.mesh);
          expect(sample()).toEqual(before);
        }
      }
    }
    expect(observed.size).toBe(2);
    way.dispose();
    line.dispose();
  },60000);
  it('berths each scheduled Lindbergh pattern on its own main without moving a live fix',()=>{
    const tf: TimetableFile=read('ga/timetable');
    const schedule=new Schedule(rf,tf,read('ga/vehicle-types'));
    const way=northWay();
    const line=createNorthLine({group:new Group(),groundAt:()=>-67},rf,origin,new Group())!;
    line.connect(way,true,schedule.stopDistances.bind(schedule));
    const cases=new Set<string>();
    for(const pat of tf.timetables.find(t=>t.feed==='marta')!.patterns) {
      const j=pat.stops.findIndex(stop=>/^marta:stop:(907775|907823|908055|908054)$/.test(stop));
      if(j<0) continue;
      const s=pat.dist[j], dir=['907775','908055'].includes(pat.stops[j].split(':')[2])?1:-1;
      const train={id:'berth',routeId:pat.routeId,pathId:pat.pathId,
        s:{value:s,tier:'scheduled'},lengthM:{value:137.4}} as TrainState;
      const at=(value:number)=>{
        line([{...train,s:{...train.s,value}}],0);
        return line.cars().sort((a,b)=>a.userData.consistIndex-b.userData.consistIndex);
      };
      const call=at(s);
      expect(call,pat.pathId).toHaveLength(6);
      for(const c of call) expect(Math.abs(c.position.z+7615)).toBeLessThan(78);
      const first=call[0].position.clone();
      line.retract();
      expect(at(s)[0].position.distanceTo(first)).toBeLessThan(.001);
      line.extend(way.mesh);
      line([{...train,s:{...train.s,value:s,tier:'live'}}],0);
      expect(line.cars()[0].position.z).toBeLessThan(first.z-90);
      let previous=Infinity;
      // Beyond 230 m the lead car may already be past the modelled
      // line at -8040, deep inside the bore.
      for(let d=j===0?0:-230;d<=(j===pat.stops.length-1?0:230);d+=5) {
        const cars=at(s+d);
        expect(cars,JSON.stringify([pat.pathId,j,d,cars.map(c=>c.position.z)])).toHaveLength(6);
        const z=cars[0].position.z*dir;
        expect(z).toBeLessThan(previous);
        previous=z;
        if(!leadFirst(cars).length) expect(inNorthBore(cars,train.id,way.clipZ)).toBe(true);
      }
      cases.add(pat.routeId+'/'+dir+'/'+(j===0||j===pat.stops.length-1?'turn':'through'));
    }
    expect(cases.size).toBe(6);
    line.dispose(); way.dispose();
  });
  it('keeps the previous service day and clears the shuttle only after its published arrival',()=>{
    const tf: TimetableFile=read('ga/timetable');
    const feed=tf.timetables.find(t=>t.feed==='marta')!;
    const schedule=new Schedule(rf,tf,read('ga/vehicle-types'));
    const day=ordinaryDay(feed.services);
    const way=northWay(), line=createNorthLine({group:new Group(),groundAt:()=>-67},rf,origin,new Group())!;
    line.connect(way,true,schedule.stopDistances.bind(schedule));
    const midnight=atlanta(day,'00:00').getTime();
    let checked=0;
    for(const [pi,,start] of feed.trips) {
      const p=feed.patterns[pi], end=start+p.arr.at(-1)!;
      if(p.stops.at(-1)!=='marta:stop:907823' || end<86400) continue;
      const id='marta:trip:'+pi+'-'+start+'-'+day;
      const at=(ms:number)=>schedule.trainsAt(new Date(midnight+end*1000+ms)).filter(t=>t.id===id);
      const arrival=at(0);
      if(!arrival.length) continue;
      expect(arrival).toHaveLength(1);
      expect(arrival[0].scheduledStop).toBe('marta:stop:907823');
      line(arrival,1);
      expect(line.cars()).toHaveLength(6);
      for(const car of line.cars()) expect(Math.abs(car.position.z+7615)).toBeLessThan(78);
      line(at(1),1);
      expect(line.cars()).toHaveLength(0);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
    line.dispose(); way.dispose();
  });
  it('replays a complete terminal turn, then draws an unmatched arrival into the bore', () => {
    const tf: TimetableFile = read('ga/timetable');
    const schedule = new Schedule(rf, tf, read('ga/vehicle-types'));
    const day = ordinaryDay(tf.timetables.find(t => t.feed === 'marta')!.services);
    const midnight = +atlanta(day, '00:00');
    const turnbacks = schedule.turnbacks(LINDBERGH);
    const date = (secs: number) => new Date(midnight + secs * 1000);
    const { turns } = turnbacks(date(12 * 3600))[0];
    const turn = turns.find(t => t.departure && t.arrival.time > 86400)!;
    const exit = turns.find(t => !t.departure)!;
    expect(turn, 'the staged Red shuttle has an overnight pair').toBeDefined();
    expect(exit, 'the staged Red shuttle has an unmatched arrival').toBeDefined();
    expect(turn.departure!.time - turn.arrival.time).toBe(540);
    const way = northWay();
    const line = createNorthLine({ group: new Group(), groundAt: () => -67 }, rf, origin, new Group())!;
    line.connect(way, true, schedule.stopDistances.bind(schedule));
    const liveFix = { ...schedule.trainsAt(date(turn.arrival.time)).find(t => t.id === turn.arrival.id)!,
      id: 'marta:train:live', s: { value: 15800, tier: 'live' as const, source: 'live', asOf: '' } };
    const live = { available: false, trains: () => [liveFix] };
    const source = new TrainSource(schedule, live as unknown as LiveMarta);
    const supplement = (at: Date) => line.turnbacks(turnbacks(at));
    const render = (seconds: number, id: string) => {
      const states = source.update(date(seconds), supplement);
      line(states, 1);
      const state = source.find(id)!;
      const cars = line.cars().filter(c => c.userData.trainId === state.id)
        .sort((a, b) => a.userData.consistIndex - b.userData.consistIndex);
      expect(cars).toHaveLength(6);
      return { state, cars, positions: cars.map(c => c.position.clone()) };
    };
    try {
      const a = turn.arrival.visibleAt, d = turn.departure!.visibleAt;
      const arrival = render(a, turn.arrival.id);
      const movement = render(a + 0.01, turn.arrival.id);
      expect(movement.state.id).toBe(turn.id);
      expect(movement.state.s.tier).toBe('inferred');
      expect(movement.state.scheduledStop).toBeUndefined();
      expect(movement.state.nextStop).toBeUndefined();
      const card = trainCard(movement.state, schedule.routes.get(movement.state.routeId), undefined, undefined, true);
      expect(card).toContain('<h2>Turning back at Lindbergh Center</h2>');
      expect(card).toContain('Estimated movement between timetable trips <span class="chip inferred">Inferred</span>');
      for (const [i, p] of arrival.positions.entries()) expect(p.distanceTo(movement.positions[i]), 'arrival splice').toBeLessThan(.01);
      const middle = (a + d) / 2;
      const before = render(middle - 0.01, turn.id);
      const after = render(middle, turn.id);
      for (const [i, p] of before.positions.entries()) {
        expect(p.distanceTo(after.positions[5 - i]), 'cab reversal').toBeLessThan(.01);
        expect(p.z).toBeGreaterThan(-7415);
        expect(p.z).toBeLessThan(-7151);
      }
      const returning = render(d - 0.01, turn.id);
      const departure = render(d, turn.id);
      expect(departure.state.id).toBe(turn.departure!.id);
      expect(departure.state.s.tier).toBe('scheduled');
      for (const [i, p] of returning.positions.entries()) expect(p.distanceTo(departure.positions[i]), 'departure splice').toBeLessThan(.01);

      const exitAt = exit.arrival.visibleAt;
      const lastCall = render(exitAt, exit.arrival.id);
      const reversed = render(exitAt + 0.01, exit.arrival.id);
      for (const [i, p] of lastCall.positions.entries()) {
        expect(p.distanceTo(reversed.positions[5 - i]), 'unmatched cab reversal').toBeLessThan(.01);
      }
      const leaving = render(exitAt + 25, exit.arrival.id);
      expect(leaving.state.turnback).toBe('exit');
      expect(leadFirst(leaving.cars)).not.toHaveLength(0);
      const hidden = render(exitAt + 57.99, exit.arrival.id);
      expect(leadFirst(hidden.cars)).toHaveLength(0);
      expect(inNorthBore(hidden.cars, exit.id, way.clipZ)).toBe(true);
      source.update(date(exitAt + 58), supplement);
      expect(source.find(exit.arrival.id)).toBeUndefined();

      const real = vi.spyOn(clock, 'isRealTime').mockReturnValue(true);
      try {
        live.available = true;
        const neverCalled = vi.fn(supplement);
        const states = source.update(date(middle), neverCalled);
        expect(states).toContain(liveFix);
        expect(neverCalled).not.toHaveBeenCalled();
        expect(source.find(turn.id)).toBeUndefined();
      } finally {
        real.mockRestore();
      }
    } finally {
      line.dispose();
      way.dispose();
    }
  });
  it('picks exposed cars in both directions but never through a hood or past its clip',()=>{
    const tf: TimetableFile=read('ga/timetable');
    const schedule=new Schedule(rf,tf,read('ga/vehicle-types'));
    const day=ordinaryDay(tf.timetables.find(t=>t.feed==='marta')!.services);
    const cars=new Group(), way=northWay();
    const line=createNorthLine({group:new Group(),groundAt:()=>-67},rf,origin,cars)!;
    line.connect(way,true,schedule.stopDistances.bind(schedule));
    const pools:number[]=[];
    line.lights={active:true,inRange:()=>true,add:(_x,_y,z,_u,_v,w)=>{pools.push(z,w);return true;}};
    const camera=new PerspectiveCamera(45,1,1,300);
    camera.up.set(0,0,-1);
    function tap(p:Vector3) {
      camera.position.copy(p).y+=70;
      camera.lookAt(p);
      camera.updateMatrixWorld();
      return pickVehicle(250,250,500,500,camera,cars,[],[],[way.mesh]);
    }
    const seen=new Set<number>(), start=atlanta(day,'14:00').getTime();
    for(let i=0;i<1800 && seen.size<2;i+=.5) {
      for(const t of schedule.trainsAt(new Date(start+i*1000))) {
        if(t.routeId!=='marta:route:RED' && t.routeId!=='marta:route:GOLD') continue;
        const path=schedule.path(t.pathId)!;
        const point=pointAt(path,t.s.value);
        const [,z]=project(point.lon,point.lat);
        if(Math.abs(z+7740)>220) continue;
        line([t],1);
        const set=line.cars();
        if(set.length!==6) continue;
        // Between the staggered hoods and the north edge of the new deck.
        const visible=set.find(c=>c.position.z>-7718 && c.position.z<-7711);
        const hall=set.find(c=>c.position.z>-7695 && c.position.z<-7600);
        if(hall) expect(tap(hall.position)).toBeNull();
        const hidden=set.find(c=>c.position.z<-7778);
        if(!visible || !hidden) continue;
        const dir=Math.sign(path.coords[1]-path.coords.at(-1)!);
        cars.updateMatrixWorld(true);
        expect(tap(visible.position)).toEqual({kind:'train',id:t.id});
        expect(tap(hidden.position)).toBeNull();
        expect(set.map(c=>c.userData.consistIndex).sort()).toEqual([0,1,2,3,4,5]);
        line([],1);
        expect(tap(visible.position)).toBeNull();
        seen.add(dir);
      }
    }
    expect(seen.size).toBe(2);
    expect(pools.length).toBeGreaterThan(0);
    expect(Math.min(...pools)).toBeGreaterThanOrEqual(way.clipZ);
    line.dispose();
    way.dispose();
  },60000);
  // Independent of the emitted board list. The two northern cells have
  // timetable evidence only until the candidate track packet is placed.
  // Five Points local metres, +z south. Hash only the ordered North Line
  // source IDs and centre lines, never adjacent buildings or freight.
  const coverage = [
    { owner: 'brookwood-station', north: -5700, south: -4900, x: [-1000, 1800], source: 'rail',
      digest: '8613e974749239cd5e3f3420e620063c7d6fb4ed6bc4c4bfedca57cfb7a8daf5' },
    { owner: 'r16', north: -6500, south: -5700, x: [-1000, 1800], source: 'rail',
      digest: '10fc15e0f6592f7f6f7a5dbee24f913b4d8223740fa3232bf98ebbc3db58d1b0' },
    { owner: '0/40/31', north: -7300, south: -6500, x: [1400, 2200], source: 'path' },
    { owner: '0/40/30', north: -8100, south: -7300, x: [1400, 2200], source: 'path' },
  ] as const;

  it('requires both North Line mains and their shared ports in every staged rail row', () => {
    const { boards }: BoardsFile = read('scene/boards');
    expect(coverage.map(r => r.owner)).toEqual(['brookwood-station', 'r16', '0/40/31', '0/40/30']);
    expect(coverage.filter(r => r.source === 'rail').map(r => r.owner)).toEqual(['brookwood-station', 'r16']);
    for (const [i, row] of coverage.entries()) {
      expect(row.north, row.owner).toBeLessThan(row.south);
      if (i) expect(row.south, row.owner).toBe(coverage[i - 1].north);
    }
    let previous: { id: string; ports: P2[] } | undefined;
    for (const cell of coverage) {
      const { owner, north, south, x } = cell;
      if (cell.source !== 'rail') continue;
      const matches = boards.filter(b => b.id === owner);
      expect(matches, owner).toHaveLength(1);
      const [row] = matches;
      expect(row.section).toBe(owner);
      expect(row.bounds, owner).toEqual({ minX: x[0], maxX: x[1], minZ: north, maxZ: south });
      expect(row.files.context).toBe('scene/square-board/' + owner + '/context.json');
      const context = read('scene/square-board/' + owner + '/context');
      expect(context.bounds).toEqual(row.bounds);
      expect(context.source.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(context.terrainTransport.version).toBe(1);
      const rail: (TransportRun & { id: string })[] = context.terrainTransport.rail;
      const mains = rail.filter(r => r.name === 'MARTA North Line');
      const lines = northLineTracks(mains, north);
      expect(lines, owner).toHaveLength(2);
      expect(lines.map(l => l.pts[0][1]), owner).toEqual([south, south]);
      expect(lines[0].pts[0], owner).not.toEqual(lines[1].pts[0]);
      const ports = lines.map(l => l.pts.at(-1)!);
      expect(ports.map(p => p[1]), owner).toEqual([north, north]);
      expect(ports[0], owner).not.toEqual(ports[1]);
      if (previous) {
        expect(row.neighbors).toContain(previous.id);
        expect(lines.map(l => l.pts[0]), owner + ' at z=' + south).toEqual(previous.ports);
      }
      // The checked-in art axes stop at the Brookwood portal in the south.
      // Their north ports round independently from the staged context to cm.
      const art = owner === 'r16' ? r16 : brookwood;
      expect(art, owner).toHaveLength(2);
      if (previous) {
        for (const [i, [x, z]] of previous.ports.entries()) {
          const [ax, az] = art[i].pts[0];
          expect(Math.hypot(ax - x, az - z), owner + ' south main ' + i).toBeLessThan(0.02);
        }
      }
      for (const [i, port] of ports.entries()) {
        const [ax, az] = art[i].pts.at(-1)!;
        expect(Math.hypot(ax - port[0], az - port[1]), owner + ' main ' + i).toBeLessThan(0.02);
      }
      const bytes = JSON.stringify(mains.map(({ id, pts }) => [id, pts]));
      expect(createHash('sha256').update(bytes).digest('hex'), owner).toBe(cell.digest);
      previous = { id: owner, ports };
    }
  });

  it('requires scheduled Red and Gold paths through every row to Lindbergh in both directions', () => {
    const tf: TimetableFile = read('ga/timetable');
    const schedule = new Schedule(rf, tf, read('ga/vehicle-types'));
    const service = tf.timetables.find(t => t.feed === 'marta')!;
    const day = ordinaryDay(service.services);
    // The timetable encodes the pattern index in the trip id (Schedule.stopsAhead).
    const patternOf = (t: TrainState) => service.patterns[Number(/^marta:trip:(\d+)-/.exec(t.id)?.[1])];
    const drawn = drawnNorthPaths();
    const trains = schedule.trainsAt(atlanta(day, '14:00'));
    const quiet = schedule.trainsAt(atlanta(day, '03:30'));
    const stops = new Set(rf.stops.filter(s => {
      const [x, z] = project(s.lon, s.lat);
      return s.name === 'LINDBERGH CENTER STATION' && Math.hypot(x - 2030, z + 7615) < 175;
    }).map(s => s.id));
    expect(stops.size).toBeGreaterThan(0);
    for (const route of ['marta:route:RED', 'marta:route:GOLD']) {
      expect(quiet.filter(t => t.routeId === route), route + ' at 03:30').toHaveLength(0);
      const active = trains.filter(t => t.routeId === route);
      expect(new Set(active.map(t => t.id)).size).toBe(active.length);
      for (const dir of [-1, 1]) {
        const label = route + (dir === -1 ? ' north' : ' south') + ' on ' + day;
        // A Red short turn starting or ending at Lindbergh is not a through trip.
        const trips = active.filter(t => {
          const pattern = patternOf(t);
          expect(pattern, t.id).toMatchObject({ routeId: route, pathId: t.pathId });
          if (stops.has(pattern.stops[0]) || stops.has(pattern.stops.at(-1)!)) return false;
          const path = schedule.path(t.pathId)!;
          return Math.sign(path.coords[1] - path.coords.at(-1)!) === dir;
        });
        expect(trips.length, label).toBeGreaterThan(0);
        for (const t of trips) {
          expect(drawn.get(t.pathId), t.id).toMatchObject({ route, dir: -dir });
          expect(t.s.tier, t.id).toBe('scheduled');
          const path = schedule.path(t.pathId)!;
          expect(patternOf(t).stops.slice(1, -1).some(s => stops.has(s)), t.id).toBe(true);
          const pts = Array.from(path.cum, (_, i) => project(path.coords[2 * i], path.coords[2 * i + 1]));
          // Check entry, interior and exit, including the buffer beyond the stop.
          for (const row of coverage) for (const z of [row.south, (row.north + row.south) / 2, row.north]) {
            const xs = pts.slice(1).flatMap(([x1, z1], i) => {
              const [x0, z0] = pts[i];
              if (dir * (z - z0) < 0 || dir * (z1 - z) <= 0) return [];
              return [x0 + (x1 - x0) * (z - z0) / (z1 - z0)];
            });
            const where = label + ' ' + t.id + ' ' + row.owner + ' z=' + z;
            expect(xs, where).toHaveLength(1);
            expect(xs[0], where).toBeGreaterThanOrEqual(row.x[0]);
            expect(xs[0], where).toBeLessThan(row.x[1]);
          }
        }
      }
    }
  });
  // Half-open shared edges avoid counting a vertex twice. Ignore the outside rim.
  const seams: [number, number, number, number][] = [];
  for (const a of boxes)
    for (const b of boxes) {
      if (a.maxX === b.minX) seams.push([0, a.maxX, Math.max(a.minZ, b.minZ), Math.min(a.maxZ, b.maxZ)]);
      if (a.maxZ === b.minZ) seams.push([1, a.maxZ, Math.max(a.minX, b.minX), Math.min(a.maxX, b.maxX)]);
    }
  function* crossings(pts: P2[], cum: number[]) {
    for (let j = 1; j < pts.length; j++) {
      const a = pts[j - 1],
        b = pts[j],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz);
      for (const [i, v, l, h] of seams) {
        if (v < Math.min(a[i], b[i]) || v >= Math.max(a[i], b[i])) continue;
        const f = (v - a[i]) / (b[i] - a[i]),
          x = a[0] + f * dx,
          z = a[1] + f * dz;
        if ((i ? x : z) < l || (i ? x : z) >= h) continue;
        yield {
          x,
          z,
          dx: dx / len,
          dz: dz / len,
          s: cum[j - 1] + f * (cum[j] - cum[j - 1]),
          edge: (i ? 'z' : 'x') + '=' + v,
        };
      }
    }
  }

  it('carries every CSX car across all five joins in both directions, including pick and follow', () => {
    const city = read('scene/downtown/vignette'),
      spec = read('scene/downtown/scene');
    const grid = new GroundGrid(
      read('scene/downtown/ground'),
      Uint8Array.from(readFileSync(resolve(root, 'scene/downtown/ground.i16'))).buffer
    );
    const transport = createSurfaceTransport(
      withoutTram(city),
      grid,
      (x, z) => grid.sample(x, z),
      prepareEastCut(rf, spec, grid, city.terrainTransport.rail)
    );
    const fleet = new CityFreight(
      transport.freightTreads,
      [],
      true,
      (end) =>
        new TerminalRoute(
          end,
          () => true,
          () => 0
        )
    );
    const joins = [0, fleet.spanM - eastMain.length - northMain.length];
    for (const axis of [eastMain, northMain])
      for (const c of crossings(axis.pts, axis.cum)) {
        if (c.s > 1) joins.push(axis === eastMain ? -c.s : joins[1] + c.s);
      }
    expect(joins).toHaveLength(5);
    for (const clock of [pin, pin + TERMINAL_SLOT_MS]) {
      const train = fleet.at(clock);
      for (const seam of joins)
        for (const [index, unit] of train.units.entries())
          for (const step of [-1, 0, 1]) {
            const time = clock + ((seam + step * unit.length - unit.center) * train.dir * 1000) / 4.5;
            fleet.update(time);
            const car = fleet.poses.children.find((c) => c.visible && Math.round(c.userData.consistIndex) === index);
            const where = 'CSX s=' + seam + ' car ' + (index + 1) + ' step ' + step;
            expect(car, where).toBeDefined();
            expect(drawnCar(car!)?.shown ?? (drawnCar(car!) ? 1 : 0), where).toBe(1);
            expect(
              fleet.followCars(time).some((c) => Math.hypot(c.x - car!.position.x, c.z - car!.position.z) < 3),
              where
            ).toBe(true);
          }
    }
    fleet.update(pin);
    const cars = leadFirst(fleet.poses.children);
    expect(cars).toHaveLength(16);
    expect(cars[0].z).toBeLessThan(-1450);
    const camera = new PerspectiveCamera(45, 1, 1, 500);
    camera.position.set(cars[0].x, 70, cars[0].z + 20);
    camera.lookAt(cars[0].x, 0, cars[0].z);
    camera.updateMatrixWorld();
    const hit = pickVehicle(250, 250, 500, 500, camera, new Group(), [], [], [], fleet.poses);
    expect(hit?.id).toBe(FREIGHT_ID);
    expect(cityFreightCard(fleet.describe(pin)!).match(/class="chip illustrative"/g)).toHaveLength(3);
    fleet.dispose();
    transport.dispose();
  });

  it('steps every Crescent and Main 2 unit through Brookwood South and R16', () => {
    const canvas = new Proxy({}, { get: () => () => {} });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => canvas }) });
    const station = createBrookwood(300, true, northFreightMain);
    vi.unstubAllGlobals();
    station.setNorthEdge(-5700);
    station.mountNorthRail(
      () => 1,
      () => 3
    );
    let visits = 0;
    for (const path of rf.paths.filter((p) => p.routeId === 'amtrak:route:Crescent')) {
      const pts = path.coords.flatMap((x, i) => (i % 2 ? [] : [project(x, path.coords[i + 1])]));
      for (const c of crossings(pts, path.cum)) {
        const seen = new Set<number>();
        const geom = { coords: Float64Array.from(path.coords), cum: Float64Array.from(path.cum) };
        for (let d = -350; d <= 350; d += 3) {
          const { lon, lat, heading } = pointAt(geom, c.s + d);
          const state = {
            id: 'probe',
            routeId: path.routeId,
            pathId: path.id,
            lon,
            lat,
            heading,
            s: { tier: 'scheduled', value: c.s + d },
          } as TrainState;
          station.update([state], 0);
          for (const car of station.cars.children)
            if (car.visible && Math.abs(car.position.z - c.z) < 3) {
              expect(drawnCar(car), path.id + ' ' + c.edge + ' car ' + car.userData.consistIndex).toBeTruthy();
              expect(drawnCar(car)?.shown).toBeUndefined();
              seen.add(car.userData.consistIndex);
            }
          if (c.edge === 'z=-5700' && Math.abs((crescentPlacement(state)?.center ?? 0) - stationEnd) < 2) {
            expect(leadFirst(station.cars.children)).toHaveLength(9);
            station.unmountNorthRail();
            station.update([state], 0);
            expect(leadFirst(station.cars.children).length).toBeLessThan(9);
            station.mountNorthRail(
              () => 1,
              () => 3
            );
          }
        }
        expect(seen.size, path.id + ' ' + c.edge).toBe(9);
        visits++;
      }
    }
    expect(visits).toBeGreaterThan(1);
    station.update([], 0);
    const slot = Math.floor(pin / FREIGHT_SLOT_MS);
    for (const z of [-4900, -5700]) {
      const seen = new Set<number>();
      for (let ms = 0; ms < FREIGHT_SLOT_MS; ms += 500) {
        station.updateFreight(slot * FREIGHT_SLOT_MS + ms);
        for (const car of station.freightPoses.children)
          if (car.visible && Math.abs(car.position.z - z) < 3 && drawnCar(car)) seen.add(car.userData.consistIndex);
      }
      expect(seen.size, 'NS z=' + z).toBe(norcrossPassage(slot).units.length);
    }
    station.dispose();
  });

  it('reports KNOWN #1152 bus fixes at the downtown inset', () => {
    // Bus shapes are absent from routes.json. Replay the crossing tangents
    // from the Dec 12 MARTA feed (81 routes, 196 route/shape pairs).
    const city = read('scene/downtown/vignette');
    const buses = new CityBuses({
      runs: busRuns(city, true),
      groundAt: () => 0,
      deckAt: () => 0,
      origin,
      bounds: city.bounds,
    });
    const known = new Set<string>();
    for (const [route, shape, x, z, dx, dz] of fixes as [string, string, number, number, number, number][]) {
      const snaps = (d: number) => {
        const [lon, lat] = sceneToLonLat(origin, x + dx * d, z + dz * d);
        return buses.snap({
          position: { value: { lon, lat } },
          bearing: { value: (Math.atan2(dx, -dz) * 180) / Math.PI },
        } as LiveBus);
      };
      let approach = false;
      for (let i = -40; i <= 40; i++) if (snaps(i)) approach = true;
      if (approach && !snaps(0)) known.add(route + '/' + shape + '@' + x + ',' + z);
    }
    console.info('KNOWN #1152', [...known].join(' '));
    expect(fixes.length).toBe(143);
    buses.dispose();
  });

  it('walks MARTA and streetcar shapes, listing KNOWN #1153 South Band', () => {
    const east = eastPassengerTracks(
      () => 0,
      300,
      () => 0,
      (offset) => [{ x: 1580, y: 13, z: 400 + offset }]
    );
    const north = drawnNorthPaths();
    const canvas = new Proxy({}, { get: () => () => {} });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => canvas }) });
    const street = createStreetcarCars(rf, origin, () => 0, []);
    vi.unstubAllGlobals();
    const known: string[] = [];
    for (const path of rf.paths.filter((p) => p.routeId.startsWith('marta:'))) {
      const pts = path.coords.flatMap((x, i) => (i % 2 ? [] : [project(x, path.coords[i + 1])]));
      for (const c of crossings(pts, path.cum)) {
        const label = path.id + ' ' + c.edge;
        if (path.routeId.endsWith('STREETCAR')) {
          for (let d = -20; d <= 20; d++) {
            street.update([{ id: 'probe', routeId: path.routeId, pathId: path.id, s: { value: c.s + d } } as TrainState], 0);
            expect(street.cars().length, label).toBe(3);
          }
        } else if (c.edge === 'z=700') known.push(path.routeId + '/' + path.id + '@' + Math.round(c.x) + ',700');
        else if (c.edge === 'z=-5700') {
          const run = north.get(path.id)!;
          expect(run, label).toBeDefined();
          for (let d = -85; d <= 85; d += 3)
            for (let i = 0; i < 6; i++) expect(northCar(run, c.s + d + (2.5 - i) * 23.8), label).toBeTruthy();
        } else if (c.edge === 'x=1800' || c.edge === 'z=280') {
          for (let d = -70; d <= 70; d += 3) {
            const track = east(c.x + c.dx * d, c.z + c.dz * d, c.dx > 0 ? 90 : 270)!;
            expect(track, label).toBeDefined();
            for (let i = 0; i < 6; i++) {
              const p = track.al.line.at(track.s + (2.5 - i) * 23.8);
              expect(eastCarClip(true, true, p.x, p.z), label).toBeUndefined();
            }
          }
        } else if (c.edge === 'z=-1300') {
          const plane = { constant: 1300 };
          civicTrainEdge({ minZ: -1300 }, plane, -1300, -1700);
          expect(plane.constant + c.z, label).toBeGreaterThan(72);
        }
        // The other north crossings are tunnel. South of 700 there is
        // no passenger guideway. King entry is covered by east-cut-attached.
      }
    }
    street.dispose();
    console.info('KNOWN #1153', known.join(' '));
  });
});
