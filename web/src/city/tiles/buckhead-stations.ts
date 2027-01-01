import type { GroundYield } from '../../terrain/surface';
import type { StationLevel } from '../ghost-stations';
import type { Face } from './lindbergh';
import { CAR_FLOOR } from '../../vignette/cq400';
import { datum, island, kit, railLocator, soffit, stationFrame, strip, type RailSection } from './station-kit';

// Buckhead (Red) and Lenox (Gold). City does not import this file yet.
// The track owner calls drawStation from the North Line batch once the
// rails exist. Heights are scene y, NAVD88 less 323.8 m. Rail heights
// always come from the track. The rest are USGS lidar medians (B2 for
// Buckhead, B3 2018 for Lenox) unless marked estimated.
const y = (navd88: number) => navd88 - datum;
const concrete = '#b7b2a5', pale = '#d3cdbf', metal = '#6f7d8b', brown = '#7d6f62', glass = '#5d7480', dark = '#33424a', cream = '#ece8da';
/** The back of a tunnel mouth. The one face a train passes through. */
export const mouthDark = '#14181b';
/** The strip's lawn paint, on the planted bed over the southwest Lenox mouth.
 * `stationLawn` finds it by this colour and turns it with the season. */
export const planting = '#b5bd97';

export const sites = {
  buckhead: {
    route: 'RED', name: 'Buckhead', half: 80, stops: ['908639', '908718'],
    centre: [2138.2, -10586.4] as const, level: y(292), bearing: 154.5, // u south, v west
    // Walls each side of the tracks. Top estimated from photographs.
    trench: { u0: -93, u1: 155, v: 9.2, wall: 4.3 },
    hall: { u0: -115, u1: -91, v: 10.8, roof: [y(301.6), y(304.6)] as const },
    // Walk ends (u, v) and roof heights from the hall outwards.
    walks: [
      { a: [-111.9, 10.8], b: [-111.9, 43.5], roof: y(300.8) },
      { a: [-109.8, -10.8], b: [-84.4, -56.5], roof: y(301.2) },
    ] as const,
    // Where light falls on the platform: under the vault, below each open
    // mast and below the fixtures in the roofed bays.
    lights: [-76, -68, -56, -48, -40, -32, -24, -16, -7.4, 0, 12, 17, 29, 35, 47, 55, 68, 76],
    walkDeck: y(296.8), // estimated, roof less 4 m
    covers: [
      { u0: -9.5, u1: 69, v: 6.6, roof: y(296.5) },
      { u0: 72, u1: 155, v: 9.3, roof: y(303.3) },
      { u0: 155, u1: 177, v: 9.3, roof: y(307.2) },
    ],
    // Pyramid roofs from the aerial, four over the platform and one on the
    // Peachtree pavilion. Glass band and slope heights are estimated.
    pyramids: [
      ...[3.8, 20.7, 39.2, 59.2].map(u => ({ u, half: 5.8, cover: 0, band: 1.3, rise: 2.7 })),
      { u: 166, half: 5.2, cover: 2, band: 1.1, rise: 1.7 },
    ],
  },
  lenox: {
    route: 'GOLD', name: 'Lenox', half: 87, stops: ['906827', '908717'],
    centre: [3143, -10205] as const, level: y(278), bearing: 58.4, // u northeast, v southeast
    plaza: { u0: -70, u1: 28, v: 19, top: y(289.55) },
    lamps: [-44, -28, -12, 4, 20], // Low keeps every other one
    lower: y(283.1), // bus level beside the plaza
    street: y(289.4), // East Paces Ferry Road
    roof: { u0: -185, u1: -128, v0: -11, v1: 14, top: y(288.05) },
    crowns: [
      { u0: -123, u1: -110, v0: -20, v1: 11, base: y(289), eave: y(295), top: y(301.7) },
      { u0: 92, u1: 112, v0: -4, v1: 9, base: y(284.8), eave: y(290), top: y(297.9) },
    ],
    // Each mouth and where its lid ends. An office tower stands over the
    // northeast one. The southwest one lies under planting, then a drive.
    portals: [-273, 243] as const,
    lids: [-259.5, 232] as const,
    // The bed over the southwest lid, level with the lidar ground behind it.
    // Its west edge and both ends tuck under the ground (see the handoff).
    bed: { v: -3, front: y(283.35), back: y(283.5) },
    // Estimated. The track runs this far in, then meets the dark.
    mouth: 2.5,
  },
} as const;
export type SiteId = keyof typeof sites;

