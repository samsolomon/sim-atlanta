import { yieldPlanes } from '../../terrain/surface-build';
import { readFileSync } from 'node:fs';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { CAR_FLOOR, CAR_WIDTH } from '../../vignette/cq400';
import { berth, drawPlatform, drawStation, frames, lenoxGhost, mouthDark, sites, stationYields, type SiteId } from './buckhead-stations';
import { batchNormals, collect, datum, lip, railLocator, stationForm } from './station-kit';
import { rails } from './station-rails.fixture';

const ids: SiteId[] = ['buckhead', 'lenox'];

it('keeps a 130 mm gap to both tracks and sits on the train floor', () => {
  for (const id of ids) for (const high of [false, true]) for (const lift of [0, 3.5]) {
    const rail = rails(lift), locate = railLocator(sites[id].route, rail, frames[id]);
    const { position } = collect(face => drawPlatform(face, id, rail, high));
    let edges = 0;
    for (let i = 0; i < position.length; i += 3) {
      const [u, v] = frames[id].local(position[i], position[i + 2]), [a, b] = locate(u);
      const top = (a.head + b.head) / 2 + CAR_FLOOR;
      // Pool cuts lie on the platform's own chords, so between samples they
      // show its true sag: up to 4.3 mm sideways and .13 mm in height.
      expect(v - a.v).toBeGreaterThanOrEqual(lip - 5e-3);
      expect(b.v - v).toBeGreaterThanOrEqual(lip - 5e-3);
      if (Math.abs(position[i + 1] - top) < 1e-3 && Math.min(v - a.v, b.v - v) < lip + 5e-3) edges++;
      else expect(position[i + 1]).toBeLessThan(top + 1e-3);
    }
    expect(edges).toBeGreaterThan(30);
  }
});

it('keeps chords within 4 cm, under a third of the boarding gap, between cuts', () => {
  for (const id of ids) {
    const locate = railLocator(sites[id].route, rails(), frames[id]);
    for (let u = -sites[id].half; u < sites[id].half; u += 10) {
      const [p, m, q] = [u, u + 5, u + 10].map(at => locate(Math.min(at, sites[id].half)));
      if (u + 10 > sites[id].half) continue;
      for (const i of [0, 1]) expect(Math.abs((p[i].v + q[i].v) / 2 - m[i].v)).toBeLessThan(.04);
    }
  }
});

it('stops six cars on the island, away from the timetable points', () => {
  const stops = { buckhead: [2208, -10457], lenox: [3084, -10173] } as const;
  for (const id of ids) {
    const b = berth(id);
    expect(b.trainHalf).toBeCloseTo(70.95);
    expect(b.spare).toBeGreaterThan(9);
    const [x, z] = stops[id], [u] = frames[id].local(x, z);
    expect(Math.abs(u)).toBeGreaterThan(60);
  }
  expect(() => berth('buckhead', 7)).toThrow(/Short/);
});

it('leaves every form clear of every train at both stations', () => {
  const rail = rails();
  for (const id of ids) for (const [form, high] of [['far', false], ['near', false], ['near', true]] as const) {
    // Trains run through the dark at the back of a tunnel mouth, and nothing else.
    const { position, index } = collect(face => drawStation((...f) => { if (f[4] !== mouthDark) face(...f); }, id, rail, form, high)), locate = railLocator(sites[id].route, rail, frames[id]);
    const [u0, u1] = id === 'buckhead' ? [-119, 177] : [-277, 247];
    // The envelope along the station, one metre at a time.
    const tracks = Array.from({ length: u1 - u0 + 1 }, (_, i) => locate(u0 + i));
    for (let i = 0; i < index.length; i += 3) {
      const corners = [0, 1, 2].map(k => {
        const j = 3 * index[i + k];
        return [...frames[id].local(position[j], position[j + 2]), position[j + 1]];
      });
      const reach = Math.max(...corners.map(c => Math.hypot(...c.map((n, k) => n - corners[0][k]))));
      const n = Math.max(2, Math.min(60, Math.ceil(reach / 1.2)));
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) {
        const w = [a / n, b / n, 1 - (a + b) / n];
        const [u, v, h] = [0, 1, 2].map(k => corners.reduce((s, c, m) => s + w[m] * c[k], 0));
        for (const t of tracks[Math.round(u) - u0] ?? [])
          if (Math.abs(v - t.v) < CAR_WIDTH / 2 && h > t.head + .2 && h < t.head + 4.5)
            throw Error([id, form, high, u, v, h - t.head].map(x => typeof x === 'number' ? x.toFixed(2) : x).join());
      }
    }
  }
});

