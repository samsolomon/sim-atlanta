import * as THREE from 'three';
import type { NorthLineProfile } from '../../src/city/midtown-marta-guideway';
import { colourDrop, orderForFar, registerFar } from '../../src/terrain/far-form';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import type { Median } from './median';

// Average the dark rail sides into the running strip at City distance.
const rail = '#675f57', cover = '#d8d2bf', steel = '#a69b8c', parapet = '#b3afa1';
// The ballast includes the mean colour of the one-metre sleeper pattern.
const ballast = '#786d5e', concrete = '#a7a49b', wall = '#9d998f';

/** Pair of parallel running tracks on the solved median. Follow the same
 * profile samples as the vehicle. Never simplify through a change in
 * grade, girder depth or bank, or cut a chord over 2 cm inside a bend. */
export function lowGuideway(input: Median, profile: NorthLineProfile) {
  const { centre, height, depth } = profile;
  const body = new Builder();
  const samples = centre.map((p, i) => ({ ...p, h: height[i], depth: depth[i] }));
  // northLineProfile samples on even metres. Retain the fractional end,
  // including on curves, so the next row can share the end section.
  const [a, b] = input.tracks;
  if (samples.at(-1)!.s < a.length) {
    const p = a.at(a.length), q = b.at(b.length);
    samples.push({ ...samples.at(-1)!, s: a.length, x: (p.x + q.x) / 2, z: (p.z + q.z) / 2,
      nx: -p.dz, nz: p.dx, half: Math.hypot(p.x - q.x, p.z - q.z) / 2 + 2.1 });
  }
  type Sample = typeof samples[number];
  function point(p: Sample, offset: number, rise = 0) {
    return [p.x + p.nx * offset, p.h + rise, p.z + p.nz * offset];
  }
  function edge(p: Sample, side: number) {
    const [x, , z] = point(p, side * p.half);
    return [x, Math.min(p.h, input.ground(x, z)) - 0.15, z];
  }
  const deck = (i: number) => samples[i].bridge || samples[i + 1].bridge;
  function straight(i: number, j: number) {
    const p = samples[i], q = samples[j];
    if (q.s - p.s > 8) return false;
    for (let k = i + 1; k < j; k++) {
      const r = samples[k], f = (r.s - p.s) / (q.s - p.s);
      const error = (a: number, b: number, v: number) => Math.abs(a + (b - a) * f - v);
      if (deck(k) !== deck(i) || error(p.h, q.h, r.h) > 1e-7 ||
          (deck(i) && error(p.depth, q.depth, r.depth) > 1e-7)) return false;
      for (const side of [-1, 1]) {
        const u = edge(p, side), v = edge(q, side), w = edge(r, side);
        if (Math.hypot(error(u[0], v[0], w[0]), error(u[2], v[2], w[2])) > 0.02 ||
            (!deck(i) && error(u[1], v[1], w[1]) > 0.05)) return false;
      }
    }
    return true;
  }
  for (let i = 0; i + 1 < samples.length;) {
    let j = i + 1;
    while (j + 1 < samples.length && straight(i, j + 1)) j++;
    const p = samples[i], q = samples[j], span = deck(i);
    const wp = p.half + (span ? 0.5 : 0), wq = q.half + (span ? 0.5 : 0);
    const atJoin = i === 0 || j === samples.length - 1;
    // One surface through both plinths, flush with the approach ballast.
    body.quad(point(p, -wp), point(p, wp), point(q, wq), point(q, -wq), span ? concrete : atJoin ? '#7e7363' : ballast);
    for (const side of [-1, 1]) {
      const left = point(p, side * wp), right = point(q, side * wq);
      if (span) {
        const lip = point(p, side * wp, -0.5), end = point(q, side * wq, -0.5);
        body.quad(left, right, end, lip, concrete);
        // Use the same chord and start at the flush Low tread. The High
        // parapet starts at the recessed slab and would overlap by 15 cm.
        body.quad(left, right, point(q, side * wq, 0.9), point(p, side * wp, 0.9), parapet);
        body.quad(lip, end, point(q, side * (wq - 2.4), -0.15 - q.depth),
          point(p, side * (wp - 2.4), -0.15 - p.depth), '#97948b');
      } else body.quad(left, right, edge(q, side), edge(p, side), wall);
      const strip = (offset: number, width: number, rise: number, colour: string) => {
        const u = side * (p.half - 2.1) + offset, v = side * (q.half - 2.1) + offset;
        body.quad(point(p, u - width, rise), point(p, u + width, rise),
          point(q, v + width, rise), point(q, v - width, rise), colour);
      };
      for (const offset of [-0.7175, 0.7175]) strip(offset, 0.04, 0.07, atJoin ? steel : rail);
      strip(side * 1.45, 0.16, 0.3, cover);
    }
    if (span) body.quad(point(p, 2.4 - wp, -0.15 - p.depth), point(q, 2.4 - wq, -0.15 - q.depth),
      point(q, wq - 2.4, -0.15 - q.depth), point(p, wp - 2.4, -0.15 - p.depth), '#7f7c75');
    if (span) {
      for (const r of [p, q]) {
        if (r.bridge) continue;
        const w = r.half + 0.5, bottom = -0.15 - r.depth;
        body.quad(point(r, -w), point(r, w), point(r, w, -0.5), point(r, -w, -0.5), concrete);
        body.quad(point(r, -w, -0.5), point(r, w, -0.5),
          point(r, w - 2.4, bottom), point(r, 2.4 - w, bottom), '#97948b');
      }
    }
    i = j;
  }
  const mesh = new THREE.Mesh(compactAttributes(body.geometry({ byteNormals: true })),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'Median guideway';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Register after any lab cropping. City can drive this prefix with its
 * normal 700 m Low hysteresis. The lab can also force either side. */
export function registerLowTrack(track: THREE.Mesh, lamp: THREE.Mesh, forceFar: boolean) {
  const { keep } = orderForFar(track.geometry, colourDrop(track.geometry, [rail, steel, cover, parapet]));
  registerFar(track, keep, { shadow: 'low' });
  registerFar(lamp, 0, { glowAtNight: true });
  if (forceFar) {
    track.geometry.setDrawRange(0, keep);
  }
}