export const frames = {
  buckhead: /* @__PURE__ */ stationFrame(...sites.buckhead.centre, sites.buckhead.bearing),
  lenox: /* @__PURE__ */ stationFrame(...sites.lenox.centre, sites.lenox.bearing),
};

/** Where six cars stop. GTFS puts its stop points 67 to 164 m from the
 * island, so the timetable's stop distance must be mapped to this centre. */
export function berth(id: SiteId, cars = 6) {
  const { centre, half, route, stops } = sites[id];
  const train = (cars * 22.9 + (cars - 1) * .9) / 2;
  if (train > half) throw Error('Short berth');
  return { route, stops: stops.map(s => 'marta:stop:' + s), centre, half, trainHalf: train, spare: half - train };
}

/** Lenox lies under its plaza. City's existing underground outline draws
 * the platform and train there. The caller supplies the ground reference
 * its alignment uses, because that record stores depth and not height. */
export function lenoxGhost(rail: RailSection, referenceY: number): StationLevel {
  const { bearing, half, name } = sites.lenox;
  const [a, b] = railLocator('GOLD', rail, frames.lenox)(0);
  return {
    slug: 'lenox', name, level: 'platform', lines: ['GOLD'], layout: 'island',
    centre: [-84.3576031, 33.8456764], bearing, lengthM: 2 * half, widthM: 9.5,
    depthM: referenceY - (a.head + b.head) / 2, trackSpacingM: b.v - a.v,
    stops: berth('lenox').stops,
  };
}

const cutsEvery = (half: number, step: number) =>
  Array.from({ length: Math.floor(2 * half / step) + 1 }, (_, i) => -half + i * step);

export function drawPlatform(face: Face, id: SiteId, rail: RailSection, high: boolean) {
  const { half, route } = sites[id], frame = frames[id];
  // Buckhead alternates pink and grey paving. Lenox is plain tile.
  const paving = (u: number) => id === 'lenox' ? '#ba9b7c' :
    Math.floor((u + half) / (high ? 5 : 10)) % 2 ? '#c99a86' : '#c9c3b6';
  return island(kit(face, frame), railLocator(route, rail, frame), half, cutsEvery(half, high ? 5 : 10), paving,
    id === 'buckhead' ? [...sites.buckhead.lights] : [], high);
}

/** Buckhead stands in the GA 400 median, open to the sky between its
 * vault and the four pyramid bays. */
