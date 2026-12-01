import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, PerspectiveCamera } from 'three';
import { StreamCity, type StreamHost } from './stream-city';

const r16 = { minX: -1000, maxX: 1800, minZ: -6500, maxZ: -5700 };
const station = { minX: -1000, maxX: 1800, minZ: -5700, maxZ: -4900 };

function host(o: { camZ: number; camY?: number; fogFar: number; wanted?: boolean; baseMB?: number }) {
  const area = new Group();
  area.add(new Mesh(new BoxGeometry(1, 1, 1, 60, 60, 60)));
  const mounted = new Map([['r16', { group: area }], ['brookwood-station', { group: new Group() }]]);
  const camera = new PerspectiveCamera(22, 1.6);
  camera.position.set(400, o.camY ?? 1000, o.camZ);
  const unmounts: [string, boolean][] = [];
  const h: StreamHost = {
    boards: [{ id: 'brookwood-station', bounds: station, floor: 'far', pinned: true }, { id: 'r16', bounds: r16, floor: 'white' }],
    mounted: () => mounted, camera, fogFar: () => o.fogFar, inShadow: () => false,
    needed: () => false, wanted: () => !!o.wanted,
    // A scene that leaves no room: any mounted board puts City over budget.
    sceneGeometryMB: () => (o.baseMB ?? 1000) + (mounted.has('r16') ? 1 : 0),
    unmount: (id, inView) => { unmounts.push([id, inView]); mounted.delete(id); },
    low: true,
  };
  return { h, unmounts, mounted };
}

describe('StreamCity', () => {
  it('unmounts an unwanted R16 past the fog once over budget and past the dwell', () => {
    const { h, unmounts } = host({ camZ: 0, fogFar: 1000 });
    const s = new StreamCity(h);
    s.tick(0); s.tick(3000);
    expect(unmounts).toEqual([]);
    s.tick(6000);
    expect(unmounts).toEqual([['r16', false]]);
    expect(s.residency.tier('r16')).toBe('full'); // until City confirms (next tick sees it gone)
    s.tick(7000);
    expect(s.residency.tier('r16')).toBe('white');
  });

  it('keeps R16 while wanted, and while under budget', () => {
    const wanted = host({ camZ: 0, fogFar: 1000, wanted: true });
    const a = new StreamCity(wanted.h);
    for (const t of [0, 6000, 12000]) a.tick(t);
    expect(wanted.unmounts).toEqual([]);
    const roomy = host({ camZ: 0, fogFar: 1000, baseMB: 0 });
    const b = new StreamCity(roomy.h);
    for (const t of [0, 6000, 12000]) b.tick(t);
    expect(roomy.unmounts).toEqual([]);
  });

  it('unmounts in view only past 5 km, with the dissolve (D5)', () => {
    // Inside the fog, 5.7 km from R16's box: allowed, and flagged in view.
    const far = host({ camZ: 0, camY: 10, fogFar: 20000 });
    const a = new StreamCity(far.h);
    a.tick(0); a.tick(6000);
    expect(far.unmounts).toEqual([['r16', true]]);
    // Inside the fog, 1.7 km away: kept.
    const near = host({ camZ: -4000, camY: 10, fogFar: 20000 });
    const b = new StreamCity(near.h);
    b.tick(0); b.tick(6000);
    expect(near.unmounts).toEqual([]);
  });
});

describe('StreamCity leaving', () => {
  it('retries a board whose unmount never completed (a far-form fade took the dissolve)', () => {
    const { h, unmounts, mounted } = host({ camZ: 0, camY: 10, fogFar: 20000 });
    const area = mounted.get('r16')!;
    h.unmount = (id, inView) => { unmounts.push([id, inView]); }; // never completes
    const s = new StreamCity(h);
    s.tick(0); s.tick(6000);
    expect(unmounts.length).toBe(1);
    s.tick(7000); s.tick(8000);
    expect(unmounts.length).toBe(1); // leaving: not asked again
    s.tick(9500);
    expect(unmounts.length).toBe(2); // retried once leaveMs passed (the dwell had already run)
    expect(mounted.get('r16')).toBe(area);
  });
});