it('gives every face of both stations a batched normal square to its triangles', () => {
  for (const id of ids) for (const [form, high] of [['far', false], ['near', false], ['near', true]] as const) {
    const { position, index } = collect(face => drawStation(face, id, rails(), form, high)), normal = batchNormals(position);
    let bad = 0;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => new Vector3().fromArray(position, 3 * index[i + k]));
      const n = b.sub(a).cross(c.sub(a));
      // The second half of a pyramid slope has no area.
      if (n.length() < 1e-6) continue;
      if (n.normalize().dot(new Vector3().fromArray(normal, 3 * index[i])) < .99) bad++;
    }
    expect([id, form, high, bad]).toEqual([id, form, high, 0]);
  }
});

it('carries both walks at least 6 m over every lane of the highway', () => {
  // Look straight up from the road owner's measured treads, every metre along
  // GA 400 and across all three lanes each way, at the drawn station.
  const [head, ...rows] = readFileSync(new URL('../../../../pipeline/prototypes/ga400/median.csv', import.meta.url), 'utf8').trim().split(/\r?\n/).map(l => l.split(','));
  const road = rows.map(r => Object.fromEntries(head.map((k, i) => [k, Number(r[i])]))).filter(r => r.s >= 2350 && r.s <= 2500);
  expect(road.length).toBe(16);
  for (const [form, high] of [['near', false], ['near', true], ['far', false]] as const) {
    const { position, index } = collect(f => drawStation(f, 'buckhead', rails(), form, high));
    const shape = new BufferGeometry().setIndex(index).setAttribute('position', new Float32BufferAttribute(position, 3));
    const station = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide })), up = new Vector3(0, 1, 0);
    for (const side of ['sb', 'nb']) {
      let least = Infinity, under = 0;
      for (let i = 1; i < road.length; i++) for (let t = 0; t < 1; t += .1) for (let lane = -5.5; lane <= 5.5; lane += 1) {
        const at = (k: string) => road[i - 1][k] + (road[i][k] - road[i - 1][k]) * t, off = at(side + '_off') + lane;
        const eye = new Vector3(at('x') - at('tz') * off, at(side + '_y') - datum, at('z') + at('tx') * off);
        const hit = new Raycaster(eye, up).intersectObject(station)[0];
        if (hit) { under++; least = Math.min(least, hit.distance); }
      }
      // Each walk is about 5 m wide, so every lane passes under it.
      expect(under, `${form} ${side}`).toBeGreaterThan(40);
      // They clear it by 6.3 m or more. The rule is 4.9, but a lower walk is a mistake.
      expect(least, `${form} ${side}`).toBeGreaterThan(6);
    }
  }
});

it('prices both forms inside the sheets Sam approved', () => {
  const count = (id: SiteId, form: 'near' | 'far', high: boolean) => collect(f => drawStation(f, id, rails(), form, high));
  // Near on Low and High, then far. Buckhead's far form has the five pyramids
  // on their light bands, and Lenox's has its street doors.
  const caps = { buckhead: [1570, 3180, 154, 154], lenox: [776, 1662, 76, 80] };
  for (const id of ids) {
    const far = count(id, 'far', false).triangles, farHigh = count(id, 'far', true).triangles;
    const near = [false, true].map(high => count(id, 'near', high));
    console.log(id, 'far', far, '/', farHigh, 'near', near.map(n => n.triangles).join(' / '), 'vertices', near.map(n => n.colour.length).join(' / '));
    expect(far).toBeLessThanOrEqual(caps[id][2]);
    expect(farHigh).toBeLessThanOrEqual(caps[id][3]);
    near.forEach((n, i) => expect(n.triangles).toBeLessThanOrEqual(caps[id][i]));
  }
});