function drawBuckhead(face: Face, rail: RailSection, high: boolean) {
  const frame = frames.buckhead, k = kit(face, frame), s = sites.buckhead, locate = railLocator('RED', rail, frame);
  const head = (u: number) => { const [a, b] = locate(u); return (a.head + b.head) / 2; };
  const floor = (u: number) => head(u) + CAR_FLOOR;
  drawPlatform(face, 'buckhead', rail, high);
  for (const side of [-1, 1]) for (let u = s.trench.u0 - 30; u < 72; u += 15) {
    const v = side * s.trench.v, e = Math.min(72, u + 15);
    k.prism([[u, v], [e, v], [e, v + side * .4], [u, v + side * .4]], a => head(a) - .3, a => head(a) + s.trench.wall, concrete, { sides: [0, 2] });
    if (high && u > -80 && e < 70) k.panel([u + 2, v - side * .03], [u + 12, v - side * .03], a => floor(a) + .7, a => floor(a) + 1, '#c9622f');
  }
  // North hall. The roof is a single plane rising toward the platform.
  const h = s.hall, deck = s.walkDeck, roof = (u: number) => h.roof[0] + (h.roof[1] - h.roof[0]) * (u - h.u0) / (h.u1 - h.u0);
  k.box(h.u0 + 1, h.u1 - 1, -h.v + 1, h.v - 1, deck, u => roof(u) - .5, glass, { top: false, gain: 5 });
  k.box(h.u0, h.u1, -h.v, h.v, deck - .9, deck, concrete, { under: true });
  k.box(h.u0 - 1, h.u1 + 1, -h.v - 1, h.v + 1, u => roof(u) - .5, roof, cream, { top: metal, under: true });
  // Mullions stand proud of opaque glass. Skip the face against it.
  for (let u = h.u0 + 1; u < h.u1; u += high ? 2.2 : 5.5) for (const v of [-h.v + .9, h.v - .9])
    k.box(u, u + .2, v - .12, v + .12, deck, a => roof(a) - .5, cream, { top: false, sides: v < 0 ? [0, 1, 3] : [1, 2, 3] });
  for (let v = -h.v + 1; v < h.v; v += high ? 2.2 : 4.4) for (const u of [h.u0 + .9, h.u1 - .9])
    k.box(u - .12, u + .12, v, v + .2, deck, roof(u) - .5, cream, { top: false, sides: u < -103 ? [0, 2, 3] : [0, 1, 2] });
  for (const side of [-1, 1]) k.box(h.u0, h.u1, side * 9.6 - .4, side * 9.6 + .4, head(-103) - .3, deck - .9, concrete, { top: false });
  // Two covered walks, on the mapped lines. The east walk is skewed.
  for (const [n, { a, b, roof: top }] of s.walks.entries()) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const p = (t: number, w: number): [number, number] => [a[0] + d[0] * t - d[1] * w, a[1] + d[1] * t + d[0] * w];
    const ring = (t0: number, t1: number, w: number): [number, number][] => [p(t0, -w), p(t1, -w), p(t1, w), p(t0, w)];
    k.prism(ring(0, l, 2.3), deck - .6, deck, concrete, { under: true });
    k.prism(ring(0, l, 2.6), top - .3, top, metal, { under: true });
    for (const w of [-2.2, 2.2]) {
      k.panel(p(0, w), p(l, w), deck, deck + .9, cream);
      k.panel(p(0, w), p(l, w), deck + .9, top - .3, glass, 6);
      const bays = Math.round(l / (high ? 2.5 : 7));
      for (let i = 0; i <= bays; i++) k.prism([p(i * l / bays - .1, w - .1), p(i * l / bays + .1, w - .1), p(i * l / bays + .1, w + .1), p(i * l / bays - .1, w + .1)], deck, top - .3, cream, { top: false, sides: w < 0 ? [0, 1, 3] : [1, 2, 3] });
    }
    if (n) {
      // Pier between the carriageways, then the garage-side landing hall.
      k.prism(ring(l * .42 - .6, l * .42 + .6, 1.2), y(289.6), deck - .6, concrete, { top: false });
      k.prism(ring(l, l + 24, 4.4), y(290.7), top - .4, '#c4beb0', { top: metal });
      k.prism(ring(l + 1, l + 23, 4.45), deck + .8, top - .9, glass, { top: false, gain: 6, sides: [0, 2] });
    } else k.prism(ring(l, l + 5, 3), y(289.7), top, '#c4beb0', { top: metal });
  }
  // Stairs from the hall under a two-step white vault.
  const steps = high ? 28 : 1, foot = floor(-79);
  if (high) for (let i = 0; i < steps; i++) {
    const u = -93 + 13 * i / steps;
    k.box(u, u + 13 / steps, -1.6, 1.6, foot, deck - (deck - foot) * i / steps, '#a9a294', { sides: [0, 1, 2] });
  } else k.prism([[-93, -1.6], [-80, -1.6], [-80, 1.6], [-93, 1.6]], foot, u => deck + (foot - deck) * (u + 93) / 13, '#a9a294');
  const segments = high ? 8 : 4, ribs = high ? 6 : 2;
  // Seat the upper vault against the hall glass. The penultimate High rib rests on
  // two platform-style posts at the stair edges. Reflected light estimated.
  k.vault('u', h.u1 - 1, -81, 0, 3.8, 1.5, y(299), segments, '#dfe6e3', { ribs, rib: cream, gain: 1.2 });
  for (const v of [-1.45, 1.45])
    k.box(-83.32, -83.08, v - .12, v + .12, foot, y(high ? 300.38 : 300.27), cream, { top: false, gain: .65 });
  k.vault('u', -81, -63, 0, 3.8, 1.5, y(294.8), segments, '#dfe6e3', { ribs: high ? 9 : 3, rib: cream, gain: 1.2 });
  for (let u = -80; u <= -63; u += high ? 4 : 8) for (const v of [-2, 2]) k.box(u - .12, u + .12, v - .12, v + .12, floor(u), y(296), cream, { top: false });
  for (let u = -56; u <= -16; u += 8) k.lamp(u, 0, floor(u), 4.8, true, cream, high);
  // Four pyramids on lit clerestories, with open bays and beams between.
  const [bays, box, street] = s.covers, under = bays.roof - .3;
  k.box(bays.u0, bays.u1, -bays.v, bays.v, under, bays.roof, concrete, { top: brown });
  k.sheet(bays.u0, bays.u1, -bays.v, bays.v, under, concrete, 4);
  for (const u of [-9.5, -2, 10, 15, 27, 33, 45, 53, 66]) {
    k.box(u - .35, u + .35, -s.trench.v, s.trench.v, under, bays.roof + .3, pale, { under: true });
    for (const v of high ? [-3, 3] : []) k.box(u - .3, u + .3, v - .3, v + .3, floor(u), under, concrete, { top: false });
    k.sheet(u + 1.5, u + 2.8, -2.4, 2.4, under - .03, '#fff0cf', 40);
  }
  // Flat-roofed concourse to Peachtree and the pavilion on the street.
  for (const [a, b] of [[72, 95], [95, 136], [136, 155]]) {
    k.box(a, b, -box.v, box.v, u => head(u) + 5.2, box.roof - .5, '#a9a294', { top: false, sides: [0, 2] });
    k.box(a, b, -box.v - .2, box.v + .2, box.roof - .5, box.roof, pale, { top: brown });
  }
  k.box(72, 72.4, -box.v, box.v, head(72) + 5.2, box.roof, '#a9a294');
  k.panel([71.95, -8], [71.95, 8], head(72) + 5.25, head(72) + 5.6, '#ffe2b0', 24);
  for (const side of [-1, 1]) {
    k.box(72, 177, side * box.v - .3, side * box.v + .3, u => head(u) - .3, u => head(u) + 5.2, concrete, { top: false });
    for (let u = 76; u < 154; u += high ? 5 : 13) k.box(u, u + .8, side * (box.v + .5) - .3, side * (box.v + .5) + .3, u => head(u) + 1.5, box.roof - .5, pale, { top: false });
  }
  const walk = y(302.6);
  k.box(155, 177, -9.3, 9.3, walk - .9, walk, pale, { under: true });
  k.box(159, 172, -5, 5, walk, street.roof - 1.8, dark, { top: false, gain: 14 });
  k.box(155, 177, -9.6, 9.6, street.roof - 1.8, street.roof, pale, { top: brown, under: true });
  for (const u of [156, 166, 176]) for (const v of [-8.8, 8.8]) k.box(u - .4, u + .4, v - .4, v + .4, walk, street.roof - 1.8, concrete, { top: false });
  for (const u of [157.5, 174.5]) for (const v of [-6, 0, 6]) k.sheet(u - .5, u + .5, v - .5, v + .5, street.roof - 1.83, '#fff0cf', 50);
  for (const p of s.pyramids) k.pyramid(p.u, 0, p.half, s.covers[p.cover].roof, p.band, p.rise, metal, '#d9cfae');
}

