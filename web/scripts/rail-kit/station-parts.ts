import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { floor, rail, sections, type StationPanel } from './station-panel';
import { gauge } from './turnout';

// All sections share their actual end rings, including on a bend or
// grade. v increases rightward and h is measured above the bed.
export function stationParts(panel: StationPanel, low: boolean, tracksOnly = false) {
  const slabs = sections(panel);
  const { track, cover, cutDepth, soffit, halfWidth: half } = panel;
  const b = new Builder();
  const costs: Record<string, number> = {};
  function part(name: string, draw: () => void) {
    const n = b.pos.length;
    draw();
    costs[name] = (b.pos.length - n) / 9;
  }
  const point = (s: number, v: number, h: number) => {
    const p = track.point(s);
    return [p.x - p.dz * v, p.bedY + h, p.z + p.dx * v];
  };
  function strip(a: number, z: number, l: number, r: number, top: number, colour: string,
    bottom?: number, ceiling = false) {
    const p = (s: number, v: number) => point(s, v, top);
    const q = (s: number, v: number) => point(s, v, bottom!);
    const n = Math.ceil((z - a) / (low ? 15 : 6));
    for (let i = 0; i < n; i++) {
      const s = a + (z - a) * i / n, t = a + (z - a) * (i + 1) / n;
      b.quad(p(s, l), p(s, r), p(t, r), p(t, l), colour);
      if (bottom === undefined) continue;
      b.quad(q(s, l), p(s, l), p(t, l), q(t, l), colour);
      b.quad(q(t, r), p(t, r), p(s, r), q(s, r), colour);
      if (ceiling) b.quad(q(t, l), q(t, r), q(s, r), q(s, l), '#c4bcae');
    }
    if (bottom === undefined) return;
    b.quad(q(a, l), q(a, r), p(a, r), p(a, l), colour);
    b.quad(q(z, r), q(z, l), p(z, l), p(z, r), colour);
  }

  part('track', () => {
    for (const v of Object.values(panel.offsets)) {
      strip(0, track.length, v - 1.6, v + 1.6, 0, low ? '#786d5e' : '#898375');
      for (const side of [-1, 1]) {
        const x = v + side * gauge / 2;
        strip(0, track.length, x - .045, x + .045, rail, '#c0b7a9');
      }
      if (!low) for (let s = .4; s + .22 < track.length; s++)
        strip(s, s + .22, v - 1.28, v + 1.28, .04, '#65594f');
    }
  });
  if (!tracksOnly) {
    part('platforms', () => {
      for (const { start, end, min, max, lips } of slabs) {
        strip(start, end, min, max, floor, '#b59c85', -.04);
        for (const { v, inward } of lips)
          strip(start, end, v + Math.min(0, inward * .38), v + Math.max(0, inward * .38),
            floor + .01, '#f2cf75');
      }
    });
    part('walls', () => {
      if (!cutDepth) return;
      for (const side of [-1, 1]) {
        const x = side * (half + .25);
        strip(0, track.length, x - .25, x + .25, cutDepth, '#938e84', -.1);
      }
    });
    const landing = slabs.find(s => s.id === panel.accessPlatform);
    const access = landing ? (landing.min + landing.max) / 2 : 0;
    const centre = cover ? (cover[0] + cover[1]) / 2 : 0;
    part('deck', () => {
      if (!cover) return;
      // A real opening to the platform. Keep the entrance in the
      // platform interior, leaving both edge strips clear.
      for (const [a, z, l, r] of [
        [cover[0], centre - 4, -half, half], [centre + 4, cover[1], -half, half],
        [centre - 4, centre + 4, -half, access - 1.1],
        [centre - 4, centre + 4, access + 1.1, half],
      ]) strip(a, z, l, r, cutDepth, '#b8b5a7', soffit, true);
    });
    part('pavilion', () => {
      if (!cover) return;
      for (const side of [-1, 1]) {
        const x = access + side * 1.55;
        strip(centre - 5, centre + 5, x - .08, x + .08, cutDepth + 3, '#48636b', cutDepth);
        for (const delta of [-4.8, 0, 4.8]) {
          const s = centre + delta, col = x + side * .16;
          strip(s - .09, s + .09, col - .09, col + .09, cutDepth + 3, '#c3bcae', cutDepth);
        }
      }
      strip(centre - 5.8, centre + 5.8, access - 2, access + 2, cutDepth + 3.35, '#4b5057', cutDepth + 3, true);
      const steps = Math.ceil((cutDepth - floor) / .18);
      for (let i = 0; i < steps; i++) {
        const s = centre - 4 + i * 8 / steps;
        const h = (cutDepth - floor) / steps;
        strip(s, centre - 4 + (i + 1) * 8 / steps, access - 1.1, access + 1.1,
          floor + (i + 1) * h, '#989188', floor + i * h, true);
      }
    });
    part('portals', () => {
      if (!cover) return;
      for (const end of cover) {
        const d = end === cover[0] ? 1 : -1;
        const a = Math.min(end, end + d * .7), z = a + .7;
        for (const side of [-1, 1]) {
          const x = side * (half - .28);
          strip(a, z, x - .28, x + .28, soffit, '#76766d', -.05);
        }
        strip(a, z, -half + .56, half - .56, soffit, '#76766d', soffit - .35, true);
      }
    });
    part('canopies', () => {
      if (!panel.canopy) return;
      const { underside, bay } = panel.canopy;
      for (const slab of slabs) {
        const mid = (slab.min + slab.max) / 2;
        const a = slab.start + 6, z = Math.min(slab.end - 6, (cover?.[0] ?? slab.end) - 2);
        if (z - a < 10) continue;
        strip(a, z, slab.min, slab.max, underside + .25, '#b2bbb9', underside, true);
        const bays = Math.ceil((z - a) / bay);
        for (let i = 0; i < bays; i++) {
          const s = a + (i + .5) * (z - a) / bays;
          strip(s - .18, s + .18, mid - .18, mid + .18, underside, '#536166', floor);
        }
      }
    });
  }
  const mesh = new THREE.Mesh(compactAttributes(b.geometry({ byteNormals: true })),
    new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'Station parts';
  mesh.userData.parts = costs;
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}
