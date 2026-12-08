import { DoubleSide, Mesh, Raycaster, Vector3, type Material } from 'three';
import { describe, expect, it } from 'vitest';
import { inConnectorLanes } from './connector-paint';
import { deckAt, FIFTH_LENGTH, FIFTH_PARK, fifthPoint, fifthStation, fifthStreetGround, parkEastEnd } from './fifth-street-ends';
import { fifthStreetPark } from './fifth-street-park';
import type { GroundManifest } from './grid';
import { DECK_LIFT } from './transport-data';

const bounds = { minX: -200, maxX: 300, minZ: -2700, maxZ: -2400 };
const sceneZero = 323.8;
const ground = () => -32;
/** A flat floor well below the deck, on the board's 5 m grid and 0.1 m height units. */
const manifest = { rows: 61, cols: 101, stepM: 5, scaleM: 0.1, offsetM: 0, noData: -32768, bounds } as GroundManifest;
const flat = (level = 2850) => new Int16Array(manifest.rows * manifest.cols).fill(level).buffer;
const nodes = (bytes: ArrayBuffer) => Array.from(new Int16Array(bytes), (v, i) => ({
  x: bounds.minX + (i % manifest.cols) * 5, z: bounds.minZ + Math.floor(i / manifest.cols) * 5, y: v / 10,
}));

describe('Fifth Street ends', () => {
  const filled = nodes(fifthStreetGround(manifest, flat()));

  it('only raises, and leaves the source bytes alone', () => {
    const source = flat();
    fifthStreetGround(manifest, source);
    expect(new Int16Array(source).every(v => v === 2850)).toBe(true);
    expect(filled.every(n => n.y >= 285)).toBe(true);
  });

  it('keeps a grid cell clear of every Connector lane', () => {
    const raised = filled.filter(n => n.y > 285);
    expect(raised.length).toBeGreaterThan(50);
    expect(raised.filter(n => inConnectorLanes(n.x, n.z, 5))).toEqual([]);
  });

  it('meets the tread beside both abutments', () => {
    // The nodes on the land just past each end, across the street and its walks, over a floor
    // shallow enough that the ease back to it has barely begun there.
    const shallow = nodes(fifthStreetGround(manifest, flat(2905)));
    for (const [end, out] of [[0, -1], [FIFTH_LENGTH, 1]]) {
      const near = shallow.filter(n => {
        const s = fifthStation(n.x, n.z), d = out * (s - end), t = n.z - fifthPoint(s, 0)[1];
        return d >= 0 && d < 5 && Math.abs(t) <= FIFTH_PARK.walkOuter;
      });
      expect(near.length).toBeGreaterThan(3);
      for (const n of near) expect(Math.abs(n.y - deckAt(end) - DECK_LIFT)).toBeLessThan(0.35);
    }
  });

  it('touches nothing more than 60 m from the deck', () => {
    for (const n of filled) if (Math.abs(n.z - fifthPoint(0, 0)[1]) > 60) expect(n.y).toBe(285);
  });
});