const lenoxLamps = (high: boolean) => sites.lenox.lamps.filter((_, i) => high || i % 2 === 0);

/** Everything at Lenox above the bore. The underground outline draws the
 * platform. Its street stairs are inside the opaque halls, so they are
 * not modelled. */
function drawLenox(face: Face, rail: RailSection, high: boolean) {
  const frame = frames.lenox, k = kit(face, frame), s = sites.lenox, p = s.plaza, base = s.lower - .4;
  // A street-level plaza over the bus level. Dark glazed roofs flank it.
  k.box(p.u0, p.u1, -p.v, p.v, base + 5, p.top, pale, { top: false, under: true });
  // Paving between the glazed roofs, with a soft pool under each lamp that
  // fades out by the centre line. Lift the shoulders between lamps to
  // soften the diagonals where the existing paving triangles meet.
  const lamps = lenoxLamps(high), tile = '#d8d1c2';
  const pool = (u: number) => 1.5 / (1 + (Math.min(...lamps.map(l => Math.abs(u - l))) / (high ? 6 : 10)) ** 2);
  const cuts = [p.u0, ...lamps.flatMap((l, i) => i ? [(l + lamps[i - 1]) / 2, l] : [l]), p.u1];
  k.sheet(p.u0, p.u1, -p.v, -9.6, p.top, tile);
  k.sheet(p.u0, p.u1, 0, p.v, p.top, tile);
  for (let i = 1; i < cuts.length; i++) k.sheet(cuts[i - 1], cuts[i], -9.6, 0, p.top, tile, [pool(cuts[i - 1]), pool(cuts[i]), 0, 0]);
  k.box(p.u0 + 1, p.u1 - 1, -9, 9, base, base + 5, '#6e6a63', { top: false, gain: 3 });
  for (let u = p.u0 + 2; u < p.u1; u += high ? 7 : 16) for (const v of [-18, 18]) k.box(u - .4, u + .4, v - .4, v + .4, base, base + 5, concrete, { top: false });
  for (const side of [-1, 1]) {
    const inner = side * 9.6, outer = side * 18.6;
    const low = p.top + .3, tall = p.top + 1.6, at = (u: number, v: number, h: number) => frame.at(u, v, h);
    k.out(at(-10, side * 14, p.top - 1), at(-50, inner, tall), at(26, inner, tall), at(26, outer, low), at(-50, outer, low), dark, 5);
    k.panel([-50, inner], [26, inner], p.top, tall, dark, 9);
    if (high) for (let u = -50; u <= 26; u += 4) k.out(at(u, side * 14, p.top - 1), at(u, inner, tall + .06), at(u + .18, inner, tall + .06), at(u + .18, outer, low + .06), at(u, outer, low + .06), '#8a8f90');
  }
  k.pyramid(-59, 0, 5, p.top, .4, 1.6, dark, dark);
  for (const u of lamps) k.lamp(u, -7.5, p.top, 5, true, '#4b4d4b', high);
  // Flat roof over the lower level, southwest of the hall.
  k.box(s.roof.u0, s.roof.u1, s.roof.v0, s.roof.v1, base, s.roof.top, concrete, { top: brown });
  const [sw, ne] = s.crowns, seg = high ? 12 : 6, street = s.street;
  // Entrance hall. The barrel crosses the tracks and faces East Paces Ferry.
  const cu = (sw.u0 + sw.u1) / 2, r = (sw.u1 - sw.u0) / 2;
  k.box(sw.u0, sw.u1, sw.v0 + 4, sw.v1, base, sw.eave - 1.6, concrete, { top: false });
  k.box(-132, -124, -19, 13, street, sw.eave, pale, { top: brown });
  k.box(sw.u0 - .6, sw.u1 + .6, sw.v0 - 1, sw.v1 + .4, sw.eave - 1.6, sw.eave, pale, { under: true });
  k.vault('v', sw.v0, sw.v1, cu, r, sw.top - sw.eave, sw.eave, seg, '#4a5f69', { ends: dark, ribs: high ? 9 : 4, rib: '#2f3c42', gain: 5 });
  if (high) for (let i = 1; i < 8; i++) {
    const t = i * Math.PI / 8, c = Math.cos(t), z = Math.sin(t), v = sw.v0 - .05;
    k.out(frame.at(cu, v + 3, sw.eave), frame.at(cu - .1, v, sw.eave), frame.at(cu + .1, v, sw.eave), frame.at(cu + r * c + .1, v, sw.eave + (sw.top - sw.eave) * z), frame.at(cu + r * c - .1, v, sw.eave + (sw.top - sw.eave) * z), cream);
  }
  k.panel([sw.u0 + 1, sw.v0 + 3.95], [sw.u1 - 1, sw.v0 + 3.95], street, street + 2.7, '#d9b98a', 14);
  k.sheet(sw.u0 + 1, sw.u1 - 1, sw.v0, sw.v0 + 3, sw.eave - 1.63, '#fff0cf', 16);
  // The open concrete portico toward the junction.
  k.box(-109, -97, -23, -20.6, street + 3.6, street + 5.3, pale, { under: true });
  k.box(-109, -97, -13, -11, street + 3.6, street + 5.3, pale, { under: true });
  k.box(-99, -97, -23, -11, street + 3.6, street + 5.3, pale, { under: true });
  for (const [u, v] of [[-98, -22], [-105, -22], [-98, -12]]) k.box(u - .9, u + .9, v - .9, v + .9, street - .5, street + 3.6, concrete, { top: false });
  for (const u of [-121, -104]) k.lamp(u, -25, street, 5.2, false, '#4b4d4b', high);
  // Covered walk from the plaza to the northeast glass vault.
  const deck = p.top, top = y(293);
  k.box(28, 112, -8.4, -4.8, deck - .8, deck, pale, { under: true });
  k.box(28, 112, -8.7, -4.5, top - .3, top, pale, { under: true });
  for (let u = 30; u < 112; u += high ? 7 : 16) {
    for (const v of [-8.2, -5]) k.box(u - .15, u + .15, v - .15, v + .15, deck, top - .3, concrete, { top: false });
    k.sheet(u + 2, u + 3.2, -7, -6.2, top - .33, '#fff0cf', 40);
    if (u % 2 === 0) k.box(u - .5, u + .5, -7.4, -5.8, y(284.5), deck - .8, concrete, { top: false });
  }
  k.box(ne.u0, ne.u1, ne.v0, ne.v1, y(284.4), ne.eave, concrete, { top: false });
  k.vault('u', ne.u0, ne.u1, (ne.v0 + ne.v1) / 2, (ne.v1 - ne.v0) / 2, ne.top - ne.eave, ne.eave, seg, '#4a5f69', { ends: dark, ribs: high ? 7 : 3, rib: '#2f3c42', gain: 5 });
  k.box(ne.u1, ne.u1 + 9, -8.4, ne.v1, y(284.4), y(298), pale);
  // Portals, square to each pair of tracks. Sizes are estimated.
  for (const [i, u] of s.portals.entries()) {
    const locate = railLocator('GOLD', rail, frame), [a, b] = locate(u), v0 = a.v - 3.2, v1 = b.v + 3.2, t = (a.head + b.head) / 2;
    const s0 = Math.sign(u), back = u - s0 * .5, foot = t - .9;
    // The lintel's ends and back stand against the wing walls and the lid.
    k.box(u - .5, u + .5, v0, v1, t + 5, t + 6.4, pale, { under: true, sides: [s0 > 0 ? 1 : 3] });
    // Wing walls flare out and slope down to the ground beside the track.
    for (const [v, side] of [[v0, -1], [v1, 1]]) k.prism([[back, v - .4], [u + s0 * 8, v + side * 2.5 - .4], [u + s0 * 8, v + side * 2.5 + .4], [back, v + .4]],
      foot, at => at === back ? t + 7.2 : t + .5, concrete);
    // The lid over the ground cut follows the tracks back from under the
    // lintel, open at the mouth with the dark behind it.
    const lid = s.lids[i], [c, d] = locate(lid), end = u - s0 * s.mouth, f = (end - u) / (lid - u);
    const near = [v0 - .4, v1 + .4], far = [c.v - 3.6, d.v + 3.6], [p0, p1] = near.map((v, k) => v + (far[k] - v) * f);
    if (s0 < 0) {
      const { v, front, back: rear } = s.bed;
      k.prism([[u, v], [lid, v], [lid, far[1]], [u, near[1]]], foot, at => at === u ? front : rear, concrete, { top: planting, sides: [2] });
      k.panel([u, near[0]], [end, p0], foot, front, concrete);
      // The headwall runs on to the higher ground beside the west track.
      k.box(u - .5, u + .5, v, v0, foot, t + 6.4, pale, { sides: [3] });
      // The hedge is evergreen, so it keeps its colour.
      if (high) k.prism([[-271.4, v + .5], [-269.8, v + .5], [-269.8, v1], [-271.4, v1]], front - .2, front + 1.5, '#4c5c38');
    } else {
      const top = t + 6.3;
      k.prism([[u, near[0]], [lid, far[0]], [lid, far[1]], [u, near[1]]], foot, top, concrete, { sides: [0, 2] });
      // Its far end closes above the trains. The tower hides the rest, but
      // for a strip beside it.
      k.panel([lid, far[0]], [lid, far[1]], t + 4.9, top, concrete);
      k.panel([lid, d.v + 1.8], [lid, far[1]], foot, t + 4.9, concrete);
    }
    k.panel([end, p0], [end, p1], foot, (s0 < 0 ? s.bed.front : t + 6.3) - .15, mouthDark);
  }
}

