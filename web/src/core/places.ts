/**
 * "Where am I looking?": the City of Atlanta neighbourhood under a point, for the status card.
 * Loads `/data/ga/neighborhoods.json` (pipeline/scripts/neighborhoods.py) lazily. Outside the
 * city it falls back to "Metro Atlanta" near the city and "Georgia" beyond.
 */

import piedmont from './piedmont-places.json';
import { ReadWatch } from './read-watch';

type Ring = number[][];
interface Place {
  name: string;
  polys: Ring[][]; // polygons → rings (first is the outer ring)
  bbox: [number, number, number, number]; // minLon, minLat, maxLon, maxLat
}

let places: Place[] | null = null;
let loading: Promise<void> | null = null;

/** One read shared by the card and every City section. If it fails or stalls, the callers waiting on
 * it go on without outlines, and the next caller reads the file again. */
export function loadPlaces(url = '/data/ga/neighborhoods.json'): Promise<void> {
  loading ??= new ReadWatch().read(url, (r) => (r.ok ? r.json() : { features: [] }))
    .then((fc: { features: { properties: { name: string }; geometry: { type: string; coordinates: unknown } }[] }) => {
      places = fc.features.map((f) => {
        const polys = (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]) as Ring[][];
        const bbox: Place['bbox'] = [Infinity, Infinity, -Infinity, -Infinity];
        for (const poly of polys)
          for (const [x, y] of poly[0]) {
            bbox[0] = Math.min(bbox[0], x);
            bbox[1] = Math.min(bbox[1], y);
            bbox[2] = Math.max(bbox[2], x);
            bbox[3] = Math.max(bbox[3], y);
          }
        return { name: f.properties.name, polys, bbox };
      });
    })
    .catch(() => {
      places = [];
      loading = null;
    });
  return loading;
}

function inRing(x: number, y: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function contains(x: number, y: number, polys: Ring[][]) {
  return polys.some(poly => inRing(x, y, poly[0]) && !poly.slice(1).some(hole => inRing(x, y, hole)));
}

const DOWNTOWN = { lon: -84.39, lat: 33.755 };

/** The neighbourhood containing a point. Out-of-area shares link back to the root. */
export function neighborhoodAt(lon: number, lat: number): string | null {
  if (!places) return null;
  for (const p of places) {
    if (lon < p.bbox[0] || lon > p.bbox[2] || lat < p.bbox[1] || lat > p.bbox[3]) continue;
    if (contains(lon, lat, p.polys)) return p.name;
  }
  return null;
}

export function placeAt(lon: number, lat: number): string | null {
  if (!places) return null;
  const name = neighborhoodAt(lon, lat);
  if (name) return name;
  const km = Math.hypot((lon - DOWNTOWN.lon) * 92.6, (lat - DOWNTOWN.lat) * 111.2);
  return km < 45 ? 'Metro Atlanta' : 'Georgia';
}

// Only the card uses park names. Search, sharing and Ansley building selection
// still use neighbourhoods. The outlines are clipped to six square-board rows
// in Five Points metres (see places.test.ts).
const parkAreas = Object.entries(piedmont);
const origin = { lon: -84.3916, lat: 33.7539 };

// Frame the repair shop and adjoining storage tracks from the Armour Yard survey.
export const ARMOUR_YARD = {
  name: 'Armour Yard',
  detail: 'MARTA rail maintenance facility',
  lon: -84.36954,
  lat: 33.81406,
};

export function cardPlaceAt(lon: number, lat: number) {
  const [x, z] = lonLatToScene(origin, lon, lat);
  // Approximate footprint along the shop roads and storage fan.
  const along = (x - 1863) * .9883464 + (z + 6691) * .1522215;
  const across = -(x - 1863) * .1522215 + (z + 6691) * .9883464;
  if (along >= -170 && along <= 370 && across >= -80 && across <= 80) return ARMOUR_YARD.name;
  if (x >= 1174 && x <= 2205 && z >= -4707 && z <= -3109) {
    for (const [name, polys] of parkAreas) if (contains(x, z, polys)) return name;
  }
  return placeAt(lon, lat);
}

// Scene metres (x east, z −north) ↔ lon/lat around an origin, matching core/scene-data.ts.
const R = 6_371_008.8;
const DEG = Math.PI / 180;
export function sceneToLonLat(origin: { lon: number; lat: number }, x: number, z: number): [number, number] {
  const k = Math.cos(origin.lat * DEG);
  return [origin.lon + x / (DEG * R * k), origin.lat - z / (DEG * R)];
}
export function lonLatToScene(origin: { lon: number; lat: number }, lon: number, lat: number): [number, number] {
  const k = Math.cos(origin.lat * DEG);
  return [(lon - origin.lon) * DEG * R * k, -(lat - origin.lat) * DEG * R];
}

/** Locally indexed neighbourhoods, centred on their map extent. */
export function findPlaces(text: string) {
  const query = text.trim().toLowerCase();
  return (places ?? []).filter(p => p.name.toLowerCase().includes(query)).slice(0, 8).map(p => ({
    name: p.name,
    lon: (p.bbox[0] + p.bbox[2]) / 2,
    lat: (p.bbox[1] + p.bbox[3]) / 2,
  }));
}
