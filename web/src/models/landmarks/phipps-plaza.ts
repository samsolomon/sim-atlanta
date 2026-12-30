import { Group, Mesh, MeshLambertMaterial } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { surfaces } from '../../materials';
import { Builder, compactAttributes, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';
import { phippsRoofPools, phippsStreet } from './phipps-street';
import { boxInstances, deck, groundFrom, labStage, lowestGround, massing, rect, type Ground, type Placed } from './mall-kit';

/**
 * Phipps Plaza with One Phipps Plaza, the Nobu Hotel and the fitness block between them. Local +u
 * runs east-southeast, +v south-southwest along the mall's walls. Heights are metres above
 * `datumNavd88`. See docs/handoffs/sonnet-malls-phipps.md for sources and for what is estimated.
 */
export const PHIPPS_FRAME = { lat: 33.853, lon: -84.3625, axis: [.8241, .5664] as P2, datumNavd88: 294 };

// Bare-earth 3DEP ground (2018, before the new towers) above the datum: u = -210.. and v = -150.., 60 m apart.
export const phippsGround = groundFrom([
  [-1, -2.9, 1.9, 5.3, 1.6, 6.6, 11.6], [-3.2, -4.1, -3.8, -2.9, -1.7, 3.8, 9.4], [-2.9, -3.9, -3.3, -3.2, -2.4, 7.3, 7.3],
  [-1.6, -3.2, -3.3, -3.2, .3, 3.7, 3.7], [-.1, -1.2, -1.6, .7, 3.2, 7.4, 8.9], [-.8, -.3, .1, .7, 3.2, 5.8, 9],
], -210, -150);

const stone = '#c6bcaa', brick = '#a3705a', roofWhite = '#d9d8d2', roofGrey = '#96958e', deckTop = '#9b9890';
const storefront = ['#45606c', '#52707c', '#3d5560'];

/** The mall's roof heights are 3DEP medians; its plan is OSM way 107533617. */
export const MALL: { plan: P2[]; top: number; roof: string }[] = [
  { plan: [[-90, 36], [-72, 5], [-62, -13], [-55, -15], [28, -16], [28, 69], [-6, 69], [-42, 68], [-90, 41]], top: 27.1, roof: roofWhite },
  { plan: rect(28, -59, 132, 69), top: 19.6, roof: roofWhite },
  { plan: rect(28, -124, 114, -59), top: 21.1, roof: roofGrey },
  { plan: rect(43, 69, 115, 123), top: 20, roof: roofWhite },
];
/** Raised theatre level, the brown membrane roof and the low parking level north of the atrium. */
export const PATCHES: { plan: P2[]; base: number; top: number; roof: string }[] = [
  { plan: rect(28, 23, 68, 70), base: 19.6, top: 28.9, roof: roofWhite },
  { plan: rect(62, -20, 100, 9), base: 19.6, top: 21.6, roof: '#6f6158' },
  // The north anchor's roof steps out under its pyramid.
  { plan: rect(62, -59, 80, -44), base: 19.6, top: 21.1, roof: roofGrey },
];

/** Rooflights as [u0, v0, u1, v1, roof they stand on]. */
export const PYRAMIDS: [number, number, number, number, number][] = [
  [-73, 14, -61, 26, 27.1], [63, -61, 79, -45, 21.1], [71.5, 37.5, 86.5, 52.5, 19.6],
];
export const GABLES: [number, number, number, number, number][] = [
  [-50, 8, -31, 27, 27.1], [65, -42, 73, -21, 19.6], [38, 11, 64, 21, 19.6], [76, 10, 87, 34, 19.6],
  [-13, 40, -3, 58, 27.1], [-9, -14, -2, 0, 27.1],
];

/** OSM footprints of the three new buildings, in the mall's frame. */
export const ONE_PHIPPS: P2[] = [[-124, -52], [-107, -81], [-104, -86], [-50, -55], [-39, -48], [-59, -14], [-102, -40]];
export const NOBU: P2[] = [[-186, -42], [-150, -102], [-133, -92], [-135, -90], [-123, -84], [-138, -59], [-149, -66],
  [-161, -46], [-164, -42], [-167, -36], [-169, -32]];
export const FITNESS: P2[] = [[-151, -2], [-146, -10], [-138, -25], [-76, 11], [-92, 37], [-134, 13], [-148, 14], [-156, 8]];
/** The low dark restaurant wing beside the hotel. */
const WING: P2[] = [[-176, -30], [-160, -32], [-150, -16], [-158, -4], [-172, -12]];
/** Floor-count estimates; the 2018 lidar predates all three. */
export const TOWER_TOPS = { onePhipps: 55, nobu: 38, fitness: 19 };

/** A framed glass pyramid rooflight. */
function pyramid(body: Builder, u: number, v: number, half: number, base: number, apex: number) {
  const ring = rect(u - half, v - half, u + half, v + half);
  body.box(half * 2 + 1.4, 1.2, half * 2 + 1.4, u, base + .6, v, '#dad9d2');
  for (let i = 0; i < 4; i++) {
    const [a, b] = ring[i], [c, d] = ring[(i + 1) % 4];
    body.tri([a, base + 1.2, b], [u, apex, v], [c, base + 1.2, d], i % 2 ? '#62809a' : '#7d98ab');
  }
}
/** A long gabled rooflight along u or v. */
function gable(body: Builder, u0: number, v0: number, u1: number, v1: number, base: number) {
  const alongU = u1 - u0 > v1 - v0, rise = 3;
  const mid = alongU ? (v0 + v1) / 2 : (u0 + u1) / 2;
  const eave = base + .8;
  const sides = alongU
    ? [[[u0, eave, v0], [u0, eave + rise, mid], [u1, eave + rise, mid], [u1, eave, v0]],
      [[u1, eave, v1], [u1, eave + rise, mid], [u0, eave + rise, mid], [u0, eave, v1]]]
    : [[[u0, eave, v1], [mid, eave + rise, v1], [mid, eave + rise, v0], [u0, eave, v0]],
      [[u1, eave, v0], [mid, eave + rise, v0], [mid, eave + rise, v1], [u1, eave, v1]]];
  body.box(u1 - u0 + 1, .8, v1 - v0 + 1, (u0 + u1) / 2, base + .4, (v0 + v1) / 2, '#dad9d2');
  sides.forEach(([a, b, c, d], i) => body.quad(a, b, c, d, i ? '#617f97' : '#829cae'));
  // Close both ends above the eaves, facing outward.
  const ridge = eave + rise;
  if (alongU) {
    body.tri([u0, eave, v0], [u0, eave, v1], [u0, ridge, mid], '#617f97');
    body.tri([u1, eave, v1], [u1, eave, v0], [u1, ridge, mid], '#617f97');
  } else {
    body.tri([u1, eave, v0], [u0, eave, v0], [mid, ridge, v0], '#617f97');
    body.tri([u0, eave, v1], [u1, eave, v1], [mid, ridge, v1], '#617f97');
  }
}
/** The atrium's oval glass dome, the mall's signature from above. */
function dome(body: Builder, lights: Builder, low: boolean) {
  const n = low ? 12 : 24;
  const at = (i: number, k: number, y: number) => {
    const a = i / n * Math.PI * 2;
    return [-7 + Math.cos(a) * 17 * k, y, 14 + Math.sin(a) * 12 * k];
  };
  for (let i = 0; i < n; i++) {
    body.quad(at(i, 1.08, 27.1), at(i, 1.08, 28.4), at(i + 1, 1.08, 28.4), at(i + 1, 1.08, 27.1), '#dad9d2');
    body.quad(at(i, 1.08, 28.4), at(i, .96, 28.5), at(i + 1, .96, 28.5), at(i + 1, 1.08, 28.4), '#eceae4');
    const batch = i % 2 ? lights : body;
    batch.quad(at(i, .96, 28.5), at(i, .55, 31.2), at(i + 1, .55, 31.2), at(i + 1, .96, 28.5), i % 2 ? '#86a0b2' : '#66839a');
    batch.tri(at(i, .55, 31.2), [-7, 32.6, 14], at(i + 1, .55, 31.2), i % 2 ? '#93adbd' : '#7593a8');
  }
}

/** City placement: the drawn terrain replaces the lab's grid, and only what stands clear of
 * other mapped buildings is drawn. The lab model is unchanged without it. */
export interface PhippsSite {
  ground: Ground;
  /** Wall feet, below every point of the site. */
  floor: number;
  /** East edge of the parking deck, clear of the mapped tower inside the lab's rectangle. */
  deckEast: number;
  /** Writes the garage roof's parked cars into the near form, in place of the Lab's boxes. */
  roofCars(body: Builder): void;
}
/** The parking deck's west edge, its two long edges in v and its roof. The east edge is the caller's. */
export const PHIPPS_DECK = { west: -184, near: 40, far: 124, top: 9 };
/** Every outline the near form draws at ground level. */
export const phippsWalls = (deckEast: number): P2[][] => [...MALL.map(m => m.plan), ONE_PHIPPS, NOBU, FITNESS, WING,
  rect(PHIPPS_DECK.west, PHIPPS_DECK.near, deckEast, PHIPPS_DECK.far)];
/** Deck light poles, as [u, v]. */
export function phippsDeckLamps(deckEast: number) {
  const at: P2[] = [];
  for (let u = -172; u < deckEast - 4; u += 30) for (let v = 52; v < 116; v += 30) at.push([u, v]);
  return at;
}

function instances(low: boolean, deckEast: number, city: boolean) {
  const random = rng(3500);
  const list: Placed[] = [];
  // Roof plant on the mall, away from the rooflights.
  const clear: [number, number, number][] = [[-7, 14, 22], [-67, 20, 10], [71, -53, 13], [79, 45, 11], [-40, 17, 12], [51, 16, 15], [81, 22, 13], [-8, 49, 11], [69, -30, 13]];
  for (const [u0, v0, u1, v1, top] of [[-55, -12, 24, 65, 27.1], [32, -55, 128, 20, 19.6], [32, -120, 110, -64, 21.1], [47, 73, 111, 119, 20], [70, 20, 128, 66, 19.6]]) {
    const count = Math.round((u1 - u0) * (v1 - v0) / (low ? 500 : 190));
    for (let i = 0; i < count; i++) {
      const u = u0 + random() * (u1 - u0), v = v0 + random() * (v1 - v0);
      const w = 1.6 + random() * 3.4, h = .7 + random() * 1.2, d = 1.4 + random() * 2.4;
      const colour = random() < .35 ? '#8f908b' : '#bbb8aa';
      if (clear.some(([x, z, r]) => Math.hypot(u - x, v - z) < r)) continue;
      list.push({ u, y: top + h / 2, v, size: [w, h, d], colour });
    }
  }
  // Plant and terrace furniture on the new roofs.
  for (const [u, v, w, h, d] of [[-92, -62, 16, 2.6, 8], [-70, -46, 10, 3.4, 9], [-152, -80, 9, 2.4, 10], [-116, -4, 9, 3, 7]]) {
    if (city && u === -116) continue;
    const top = u > -105 && v < -30 ? TOWER_TOPS.onePhipps - 4 : u < -140 ? TOWER_TOPS.nobu : TOWER_TOPS.fitness;
    list.push({ u, y: top + h / 2, v, size: [w, h, d], colour: '#a9aaa4' });
  }
  // Deck light poles.
  const lamps = phippsDeckLamps(deckEast).map(([u, v]): Placed => ({ u, y: 12.5, v, size: [.3, 7, .3], colour: '#55595c' }));
  list.push(...lamps);
  // City parks real cars here instead.
  if (!low && !city) {
    const cars = ['#e7e8e6', '#262a2e', '#8d949a', '#a4453d', '#3d5f86', '#c9c7bf'];
    for (let v = 48; v < 118; v += 17) for (let u = -176; u < deckEast - 6; u += 2.9) {
      if (random() > .22) continue;
      list.push({ u, y: 9.75, v, size: [1.9, 1.3, 4.5], colour: cars[Math.floor(random() * cars.length)] });
    }
  }
  return { mesh: boxInstances('Phipps roof plant and deck fittings', list), lamps };
}

/** A six-storey-style massing per building for distance, about 100 triangles. City's also has the
 * restaurant wing, whose baked shell it replaces at every range. */
export function phippsFarForm(ground: Ground = phippsGround, deckEast = -104, wing = false) {
  return massing(ground, [
    [-78, -15, 28, 68, 27.1, roofWhite], [28, -124, 132, 69, 20, roofWhite], [43, 69, 115, 123, 20, roofWhite],
    [-112, -76, -50, -32, TOWER_TOPS.onePhipps, '#7f9aa8'], [-178, -92, -140, -40, TOWER_TOPS.nobu, '#3b3d40'],
    [-148, -12, -88, 22, TOWER_TOPS.fitness, '#8a8580'], [-184, 40, deckEast, 124, 9, deckTop],
    ...(wing ? [[-176, -32, -150, -4, 3.5, '#8b867e'] as [number, number, number, number, number, string]] : []),
  ], stone);
}

/** City only: one lit band on each face of the three towers and a warm patch over the rotunda, so
 * the far form stays lit where the near form is. Its own mesh, which City lights after dark. */
function cityFarLights() {
  const body = new Builder();
  // [u0, v0, u1, v1, foot, head] on the far massing's walls, standing 15 cm proud of them.
  for (const [u0, v0, u1, v1, lo, hi] of [[-112, -76, -50, -32, 17, 27], [-178, -92, -140, -40, 27, 36],
    [-148, -12, -88, 22, 3, 8.5]]) {
    const ring = rect(u0 - .15, v0 - .15, u1 + .15, v1 + .15);
    for (let i = 0; i < 4; i++) {
      const [a, b] = ring[i], [c, d] = ring[(i + 1) % 4];
      body.quad([a, lo, b], [a, hi, b], [c, hi, d], [c, lo, d], '#5d8496');
    }
  }
  body.quad([-19, 27.3, 6], [-19, 27.3, 22], [5, 27.3, 22], [5, 27.3, 6], '#7593a8');
  return new Mesh(compactAttributes(body.geometry()), new MeshLambertMaterial());
}

export function createPhippsPlaza(low: boolean, far = false, site?: PhippsSite) {
  const ground = site?.ground ?? phippsGround, deckEast = site?.deckEast ?? -104;
  const lot: VBuilding = { id: 'lab:phipps-plaza', rings: [rect(-190, -130, 135, 126)], h: null, floors: null };
  const shell = localLandmarkShell([lot], lot, 'Phipps Plaza', [0, 0], PHIPPS_FRAME.axis, [], 0, 0)!;
  const { body, lights, prism, facade, paint } = shell;
  const angle = Math.atan2(PHIPPS_FRAME.axis[1], PHIPPS_FRAME.axis[0]);
  if (far) {
    const group = new Group();
    group.name = 'Phipps Plaza far form';
    group.rotation.y = -angle;
    group.add(new Mesh(compactAttributes(phippsFarForm(ground, deckEast, !!site).geometry()), new StaticLandmarkMaterial()));
    if (site) group.add(cityFarLights());
    else group.add(labStage(phippsGround, 240, 180));
    return { group, setNight() {} };
  }
  const base = (plan: P2[]) => site?.floor ?? lowestGround(ground, plan);
  const grade = (plan: P2[]) => Math.max(...plan.map(([u, v]) => ground(u, v))) + .6;
  const edges = (plan: P2[]) => plan.map((a, i) => [a, plan[(i + 1) % plan.length]] as const);
  const length = ([a, b]: readonly [P2, P2]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const stucco = surfaces.stucco({ strength: .8 });

  // The mall: brick lower storey, pale stone above and a pale parapet, with shopfront glass.
  for (const { plan, top, roof } of MALL) {
    const lo = base(plan);
    prism(plan, lo, top, stone, roof, { wall: stucco });
    for (const edge of edges(plan)) {
      const [[a0, b0], [c0, d0]] = edge;
      body.quad([a0, top, b0], [a0, top + .9, b0], [c0, top + .9, d0], [c0, top, d0], '#e3ded0');
      // City's walls are pale stone to the ground, broken only where the photos break them.
      if (site || length(edge) < 14) continue;
      const sill = grade(plan);
      const dx = c0 - a0, dz = d0 - b0, l = Math.hypot(dx, dz), out: P2 = [dz / l * .09, -dx / l * .09];
      paint(surfaces.brick(), () => body.quad([a0 + out[0], lo, b0 + out[1]], [a0 + out[0], sill + 4.6, b0 + out[1]],
        [c0 + out[0], sill + 4.6, d0 + out[1]], [c0 + out[0], lo, d0 + out[1]], brick));
      facade([a0 + out[0], b0 + out[1]], [c0 + out[0], d0 + out[1]], sill, sill + 3.8, 1, low ? 11 : 5, .62, .85, storefront, .55);
      facade([a0, b0], [c0, d0], sill + 7, sill + 9.6, 1, low ? 14 : 7, .45, .7, storefront, .12);
    }
  }
  for (const { plan, base: lo, top, roof } of PATCHES) prism(plan, lo, top, stone, roof, { wall: stucco });
  dome(body, lights, low);
  const apexes = [32, 26, 25];
  PYRAMIDS.forEach(([u0, v0, u1, v1, y], i) => pyramid(body, (u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2, y, apexes[i]));
  for (const [u0, v0, u1, v1, y] of GABLES) gable(body, u0, v0, u1, v1, y);

  // One Phipps: a glass slab of 13 floors under a taller screen wall.
  const officeTop = TOWER_TOPS.onePhipps - 4, officeBase = base(ONE_PHIPPS);
  prism(ONE_PHIPPS, officeBase, officeTop, '#8fa9b4', '#c9c8c2');
  for (const edge of edges(ONE_PHIPPS)) {
    const [[a, b], [c, d]] = edge;
    body.quad([a, officeTop, b], [a, TOWER_TOPS.onePhipps, b], [c, TOWER_TOPS.onePhipps, d], [c, officeTop, d], '#a9c0c8');
    if (length(edge) < 6) continue;
    // City's Low keeps real floors and narrow panes: at 6 by 12 m each lit one read as a block.
    const floors = low && !site ? 6 : 13, bay = low ? (site ? 9 : 12) : 4.6;
    facade([a, b], [c, d], grade(ONE_PHIPPS), officeTop - .4, floors, bay, low && site ? .55 : .93, .78,
      ['#5d8496', '#6d94a4', '#557a8e'], .3);
  }
  // Nobu: a dark tower with warm windows and a glazed crown floor, with no sign.
  const hotelTop = TOWER_TOPS.nobu, hotelBase = base(NOBU);
  prism(NOBU, hotelBase, hotelTop, '#37383a', '#6d6e6c', { wall: stucco });
  for (const edge of edges(NOBU)) {
    const [[a, b], [c, d]] = edge;
    body.quad([a, hotelTop, b], [a, hotelTop + 1.2, b], [c, hotelTop + 1.2, d], [c, hotelTop, d], '#5a5248');
    if (length(edge) < 6) continue;
    // City stands the tower on a grey gridded podium from the ground at each wall.
    const podium = site ? Math.max(ground(a, b), ground(c, d)) + 13 : grade(NOBU) + 7;
    if (site) {
      const l = length(edge), out: P2 = [(d - b) / l * .12, -(c - a) / l * .12];
      body.quad([a + out[0], hotelBase, b + out[1]], [a + out[0], podium, b + out[1]],
        [c + out[0], podium, d + out[1]], [c + out[0], hotelBase, d + out[1]], '#74777a');
      facade([a + out[0] * 2, b + out[1] * 2], [c + out[0] * 2, d + out[1] * 2], podium - 12, podium - 1.2, 3, low ? 9 : 5,
        .8, .66, ['#8fa3ad', '#7f949f'], .35);
    }
    facade([a, b], [c, d], podium + (site ? 1.5 : 0), hotelTop - 9, site ? 6 : low ? 4 : 7, low ? 9 : 4.2, .55, .68,
      ['#56636b', '#4a555d', '#6a747a'], .28);
    facade([a, b], [c, d], hotelTop - 4.6, hotelTop - .6, 1, low ? 9 : 4.2, .9, .9, ['#7b8b94'], .8);
  }
  // The fitness block: grey walls, brick piers, broad glazing and roof pools.
  const clubTop = TOWER_TOPS.fitness, clubBase = base(FITNESS);
  prism(FITNESS, clubBase, clubTop, '#77797b', '#c4c2ba', { wall: stucco });
  for (const edge of edges(FITNESS)) {
    const [[a, b], [c, d]] = edge, l = length(edge);
    if (l < 10) continue;
    facade([a, b], [c, d], grade(FITNESS), clubTop - 1.4, 4, low ? 14 : 6, .86, .66, storefront, .4);
    const du2 = (c - a) / l, dv2 = (d - b) / l, pitch = low ? 14 : 10;
    for (let s = .5; s <= l; s += pitch) {
      const u = a + du2 * s + dv2 * .2, v = b + dv2 * s - du2 * .2;
      body.quad([u - du2 * .7, clubBase, v - dv2 * .7], [u - du2 * .7, clubTop + .8, v - dv2 * .7],
        [u + du2 * .7, clubTop + .8, v + dv2 * .7], [u + du2 * .7, clubBase, v + dv2 * .7], brick);
    }
  }
  // The photos show a pale full-height panel on the south-west front, between the brick piers.
  {
    const [a, b] = [FITNESS[4], FITNESS[5]], l = length([a, b]);
    const du = (b[0] - a[0]) / l, dv = (b[1] - a[1]) / l;
    const at = (s: number, y: number) => [a[0] + du * s + dv * .45, y, a[1] + dv * s - du * .45];
    body.quad(at(l * .4, clubBase), at(l * .4, clubTop + 2.6), at(l * .4 + 8, clubTop + 2.6), at(l * .4 + 8, clubBase), '#c3c3bd');
  }
  // The pools lie along the block, on its own slightly turned axis.
  if (site) phippsRoofPools(body, clubTop);
  else for (const offset of [0, 8]) {
    const at = (s: number, t: number) => [-134 + s * .866 + t * -.5, clubTop + .12, -8 + s * .5 + (t + offset) * .866];
    body.quad(at(4, -1.6), at(4, 1.6), at(34, 1.6), at(34, -1.6), '#4ea3b8');
  }
  // The restaurant wing, and the curved parking deck to the south-west.
  // City's shade turns the Lab's near-black to a blank block, so there it is warmer and glazed.
  prism(WING, base(rect(-176, -32, -150, -4)), 3.5, site ? '#8a7a6c' : '#4a4642', site ? '#8b867e' : '#3f4347');
  if (site) for (const [[a, b], [c, d]] of edges(WING)) {
    const sill = Math.max(ground(a, b), ground(c, d)) + .4, head = Math.min(sill + 2.6, 3.1);
    if (head - sill > 1) facade([a, b], [c, d], sill, head, 1, low ? 5 : 3.5, .82, .9, storefront, .75);
  }
  deck(body, lights, ground, rect(PHIPPS_DECK.west, PHIPPS_DECK.near, deckEast, PHIPPS_DECK.far), PHIPPS_DECK.top);
  if (site) {
    phippsStreet(body, lights, ground);
    site.roofCars(body);
  }

  const units = instances(low, deckEast, !!site);
  for (const { u, v } of units.lamps) {
    lights.quad([u - 1.3, 16, v - 1.3], [u - 1.3, 16, v + 1.3], [u + 1.3, 16, v + 1.3], [u + 1.3, 16, v - 1.3], '#d9dcd6');
  }
  const result = shell.finish('#ffe6bd', .55);
  result.group.traverse(object => { if (object instanceof Mesh) compactAttributes(object.geometry); });
  result.group.add(units.mesh);
  if (!site) result.group.add(labStage(phippsGround, 240, 180));
  return { group: result.group, setNight: result.setNight };
}