/** Masses only, for cameras past 800 m. The faces that glow use the near
 * form's paint. Glass gains are lower where the pane here is taller. The
 * platform is nearly as bright as the near pools at their peak, because it
 * stands for the lamps and the lit vault too. Both were set by matching the
 * two forms in City at 850 m, so the swap keeps the lights on. */
export function drawFar(face: Face, id: SiteId, rail: RailSection, high: boolean) {
  const frame = frames[id], k = kit(face, frame);
  if (id === 'lenox') {
    const s = sites.lenox;
    const p = s.plaza, paving = '#cfc8ba';
    k.box(p.u0, p.u1, -p.v, p.v, s.lower - .5, p.top, concrete, { top: paving });
    // Keep one face per lamp, using it for the pool where the light lands.
    // Match the coarse plaza paint by day and fade toward its centre at night.
    const w = high ? 5 : 9, pool = -4.8;
    for (const u of lenoxLamps(high)) {
      k.sheet(u - w, Math.min(u + w, p.u1), -9.6, 0, p.top + .025, paving, [pool, pool, 0, 0]);
    }
    k.box(s.roof.u0, s.roof.u1, s.roof.v0, s.roof.v1, s.lower - .5, s.roof.top, concrete, { top: brown });
    for (const [i, c] of s.crowns.entries()) {
      k.box(c.u0, c.u1, c.v0, c.v1, c.base - (i ? .5 : 6.4), c.eave, concrete, { top: false });
      // Long axis across the tracks at the southwest hall, along them at the other.
      if (i) k.vault('u', c.u0, c.u1, (c.v0 + c.v1) / 2, (c.v1 - c.v0) / 2, c.top - c.eave, c.eave, 4, '#4a5f69', { ends: dark, gain: 5 });
      else k.vault('v', c.v0, c.v1, (c.u0 + c.u1) / 2, (c.u1 - c.u0) / 2, c.top - c.eave, c.eave, 4, '#4a5f69', { ends: dark, gain: 5 });
    }
    // The street doors, under the southwest hall.
    const door = s.crowns[0];
    k.panel([door.u0 + 1, door.v0 - .05], [door.u1 - 1, door.v0 - .05], s.street, s.street + 2.7, '#d9b98a', 14);
    return;
  }
  const s = sites.buckhead, locate = railLocator('RED', rail, frame);
  const at = (u: number) => { const [a, b] = locate(u); return (a.head + b.head) / 2; };
  const line = (p: number, q: number, rise: number) => {
    const a = at(p), b = at(q);
    return (u: number) => a + (b - a) * (u - p) / (q - p) + rise;
  };
  k.sheet(-s.half, -9.5, -3.9, 3.9, line(-s.half, -9.5, 1.12), '#d7c0ad', .82);
  const { trench: t, hall: h } = s;
  for (const side of [-1, 1])
    k.prism([[t.u0, side * t.v], [t.u1, side * t.v], [t.u1, side * (t.v + .4)], [t.u0, side * (t.v + .4)]],
      line(t.u0, t.u1, -.3), line(t.u0, t.u1, t.wall), concrete, { sides: [0, 2] });
  // One shed roof, rising south. The open storey below stays clear of the rails.
  const roof = (u: number) => h.roof[0] + (h.roof[1] - h.roof[0]) * (u - h.u0) / (h.u1 - h.u0);
  k.box(h.u0, h.u1, -h.v, h.v, s.walkDeck - .9, roof, glass, { top: false, gain: 4 });
  k.box(h.u0, h.u1, -h.v, h.v, s.walkDeck - .9, roof, glass, { top: metal, under: true, sides: [] });
  for (const { a, b, roof: top } of s.walks) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = -(b[1] - a[1]) / l * 2.3, q = (b[0] - a[0]) / l * 2.3;
    const ring: [number, number][] = [[a[0] + p, a[1] + q], [b[0] + p, b[1] + q], [b[0] - p, b[1] - q], [a[0] - p, a[1] - q]];
    k.prism(ring, s.walkDeck - .6, top, glass, { top: false, sides: [0, 1, 2], gain: 3.7 });
    k.prism(ring, s.walkDeck - .6, top, glass, { top: metal, under: true, sides: [] });
  }
  for (const [i, c] of s.covers.entries()) {
    const base = i ? line(c.u0, c.u1, soffit + .3) : c.roof - .3;
    k.box(c.u0, c.u1, -c.v, c.v, base, c.roof, concrete, { top: brown, sides: i === 0 ? [0, 1, 2, 3] : [0, 2, i === 1 ? 3 : 1], under: i === 0 });
  }
  for (const p of s.pyramids) k.pyramid(p.u, 0, p.half, s.covers[p.cover].roof, p.band, p.rise, metal, '#d9cfae');
}

