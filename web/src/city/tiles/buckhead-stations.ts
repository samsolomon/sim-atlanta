import type { GroundYield } from '../../terrain/surface';
import type { StationLevel } from '../ghost-stations';
import type { Face } from './lindbergh';
import { datum, island, kit, railLocator, soffit, stationFrame, strip, type RailSection } from './station-kit';

// Buckhead (Red) and Lenox (Gold). City does not import this file yet.
// The track owner calls drawStations from the North Line batch once the
// rails exist. Heights are scene y, NAVD88 less 323.8 m. Rail heights
// always come from the track. The rest are USGS lidar medians (B2 for
// Buckhead, B3 2018 for Lenox) unless marked estimated.
const y = (navd88: number) => navd88 - datum;

export const sites = {
  buckhead: {
    route: 'RED', name: 'Buckhead', half: 80, stops: ['908639', '908718'],
    centre: [2138.2, -10586.4] as const, bearing: 154.5, // u south, v west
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
  },
  lenox: {
    route: 'GOLD', name: 'Lenox', half: 87, stops: ['906827', '908717'],
    centre: [3143, -10205] as const, bearing: 58.4, // u northeast, v southeast
    plaza: { u0: -70, u1: 28, v: 19, top: y(289.55) },
    lower: y(283.1), // bus level beside the plaza
    street: y(289.4), // East Paces Ferry Road
    roof: { u0: -185, u1: -128, v0: -11, v1: 14, top: y(288.05) },
    crowns: [
      { u0: -123, u1: -110, v0: -20, v1: 11, base: y(289), eave: y(295), top: y(301.7) },
      { u0: 92, u1: 112, v0: -4, v1: 9, base: y(284.8), eave: y(290), top: y(297.9) },
    ],
    portals: [-273, 243] as const,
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

/** Masses only, for cameras past 800 m. */
export function drawFar(face: Face, id: SiteId, rail: RailSection) {
  const frame = frames[id], k = kit(face, frame), concrete = '#b7b2a5', metal = '#6f7d8b', brown = '#7d6f62', glass = '#5d7480';
  if (id === 'lenox') {
    const s = sites.lenox;
    k.box(s.plaza.u0, s.plaza.u1, -s.plaza.v, s.plaza.v, s.lower - .5, s.plaza.top, concrete, { top: '#cfc8ba' });
    k.box(s.roof.u0, s.roof.u1, s.roof.v0, s.roof.v1, s.lower - .5, s.roof.top, concrete, { top: brown });
    for (const [i, c] of s.crowns.entries()) {
      k.box(c.u0, c.u1, c.v0, c.v1, c.base - (i ? .5 : 6.4), c.eave, concrete, { top: false });
      // Long axis across the tracks at the southwest hall, along them at the other.
      if (i) k.vault('u', c.u0, c.u1, (c.v0 + c.v1) / 2, (c.v1 - c.v0) / 2, c.top - c.eave, c.eave, 4, '#4a5f69', { ends: glass });
      else k.vault('v', c.v0, c.v1, (c.u0 + c.u1) / 2, (c.u1 - c.u0) / 2, c.top - c.eave, c.eave, 4, '#4a5f69', { ends: glass });
    }
    return;
  }
  const s = sites.buckhead, locate = railLocator('RED', rail, frame);
  const at = (u: number) => { const [a, b] = locate(u); return (a.head + b.head) / 2; };
  const line = (p: number, q: number, rise: number) => {
    const a = at(p), b = at(q);
    return (u: number) => a + (b - a) * (u - p) / (q - p) + rise;
  };
  k.sheet(-s.half, -9.5, -3.9, 3.9, line(-s.half, -9.5, 1.12), '#c9b0a2');
  const { trench: t, hall: h } = s;
  for (const side of [-1, 1])
    k.prism([[t.u0, side * t.v], [t.u1, side * t.v], [t.u1, side * (t.v + .4)], [t.u0, side * (t.v + .4)]],
      line(t.u0, t.u1, -.3), line(t.u0, t.u1, t.wall), concrete, { sides: [0, 2] });
  // One shed roof, rising south. The open storey below stays clear of the rails.
  const roof = (u: number) => h.roof[0] + (h.roof[1] - h.roof[0]) * (u - h.u0) / (h.u1 - h.u0);
  k.box(h.u0, h.u1, -h.v, h.v, s.walkDeck - .9, u => roof(u), glass, { top: metal, under: true });
  for (const { a, b, roof: top } of s.walks) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = -(b[1] - a[1]) / l * 2.3, q = (b[0] - a[0]) / l * 2.3;
    k.prism([[a[0] + p, a[1] + q], [b[0] + p, b[1] + q], [b[0] - p, b[1] - q], [a[0] - p, a[1] - q]],
      s.walkDeck - .6, top, glass, { top: metal, under: true, sides: [0, 1, 2] });
  }
  for (const [i, c] of s.covers.entries()) {
    const base = i ? line(c.u0, c.u1, soffit + .3) : c.roof - .3;
    k.box(c.u0, c.u1, -c.v, c.v, base, c.roof, concrete, { top: i === 2 ? metal : brown, sides: i === 0 ? [0, 1, 2, 3] : [0, 2, i === 1 ? 3 : 1], under: i === 0 });
  }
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
    // Only the surface structures. The bored section keeps its cover.
    out.push(strip(frame, s.plaza.u0, s.plaza.u1, -s.plaza.v, s.plaza.v, () => s.plaza.top - .3));
    out.push(strip(frame, s.roof.u0, s.roof.u1, s.roof.v0, s.roof.v1, () => s.roof.top - .3));
  }
  return out;
}

/** The entry point for the North Line batch. The near form holds only the
 * parts agreed in both the Lab model and the survey for now. */
export function drawStation(face: Face, id: SiteId, rail: RailSection, form: 'near' | 'far', high: boolean) {
  if (form === 'far') drawFar(face, id, rail);
  else if (id === 'buckhead') drawPlatform(face, id, rail, high);
}
