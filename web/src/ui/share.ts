/**
 * Share links (A2c step 5). Live links carry no time, so they open at the viewer's present;
 * frozen links carry t=…&speed=0. City links carry the camera as `cam` (core/camera.ts), Map
 * links carry MapLibre's own #zoom/lat/lon/bearing hash.
 */
import cameras from './share-cameras.json';
import { neighborhoodAt } from '../core/places';

export type ShareView = (
  | { view: 'city'; cam: string }
  | { view: 'map'; hash: string }
  /** `params`: the Lab entry's control state (load, paint, scheme…), carried as query keys. */
  | { view: 'models'; model: string; params?: Record<string, string> }
) & { selection?: { kind: string; id: string } };

/** Query keys a shared link keeps from the current page; everything else (dev tools, follow) drops. */
const KEEP = ['board', 'site'];

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Bare east place pages use the camera in their preview. Explicit poses always win. */
export function eastShareCamera(path: string): string | null {
  const id = /^\/s\/([^/]+)\/?$/.exec(path)?.[1];
  if (!id) return null;
  return Object.entries(cameras.neighborhoods).find(([name, cam]) =>
    Number(cam.split(',')[0]) > cameras.barePlaceMinX && slug(name) === id)?.[1] ?? null;
}

export function sharePlace(target: ShareView, center: [number, number] | null) {
  const staged = target.view === 'city' && cameras.views.find(v => v.cam === target.cam);
  if (staged) return { path: '/s/view-' + staged.id + '/', title: staged.name + ' · Sim Atlanta' };
  const name = center && target.view !== 'models' && neighborhoodAt(...center);
  return name ? { path: '/s/' + slug(name) + '/', title: name + ' · Sim Atlanta' }
    : { path: '/', title: 'Sim Atlanta' };
}

export function shareUrl(page: string, target: ShareView, mode: 'live' | 'freeze', at: Date, path = '/', season: string | null = null): string {
  const from = new URL(page);
  const u = new URL(from.origin + path);
  for (const k of KEEP) {
    const v = from.searchParams.get(k);
    if (v != null) u.searchParams.set(k, v);
  }
  if (target.selection) u.searchParams.set(target.selection.kind, target.selection.id);
  u.searchParams.set('view', target.view);
  if (target.view === 'city') u.searchParams.set('cam', target.cam);
  // A chosen season travels with a City link; Auto adds nothing.
  if (target.view === 'city' && season) u.searchParams.set('season', season);
  // A model link names the model; there is no clock to freeze in Models.
  if (target.view === 'models') {
    u.searchParams.set('model', target.model);
    for (const [k, v] of Object.entries(target.params ?? {})) u.searchParams.set(k, v);
  }
  else if (mode === 'freeze') {
    u.searchParams.set('t', at.toISOString().replace(/\.\d{3}Z$/, 'Z'));
    u.searchParams.set('speed', '0');
  }
  return u.toString().replace(/%2C/g, ',').replace(/%3A/g, ':') + (target.view === 'map' ? target.hash : '');
}