/** Ground to hold below each hard surface. Applying these to the packed
 * strip leaves needs a strip bake. */
export function stationYields(id: SiteId, rail: RailSection): GroundYield[] {
  const frame = frames[id], locate = railLocator(sites[id].route, rail, frame), out: GroundYield[] = [];
  const beds = (u0: number, u1: number, v: number, step = 20) => {
    for (let u = u0; u < u1; u += step) {
      const end = Math.min(u1, u + step), bed = (at: number) => Math.min(...locate(at).map(p => p.bed));
      const a = bed(u), b = bed(end);
      out.push(strip(frame, u, end, -v, v, at => a + (b - a) * (at - u) / (end - u) - .13));
    }
  };
  if (id === 'buckhead') beds(-125, 177, sites.buckhead.trench.v + .4);
  else {
    const s = sites.lenox;
    // Surface structures, then the two mouths. The bore between keeps its cover.
    const hold = (u0: number, u1: number, v0: number, v1: number, floor: number) => out.push(strip(frame, u0, u1, v0, v1, () => floor));
    // The plaza stands on columns over the open bus level.
    hold(s.plaza.u0, s.plaza.u1, -s.plaza.v, s.plaza.v, s.lower);
    hold(s.roof.u0, s.roof.u1, s.roof.v0, s.roof.v1, s.roof.top - .3);
    // Entrance hall and portico at the street, then the covered walk and
    // the northeast vault.
    hold(-132, -97, -23, 13, s.street - .02);
    hold(s.plaza.u1, 112, -8.7, -4.5, s.plaza.top - 1.1);
    hold(92, 121, -8.4, 9, s.crowns[1].eave - .3);
    // At each mouth the ground follows the bed to a metre past the dark face,
    // .2 below it like the open track outside (UNDER in tile_ground.py).
    for (const u of s.portals) {
      const s0 = Math.sign(u), p = u - s0 * (s.mouth + 1), q = u + s0 * 2, tracks = locate(u);
      const bed = (at: number) => Math.min(...locate(at).map(r => r.bed)), a = bed(p), b = bed(q);
      out.push(strip(frame, Math.min(p, q), Math.max(p, q), tracks[0].v - 3.2, tracks[1].v + 3.2, at => a + (b - a) * (at - p) / (q - p) - .2));
    }
  }
  return out;
}

/** The entry point for the North Line batch, and for the Lab. */
export function drawStation(face: Face, id: SiteId, rail: RailSection, form: 'near' | 'far', high: boolean) {
  if (form === 'far') drawFar(face, id, rail, high);
  else (id === 'buckhead' ? drawBuckhead : drawLenox)(face, rail, high);
}
