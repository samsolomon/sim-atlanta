import { BoxGeometry, BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { sceneToLonLat } from '../../core/places';
import { runSync } from '../../core/slice';
import type { RoutesFile, TrainState } from '../../model/types';
import type { TransportRun } from '../../terrain/transport-data';
import { Line, type P2 } from '../../vignette/geom';
import axes from '../fixtures/north-axes-study.json';
import rows from '../fixtures/midtown-rail.json';
import { createNorthLine, northLineTracks } from '../midtown-marta-rail';
import { drawnCar, leadFirst } from '../vehicle-follow';

const origin = { lon:-84.3916, lat:33.7539 };
const station = northLineTracks(rows['brookwood-station'] as TransportRun[], -5700);
const west = northLineTracks(axes.map(a => ({ name:a.name, pts:a.pts as P2[] })), -6500);

it.each([0, 1])('keeps six cars and the lead aim across far/detail swaps on side %i', side => {
  const pts = [...station[side].pts, ...west[side].pts.slice(1)];
  const line = new Line(side ? pts : pts.reverse());
  const routeId = 'marta:route:GOLD';
  const path = { id:'test', coords:line.pts.flatMap(p => sceneToLonLat(origin, ...p)), cum:[...line.cum], routeId };
  const rf = { paths:[path], routes:[{ id:routeId, color:'#c6a243' }] } as unknown as RoutesFile;
  const north = createNorthLine({ group:new Group(), groundAt:() => -8.13 }, rf, origin, new Group())!;
  const rails = new BoxGeometry();
  rails.setAttribute('color', new BufferAttribute(new Float32Array(rails.getAttribute('position').count * 3), 3));
  const mesh = new Mesh(rails, new MeshBasicMaterial());
  const positions = () => [0, 45, 150, 500].map(offset => {
    const value = side ? station[side].length + offset : west[side].length - offset;
    north([{ id:'train', pathId:path.id, routeId, s:{ value, tier:'scheduled' }, lengthM:{ value:138 } } as TrainState], 0);
    const cars = north.cars();
    expect(cars).toHaveLength(6);
    const lead = cars.find(c => c.userData.consistIndex === 0)!;
    const aimed = leadFirst(cars);
    expect(aimed[0]).toEqual(drawnCar(lead));
    return aimed;
  });
  try {
    runSync(north.prepareFar!());
    expect(north.bounds!.minZ).toBe(-5700);
    north.showFar!(true);
    const far = positions();
    north.extend(mesh);
    north.showFar!(false);
    expect(positions()).toEqual(far);
    north.retract();
    north.showFar!(true);
    expect(positions()).toEqual(far);
    north.showFar!(false);
    expect(north.bounds!.minZ).toBe(-5700);
  } finally {
    north.dispose();
    rails.dispose();
    mesh.material.dispose();
  }
});
