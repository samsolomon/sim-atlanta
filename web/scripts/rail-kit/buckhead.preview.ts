import * as THREE from 'three';
import { cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import type { Fixture } from './preview';
import { medianStation, tracks, type MedianSite } from './station-forms';

export const study: MedianSite = {
  baseY: 0, deck: 6.1,
  west: { edge: 12, roadY: -.16, landing: 36, landingY: 6.1 },
  east: { edge: 12, roadY: -.16, landing: 36, landingY: 6.1 },
};

const preview: Fixture = (params, low, night) => {
  const { station, context, lights } = medianStation(study, low, params.has('access'));
  const colour = LINE_COLORS.blue;
  const car = new THREE.Mesh(cq400Geometry({ cab: true, u0: 0, u1: .25 }, colour),
    cq400Material(colour, { value: 1 }, night));
  car.name = 'Scale CQ400';
  car.position.set(tracks[0], study.baseY, params.has('section') ? -59 : 58);
  car.castShadow = true;
  const after = !params.has('before');
  station.visible = after;
  lights.visible = after && !!night.value;
  return { title: 'Buckhead', meshes: [context, station, lights, car],
    setNight(on) { lights.visible = after && on; } };
};
export default preview;
