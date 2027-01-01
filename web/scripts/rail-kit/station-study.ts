import * as THREE from 'three';
import { drawPlatform, drawStation, frames, mouthDark, sites, type SiteId } from '../../src/city/tiles/buckhead-stations';
import { rails } from '../../src/city/tiles/station-rails.fixture';
import { batchNormals, collect, datum, kit, railLocator } from '../../src/city/tiles/station-kit';
import { drawLindbergh, type Face } from '../../src/city/tiles/lindbergh';
import { writeRailLamp } from '../../src/city/tiles/station-mount';
import { bed, cross, mains, stationZ } from '../../src/city/tiles/north-track';
import { cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import type { Fixture } from './preview';

// The Lab draws City's own station builder, so the two cannot disagree.
// Local frame: rail level at y 0, up the platform toward -z. &form=far
// shows the distant masses, &section opens Lenox, &before hides the station.
export const stationStudy = (id: SiteId, reference = false): Fixture => (params, low, night) => {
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
    // The batch's own rule, so a face City would shade wrongly shows here.
    g.setAttribute('normal', new THREE.BufferAttribute(batchNormals(pos), 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    m.userData.triangles = triangles;
    function setNight(on: boolean) {
      const a = g.attributes.color as THREE.BufferAttribute;
      for (const { first, gain } of lamps) for (let k = 0; k < 4; k++) {
        const light = typeof gain === 'number' ? gain : gain[k], i = 3 * (first + k);
        writeRailLamp(a, first + k, day[i], day[i + 1], day[i + 2], light, Number(on));
      }
      a.needsUpdate = true;
    }
    return { m, setNight };
  }
  const form = params.get('form');
  if (reference) {
    const { m, setNight } = mesh('Lindbergh', drawLindbergh);
    setNight(!!night.value);
    return { title: 'Lindbergh in City', meshes: [m], setNight };
  }
  const station = mesh(sites[id].name, face => {
    drawStation(face, id, rail, form === 'far' ? 'far' : 'near', !low);
    // City outlines the Lenox platform through its cover.
    if (id === 'lenox' && params.has('section')) drawPlatform(face, id, rail, !low);
  });
  station.m.visible = !params.has('before');
  // Stand-in ground at lidar levels, and simple rails. City has its own.
  const context = mesh('Stand-in ground', face => {
    const k = kit(face, frame), y = (n: number) => n - datum;
    const [u0, u1] = id === 'buckhead' ? [-200, 178] : sites.lenox.portals;
    // The Lenox bore stays closed, so its rails show only in the section.
    // Shut, they run from each portal to its dark face.
    const spans: [number, number][] = [], inset = sites.lenox.mouth;
    if (id === 'buckhead' || params.has('section')) for (let u = u0; u < u1; u += 21) spans.push([u, Math.min(u1, u + 21)]);
    else spans.push([u0, u0 + inset], [u1 - inset, u1]);
    for (const [u, e] of spans) {
      const p = locate(u), q = locate(e);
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
      // Open approaches outside both portals. The southwest one curves too
      // far off the axis for station sections, so follow each track by z.
      for (const portal of sites.lenox.portals) for (const [i, start] of locate(portal).entries()) {
        const step = -6 * Math.sign(portal);
        const point = (z: number) => {
          const p = rail('GOLD', z)[i ? 'right' : 'left'], [u, v] = frame.local(p.x, p.z), [e, w] = frame.local(p.x + p.dx, p.z + p.dz);
          return { u, v, nu: v - w, nv: e - u, head: p.head };
        };
        // Start on the bore's own section, so both sides share their corners.
        for (let z = start.z, p = { ...point(z), u: portal as number, v: start.v, nu: 0, nv: 1 }, q = point(z + step); Math.abs(q.u) < 320; z += step, p = q, q = point(z + step)) {
          const w = (a: number, b: number, rise: number, tint: string) => k.prism(
            [[p.u + a * p.nu, p.v + a * p.nv], [q.u + a * q.nu, q.v + a * q.nv], [q.u + b * q.nu, q.v + b * q.nv], [p.u + b * p.nu, p.v + b * p.nv]],
            -100, at => (Math.abs(at - p.u) < Math.abs(at - q.u) ? p : q).head + rise, tint, { sides: [] });
          w(-1.6, 1.6, -.07, '#6f675d');
          for (const s of [-.7175, .7175]) w(s - .05, s + .05, 0, '#c0b7a9');
        }
      }
    }
    if (id === 'lenox' && !params.has('section')) {
      const [sw, ne] = sites.lenox.portals;
      // The ground starts a metre behind each dark face.
      const cut = sites.lenox.mouth + 1;
      k.box(sw + cut, ne - cut, -27, 40, y(272), y(282.75), '#a09a8c');
      k.box(sw, ne, 40, 90, y(272), y(282.75), '#8a9a72', { top: '#a09a8c' });
      k.box(-320, sw, 45, 90, y(272), y(282.75), '#8a9a72', { top: '#a09a8c' });
      k.box(ne, 320, 11, 90, y(272), y(282.75), '#8a9a72', { top: '#a09a8c' });
      k.sheet(-320, sw + cut, -24, 45, y(276.9), '#8d8576');
      k.sheet(ne - cut, 320, -14, 11, y(276.9), '#8d8576');
      // The near station brings its own dark faces. Without it, stand them here.
      if (form === 'far' || params.has('before')) for (const u of [sw + cut - 1, ne - cut + 1]) {
        const [a, b] = locate(u);
        k.panel([u, a.v - 3.6], [u, b.v + 3.6], a.head - .9, a.head + 5.8, mouthDark);
      }
      k.box(-320, 40, -60, -24, y(272), y(289.3), '#9b968a', { top: '#77777a' });
      k.box(40, 320, -60, -14, y(272), y(285.6), '#9b968a', { top: '#77777a' });
      k.box(-96, -73, -60, 60, y(287.6), y(288.9), '#77777a', { top: '#77777a', under: true });
    }
  });
  const colour = LINE_COLORS.blue;
  const car = new THREE.Mesh(cq400Geometry({ cab: true, u0: 0, u1: .25 }, colour), cq400Material(colour, { value: 1 }, night));
  car.name = 'Scale CQ400';
  const p = locate(-20)[1];
  car.position.set(...local(p.x, p.head, p.z));
  car.castShadow = true;
  // Lenox's platform is underground, so its train shows only in the section.
  car.visible = id === 'buckhead' || params.has('section');
  const setNight = (on: boolean) => { station.setNight(on); context.setNight(on); };
  setNight(!!night.value);
  // Resizing frames the first mesh, so the station leads.
  return { title: sites[id].name, meshes: [station.m, context.m, car], setNight };
};