describe('Fifth Street park deck', () => {
  it('is built only on a board that holds it', () => {
    expect(fifthStreetPark({ ...bounds, maxX: 50 }, sceneZero, ground)).toBeNull();
  });

  it('dies down to the tread at both ends, leaving no face against the land', () => {
    const park = fifthStreetPark(bounds, sceneZero, ground)!;
    const high: string[] = [];
    for (const mesh of park.group.children as Mesh[]) {
      const p = mesh.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const s = fifthStation(p.getX(i), p.getZ(i)), t = fifthPoint(s, 0)[1] - p.getZ(i);
        const from = parkEastEnd(t);
        if (s > from + 0.5 && s < FIFTH_LENGTH - 0.5) continue;
        const over = p.getY(i) - (deckAt(s) - sceneZero);
        // The fences stop short of the ends, so only the tread's own height is left here.
        if (over > DECK_LIFT + 0.25) high.push(`${s.toFixed(1)},${t.toFixed(1)},${over.toFixed(2)}`);
      }
    }
    expect(high).toEqual([]);
  });

  it('plants every tree on the deck, clear of the street and walks', () => {
    const { plantings } = fifthStreetPark(bounds, sceneZero, ground)!;
    expect(plantings.length).toBeGreaterThan(15);
    for (const tree of plantings) {
      const s = fifthStation(tree.x, tree.z), t = fifthPoint(s, 0)[1] - tree.z;
      expect(Math.abs(t)).toBeGreaterThan(FIFTH_PARK.walkOuter);
      expect(s).toBeGreaterThan(parkEastEnd(t));
      expect(s).toBeLessThan(FIFTH_LENGTH);
    }
  });

  it('washes only what the night lights, and uplights every tree it plants', () => {
    const park = fifthStreetPark(bounds, sceneZero, ground)!;
    const washed = (park.group.children as Mesh[]).filter(m => m.geometry.getAttribute('aWash'));
    expect(washed).toHaveLength(1);
    const share = washed[0].geometry.getAttribute('aWash');
    expect(share.count).toBe(washed[0].geometry.getAttribute('position').count);
    // Under every tree: a fixture bright enough to read as the source, standing above its pool's
    // lit middle. And the pools fade to nothing at their rims.
    const at = washed[0].geometry.getAttribute('position');
    const vertices = Array.from({ length: at.count }, (_, i) => ({ x: at.getX(i), y: at.getY(i), z: at.getZ(i), share: share.getX(i) }));
    for (const tree of park.plantings) {
      const near = vertices.filter(v => Math.hypot(v.x - tree.x, v.z - tree.z) < 0.4 && Math.abs(v.y - tree.y) < 0.3);
      const fixture = near.filter(v => v.share > 4), hub = near.filter(v => v.share === 1);
      expect(fixture.length).toBeGreaterThan(0);
      expect(hub.length).toBeGreaterThan(0);
      expect(Math.min(...fixture.map(v => v.y))).toBeGreaterThan(Math.max(...hub.map(v => v.y)) + 0.02);
    }
    expect(vertices.some(v => v.share === 0)).toBe(true);
    // A wall is continuous: where two segments share a vertex, they share its light.
    const colour = washed[0].geometry.getAttribute('color');
    const seen = new Map<string, number>(), jumps: string[] = [];
    vertices.forEach((v, i) => {
      const key = [v.x, v.y, v.z, colour.getX(i), colour.getY(i)].map(n => n.toFixed(3)).join();
      const other = seen.get(key);
      if (other !== undefined && Math.abs(other - v.share) > 0.01) jumps.push(`${key}: ${other.toFixed(2)} ${v.share.toFixed(2)}`);
      else seen.set(key, v.share);
    });
    expect(jumps).toEqual([]);
    // A pool on a planting bed lies on that bed all the way round.
    const shell = (park.group.children as Mesh[]).find(m => m !== washed[0])!;
    (shell.material as Material).side = DoubleSide;
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const under = (x: number, y: number, z: number) => {
      ray.ray.origin.set(x, y + 0.05, z);
      const hit = ray.intersectObject(shell, false)[0];
      return hit ? y - hit.point.y : Infinity;
    };
    let beds = 0;
    for (const tree of park.plantings) {
      if (under(tree.x + 0.05, tree.y + 0.1, tree.z + 0.05) > 0.2) continue; // a lawn tree, on the tread
      beds++;
      for (const v of vertices.filter(v => v.share === 0 && Math.hypot(v.x - tree.x, v.z - tree.z) < 1.6 && Math.abs(v.y - tree.y - 0.1) < 0.3))
        expect(under(v.x + (tree.x - v.x) * 0.02, v.y, v.z + (tree.z - v.z) * 0.02)).toBeLessThan(0.3);
    }
    expect(beds).toBeGreaterThan(3);
    // The seat wall's foot is the brightest masonry.
    expect(vertices.filter(v => Math.abs(v.share - 1.3) < 0.1).length).toBeGreaterThan(50);
    const [minX, minZ, maxX, maxZ] = park.crownLight.box;
    for (const p of park.plantings) {
      expect(p.x).toBeGreaterThan(minX); expect(p.x).toBeLessThan(maxX);
      expect(p.z).toBeGreaterThan(minZ); expect(p.z).toBeLessThan(maxZ);
    }
    const { box: [west, north, east, south], base: bedBase } = park.crownLight.raisedBed;
    for (const tree of park.plantings) {
      const inBedWash = tree.x >= west && tree.x <= east && tree.z >= north && tree.z <= south;
      expect(inBedWash).toBe(tree.heightM === 10);
      if (inBedWash) expect(bedBase).toBeGreaterThan(tree.y);
    }
  });
});