it('keeps the lights on past the swap, in paints the near form lights too', () => {
  for (const id of ids) for (const high of [false, true]) {
    const lit = (form: 'near' | 'far', high: boolean) => {
      const m = collect(f => drawStation(f, id, rails(), form, high));
      return m.lamps.map(l => ({
        colour: m.colour[l.first],
        u: Math.min(...[0, 1, 2, 3].map(k => frames[id].local(m.position[3 * (l.first + k)], m.position[3 * (l.first + k) + 2])[0])),
      }));
    };
    const far = lit('far', high), near = new Set([...lit('near', false), ...lit('near', true)].map(l => l.colour));
    // Two of its own: the coarse platform and plaza paving.
    for (const { colour } of far) expect([...near, '#d7c0ad', '#cfc8ba']).toContain(colour);
    const glow = (colour: string) => far.filter(l => l.colour === colour);
    if (id === 'buckhead') {
      expect(glow('#d9cfae').length).toBe(20);                    // four sides of five pyramids
      expect(glow('#d7c0ad').length).toBe(1);                     // the open platform
      expect(glow('#5d7480').length).toBe(10);                    // the hall and both walks
    } else {
      expect(['#4a5f69', '#33424a', '#d9b98a'].map(c => glow(c).length)).toEqual([8, 8, 1]);
      // One pool per lamp on this tier, starting just before the lamp.
      expect(glow('#cfc8ba').map(l => Math.round(l.u + (high ? 5 : 9)))).toEqual(high ? [-44, -28, -12, 4, 20] : [-44, -12, 20]);
    }
  }
});

it('keeps all five Buckhead pyramids, at one height, near and far', () => {
  const tips = (form: 'near' | 'far', high: boolean) => {
    const out = new Set<string>();
    drawStation((...f) => {
      const p = f.slice(0, 4) as [number, number, number][];
      // A slope repeats its tip.
      for (let i = 0; i < 4; i++) if (p[i][1] > 300.4 - datum && p[i].every((v, k) => v === p[(i + 1) % 4][k])) out.add(p[i].map(v => v.toFixed(2)).join());
    }, 'buckhead', rails(), form, high);
    return [...out].sort();
  };
  expect(tips('near', true).length).toBe(5);
  expect(tips('near', false)).toEqual(tips('near', true));
  expect(tips('far', false)).toEqual(tips('near', true));
});

it('moves with the rails and rejects a missing track', () => {
  const y = (lift: number) => collect(f => drawPlatform(f, 'buckhead', rails(lift), false)).position.filter((_, i) => i % 3 === 1);
  const [a, b] = [y(0), y(2)];
  a.forEach((h, i) => expect(b[i] - h).toBeCloseTo(2));
  expect(() => drawPlatform(() => {}, 'buckhead', () => { throw Error('Outside track'); }, false)).toThrow(/Outside/);
});

it('cuts ground to the bed at Buckhead and opens Lenox only at its mouths', () => {
  const rail = rails(), locate = railLocator('RED', rail, frames.buckhead);
  const cuts = stationYields('buckhead', rail);
  for (let u = -124; u < 177; u += 7) for (const v of [-9, 0, 9]) {
    const [x, , z] = frames.buckhead.at(u, v, 0), bed = Math.min(...locate(u).map(p => p.bed));
    const under = cuts.filter(c => {
      const us = c.ring.map(p => frames.buckhead.local(...p)[0]);
      return u >= Math.min(...us) && u <= Math.max(...us);
    });
    expect(under.length).toBeGreaterThan(0);
    for (const c of under) expect(bed - c.floor(x, z)).toBeCloseTo(.13, 1);
  }
  const lenox = stationYields('lenox', rail), gold = railLocator('GOLD', rail, frames.lenox), [sw, ne] = sites.lenox.portals;
  for (const c of lenox) {
    const [x, z] = c.ring[0], us = c.ring.map(p => frames.lenox.local(...p)[0]);
    if (Math.max(...us) < sw + 4 || Math.min(...us) > ne - 4) continue;
    // Remains above the roof of the tunnel envelope.
    expect(c.floor(x, z)).toBeGreaterThan(277.2 - datum + 4.9 + .6);
  }
  // Under both ballast edges the ground stays .2 below the bed until past the dark.
  for (const portal of sites.lenox.portals) for (const d of [-1.5, 0, sites.lenox.mouth, sites.lenox.mouth + .9]) {
    const u = portal - Math.sign(portal) * d, bed = Math.min(...gold(u).map(p => p.bed));
    for (const t of gold(u)) for (const w of [-1.6, 1.6]) {
      const [x, , z] = frames.lenox.at(u, t.v + w, 0), cut = lenox.filter(c => yieldPlanes(c).planes.every(p => p(x, 0, z) >= 0));
      expect(cut.length).toBe(1);
      expect(bed - cut[0].floor(x, z)).toBeCloseTo(.2, 2);
    }
  }
});

