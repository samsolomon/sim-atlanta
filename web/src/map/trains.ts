import type { Map as MlMap } from 'maplibre-gl';
import type { Route, TrainState } from '../model/types';
import { MODE_COLOR, modeColor } from './layers';

const FALLBACK_COLOR = '#333';
const W = 24;
const H = 64; // drawn pointing "north" (up); icon-rotate turns it to the heading

/** The "train" capsule with a pointed nose, in a W × H box. */
function capsule(g: CanvasRenderingContext2D) {
  const r = 7;
  g.beginPath();
  g.moveTo(W / 2, 1); // nose
  g.quadraticCurveTo(W - 2, 6, W - 2, 16);
  g.lineTo(W - 2, H - r - 2);
  g.quadraticCurveTo(W - 2, H - 2, W - 2 - r, H - 2);
  g.lineTo(2 + r, H - 2);
  g.quadraticCurveTo(2, H - 2, 2, H - r - 2);
  g.lineTo(2, 16);
  g.quadraticCurveTo(2, 6, W / 2, 1);
  g.closePath();
}

/** The live train: a solid SDF mask, tinted per route. */
function trainImage(): ImageData {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  capsule(g);
  g.fill();
  return g.getImageData(0, 0, W, H);
}

/**
 * The timetable train: a white body with a thick rim in its service colour, so it reads as not
 * live beside the solid live capsule. A full-colour image, because `icon-halo` draws nothing
 * around the mask above (it is not a distance field). A thin white casing keeps the rim apart
 * from a line of the same colour.
 */
function timetableImage(color: string): ImageData {
  const pad = 2;
  const scale = 2;
  const c = document.createElement('canvas');
  c.width = (W + 2 * pad) * scale;
  c.height = (H + 2 * pad) * scale;
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  g.translate(pad, pad);
  g.lineJoin = 'round';
  capsule(g);
  g.lineWidth = 2 * pad; // half falls outside the shape: the casing
  g.strokeStyle = '#fff';
  g.stroke();
  g.fillStyle = '#fff';
  g.fill();
  g.clip(); // the rim's outer half is clipped away, leaving 5 units inside
  g.lineWidth = 10;
  g.strokeStyle = color;
  g.stroke();
  return g.getImageData(0, 0, c.width, c.height);
}

const timetableIcon = (color: string) => `train-timetable-${color}`;

export function addTrainLayer(map: MlMap) {
  map.addImage('train', trainImage(), { sdf: true, pixelRatio: 2 });
  for (const color of new Set([...Object.values(MODE_COLOR), FALLBACK_COLOR])) {
    map.addImage(timetableIcon(color), timetableImage(color), { pixelRatio: 4 }); // drawn at 2×
  }
  map.addSource('trains', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  // Icon is 32 px tall at size 1 (64 px / pixelRatio 2). At zoom 16 in Atlanta ~2 m/px,
  // so a 140 m MARTA train is ~70 px: size ≈ 2.2 × (length/140). Below that, a readable minimum.
  const ls = ['get', 'ls'];
  // Soft shadow so trains lift off a line drawn in the same colour.
  map.addLayer({
    id: 'trains-shadow',
    type: 'circle',
    source: 'trains',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 6, 13, 12, 16, 22] as unknown as number,
      'circle-color': '#1d232b',
      'circle-opacity': 0.22,
      'circle-blur': 1,
    },
  });
  // Live trains are solid; timetable trains (scheduled or inferred) are outlined. Two layers,
  // because MapLibre cannot mix SDF and full-colour icons in one. Live draws on top.
  const layout = {
    'icon-rotate': ['get', 'heading'] as unknown as number,
    'icon-rotation-alignment': 'map' as const,
    'icon-pitch-alignment': 'map' as const,
    'icon-allow-overlap': true,
    'icon-ignore-placement': true,
    'icon-size': [
      'interpolate', ['exponential', 2], ['zoom'],
      8, 0.7,
      13, 1.25,
      16, ['max', 1.25, ['*', 2.2, ls]],
      19, ['*', 17.6, ls],
    ] as unknown as number,
  };
  map.addLayer({
    id: 'trains-timetable',
    type: 'symbol',
    source: 'trains',
    filter: ['!', ['get', 'live']],
    layout: { ...layout, 'icon-image': ['concat', timetableIcon(''), ['get', 'color']] as unknown as string },
  });
  map.addLayer({
    id: 'trains',
    type: 'symbol',
    source: 'trains',
    filter: ['get', 'live'],
    layout: { ...layout, 'icon-image': 'train' },
    paint: {
      'icon-color': ['get', 'color'] as unknown as string,
      'icon-halo-color': '#ffffff',
      'icon-halo-width': 2.2,
    },
  });
}

export function trainFeatures(trains: TrainState[], routes: Map<string, Route>): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: trains.map((t) => {
      const r = routes.get(t.routeId);
      return {
        type: 'Feature',
        id: undefined,
        properties: {
          id: t.id,
          routeId: t.routeId,
          heading: t.heading,
          color: r ? modeColor(r) : FALLBACK_COLOR,
          live: t.s.tier === 'live',
          ls: t.lengthM.value / 140,
        },
        geometry: { type: 'Point', coordinates: [t.lon, t.lat] },
      };
    }),
  };
}
