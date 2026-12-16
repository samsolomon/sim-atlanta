// The 2D Map's two train styles: live solid, timetable outlined in the service colour.
import type { Map as MlMap } from 'maplibre-gl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Route, TrainState } from '../model/types';
import { MODE_COLOR } from './layers';
import { addTrainLayer, trainFeatures } from './trains';

type Layer = { id: string; filter?: unknown; layout?: Record<string, unknown>; paint?: Record<string, unknown> };

/** Runs addTrainLayer against a recording map and canvas (node has neither). */
function added() {
  const images = new Map<string, { strokes: string[]; sdf: boolean }>();
  const layers: Layer[] = [];
  vi.stubGlobal('document', {
    createElement: () => {
      const strokes: string[] = [];
      const g = new Proxy({ strokeStyle: '' } as Record<string, unknown>, {
        get: (t, k: string) => k === 'stroke' ? () => strokes.push(t.strokeStyle as string)
          : k === 'getImageData' ? () => ({ strokes })
          : k in t ? t[k] : () => {},
      });
      return { width: 0, height: 0, getContext: () => g };
    },
  });
  addTrainLayer({
    addImage: (name: string, data: { strokes: string[] }, o: { sdf?: boolean }) => images.set(name, { strokes: data.strokes, sdf: !!o.sdf }),
    addSource: () => {},
    addLayer: (l: Layer) => layers.push(l),
  } as unknown as MlMap);
  return { images, layers };
}

afterEach(() => vi.unstubAllGlobals());

describe('2D Map trains', () => {
  it('draws timetable trains as a full-colour outline in each service colour', () => {
    const { images, layers } = added();
    const timetable = layers.find((l) => l.id === 'trains-timetable')!;
    expect(timetable.filter).toEqual(['!', ['get', 'live']]);
    expect(timetable.layout!['icon-image']).toEqual(['concat', 'train-timetable-', ['get', 'color']]);
    for (const mode of ['heavy_rail', 'streetcar', 'intercity', 'freight'] as const) {
      const image = images.get(`train-timetable-${MODE_COLOR[mode]}`)!;
      expect(image.sdf).toBe(false);
      expect(image.strokes).toEqual(['#fff', MODE_COLOR[mode]]); // casing, then the rim
    }
  });

  it('keeps live trains as the solid tinted mask, above the timetable ones', () => {
    const { layers } = added();
    const ids = layers.map((l) => l.id);
    expect(ids.indexOf('trains')).toBeGreaterThan(ids.indexOf('trains-timetable'));
    const live = layers.find((l) => l.id === 'trains')!;
    expect(live.filter).toEqual(['get', 'live']);
    expect(live.layout!['icon-image']).toBe('train');
    expect(live.paint!['icon-color']).toEqual(['get', 'color']);
  });

  it('colours features by service, never by the operator’s line colour', () => {
    const route = { id: 'marta:route:RED', mode: 'heavy_rail', color: '#ce242b' } as Route;
    const train = { id: 't', routeId: route.id, heading: 0, lat: 33.7, lon: -84.4, lengthM: { value: 140 }, s: { tier: 'scheduled' } } as unknown as TrainState;
    const p = trainFeatures([train], new Map([[route.id, route]])).features[0].properties!;
    expect(p.color).toBe(MODE_COLOR.heavy_rail);
    expect(p.live).toBe(false);
  });
});