it('ends each Lenox track in the dark, between walls that reach the ground', () => {
  const rail = rails(), gold = railLocator('GOLD', rail, frames.lenox);
  for (const high of [false, true]) {
    const dark: number[][][] = [], lit: number[] = [];
    drawStation((a, b, c, d, tint, gain) => {
      const at = [a, b, c, d].map(p => [...frames.lenox.local(p[0], p[2]), p[1]]);
      if (tint === mouthDark) dark.push(at);
      if (gain) lit.push(...at.map(p => p[0]));
    }, 'lenox', rail, 'near', high);
    expect(dark.length).toBe(2);
    for (const [i, portal] of sites.lenox.portals.entries()) {
      const at = dark[i], u = portal - Math.sign(portal) * sites.lenox.mouth;
      for (const p of at) expect(p[0]).toBeCloseTo(u, 6);
      for (const t of gold(u)) {
        expect(Math.min(...at.map(p => p[1]))).toBeLessThan(t.v - CAR_WIDTH / 2);
        expect(Math.max(...at.map(p => p[1]))).toBeGreaterThan(t.v + CAR_WIDTH / 2);
        expect(Math.min(...at.map(p => p[2]))).toBeLessThan(t.bed - .2);
        expect(Math.max(...at.map(p => p[2]))).toBeGreaterThan(t.head + 5);
      }
      // No photo shows a light on either portal.
      expect(lit.some(n => Math.abs(n - portal) < 10)).toBe(false);
    }
  }
});

it('gives the underground outline the track height back', () => {
  const g = lenoxGhost(rails(), 289.4 - datum);
  expect(g.depthM).toBeCloseTo(12.2);
  expect(g.trackSpacingM).toBeCloseTo(14.2, 0);
  expect(g.stops).toEqual(['marta:stop:906827', 'marta:stop:908717']);
});

it('holds a form through small camera moves', () => {
  expect(stationForm(790)).toBe('near');
  expect(stationForm(850)).toBe('far');
  expect(stationForm(850, 'near')).toBe('near');
  expect(stationForm(901, 'near')).toBe('far');
});

it('pools light under each Buckhead lamp with darker paving between', () => {
  const { lights } = sites.buckhead;
  for (const high of [false, true]) {
    const { lamps, position } = collect(f => drawPlatform(f, 'buckhead', rails(), high));
    const gains = lamps.flatMap(l => typeof l.gain === 'number' ? Array<number>(4).fill(l.gain) : l.gain);
    // Match each lit corner to its place along the platform.
    const at = lamps.flatMap(l => [0, 1, 2, 3].map(k => frames.buckhead.local(position[3 * (l.first + k)], position[3 * (l.first + k) + 2])[0]));
    const near = (u: number) => Math.max(...gains.filter((_, i) => Math.abs(at[i] - u) < .35));
    expect(Math.max(...gains)).toBeLessThanOrEqual(1.45);
    for (const [i, l] of lights.entries()) {
      expect(near(l)).toBeCloseTo(1.45);
      if (i) {
        const between = near((l + lights[i - 1]) / 2);
        expect(between).toBeGreaterThan(near(l) * .13);
        expect(between).toBeLessThan(near(l) * .55);
      }
    }
  }
});
