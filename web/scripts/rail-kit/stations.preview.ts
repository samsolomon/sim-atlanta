import * as THREE from 'three';
import { drawFar, drawPlatform, frames, sites } from '../../src/city/tiles/buckhead-stations';
import { rails } from '../../src/city/tiles/station-rails.fixture';
import { collect, datum, kit, railLocator } from '../../src/city/tiles/station-kit';
import { drawLindbergh, type Face } from '../../src/city/tiles/lindbergh';
import { bed, cross, mains, stationZ } from '../../src/city/tiles/north-track';
import { cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import buckhead from './buckhead.preview';
import lenox from './lenox.preview';
import { proposeBuckhead, proposeLenox } from './station-proposal';
import type { Fixture } from './preview';

// Compare the approved model (&before) with the surveyed layout in one
// local frame: rail level at y 0, north toward -z. &form=city shows the
// agreed near parts and &form=far the distant masses.
const preview: Fixture = (params, low, night) => {
  const reference = params.get('site') === 'lindbergh';
  const id = params.get('site') === 'lenox' ? 'lenox' : 'buckhead';
  if (params.has('before')) return { buckhead, lenox }[id](new URLSearchParams(params.has('section') ? 'section' : ''), low, night);
  const rail = rails(), frame = frames[id], locate = railLocator(sites[id].route, rail, frame), zero = locate(0)[0].head;
  function local(x: number, h: number, z: number): [number, number, number] {
    if (reference) {
      // City's own Lindbergh platform. Its first open mast sits where
      // Buckhead's does, 40 m north of the origin.
      const x0 = mains.reduce((s, m) => s + cross(m.pts, stationZ) / 2, 0), dx = x - x0, dz = z - stationZ;
      return [.976 * dx + .218 * dz, h - bed(stationZ + 64) - .07, .976 * dz - .218 * dx - 89];
    }
    const [u, v] = frame.local(x, z);
    return id === 'buckhead' ? [-v, h - zero, u] : [v, h - zero, -u];
  }
  function mesh(name: string, draw: (face: Face) => void) {
    const { position, colour, index, lamps, triangles } = collect(draw), day = new Float32Array(position.length), c = new THREE.Color();
    const pos = new Float32Array(position.length);
    for (let i = 0; i < colour.length; i++) {
      pos.set(local(position[3 * i], position[3 * i + 1], position[3 * i + 2]), 3 * i);
      c.set(colour[i]).toArray(day, 3 * i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(day.slice(), 3));
    g.setIndex(index);
    // Flat normals on four private corners, as in the North Line batch.
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    m.userData.triangles = triangles;
    function setNight(on: boolean) {
      const a = g.attributes.color as THREE.BufferAttribute;
      for (const { first, gain } of lamps) for (let k = 0; k < 4; k++) {
        const light = on ? typeof gain === 'number' ? gain : gain[k] : 0, i = 3 * (first + k);
        a.setXYZ(first + k, day[i] * (1 + 2.3 * light), day[i + 1] * (1 + 1.55 * light), day[i + 2] * (1 + .72 * light));
      }
      a.needsUpdate = true;
    }
    return { m, setNight };
  }
  const form = params.get('form');
  if (reference) {
    const { m, setNight } = mesh('Lindbergh survey', drawLindbergh);
    setNight(!!night.value);
    return { title: 'Lindbergh in City', meshes: [m], setNight };
  }
  const station = mesh(id === 'buckhead' ? 'Buckhead survey' : 'Lenox survey', face => {
    if (form === 'city') drawPlatform(face, id, rail, !low);
    else if (form === 'far') drawFar(face, id, rail);
    else (id === 'buckhead' ? proposeBuckhead : proposeLenox)(face, rail, !low);
  });
  // Stand-in ground at lidar levels, and simple rails. Not deliverables.
  const context = mesh('Stand-in ground', face => {
    const k = kit(face, frame), y = (n: number) => n - datum;
    const [u0, u1] = id === 'buckhead' ? [-200, 178] : [-273, 280];
    for (let u = u0; u < u1; u += 21) {
      const e = Math.min(u1, u + 21), p = locate(u), q = locate(e);
      if (id === 'lenox' && !params.has('section') && u > -273 && u < 243) continue;
      for (const i of [0, 1]) {
        const w = (a: number, b: number, rise: number, tint: string) => k.prism(
          [[u, p[i].v + a], [e, q[i].v + a], [e, q[i].v + b], [u, p[i].v + b]], -100, at => (at === u ? p : q)[i].head + rise, tint, { sides: [] });
        w(-1.6, 1.6, -.07, '#6f675d');
        for (const s of [-.7175, .7175]) w(s - .05, s + .05, 0, '#c0b7a9');
      }
    }
    if (id === 'buckhead') {
      const road = (u: number) => y(u < -110 ? 289.6 : 289.6 + Math.min(1, (u + 110) / 200) * 3.3);
      for (let u = -200; u < 178; u += 21) {
        const e = Math.min(178, u + 21);
        k.sheet(u, e, -9.7, 9.7, at => (locate(at)[0].bed) - .2, '#8d8576');
        for (const s of [-1, 1]) {
          k.sheet(u, e, s * 9.7, s * 36, road, '#77777a');
          k.sheet(u, e, s * 36, s * 90, at => road(at) + .8, '#8a9a72');
          for (const v of [17, 21, 25]) k.sheet(u, u + 8, s * v, s * (v + .15), at => road(at) + .04, '#dedbd0');
        }
      }
      k.box(178, 206, -90, 90, y(301.4), y(302.5), '#77777a', { top: '#77777a', under: true });
    } else {
      k.box(-320, 320, 11, 90, y(272), y(282.75), '#8a9a72', { top: '#a09a8c' });
      k.box(-320, 320, -27, 11, y(281), y(282.75), '#a09a8c');
      k.box(-320, 40, -60, -24, y(279), y(289.3), '#9b968a', { top: '#77777a' });
      k.box(40, 320, -60, -14, y(279), y(285.6), '#9b968a', { top: '#77777a' });
      k.box(-96, -73, -60, 60, y(287.6), y(288.9), '#77777a', { top: '#77777a', under: true });
    }
  });
  const colour = LINE_COLORS.blue;
  const car = new THREE.Mesh(cq400Geometry({ cab: true, u0: 0, u1: .25 }, colour), cq400Material(colour, { value: 1 }, night));
  car.name = 'Scale CQ400';
  const p = locate(-20)[1];
  car.position.set(...local(p.x, p.head, p.z));
  car.castShadow = true;
  car.visible = id === 'buckhead';
  const setNight = (on: boolean) => { station.setNight(on); context.setNight(on); };
  setNight(!!night.value);
  // Resizing frames the first mesh, so the station leads.
  return { title: id === 'buckhead' ? 'Buckhead · survey layout' : 'Lenox · survey layout', meshes: [station.m, context.m, car], setNight };
};
export default preview;
