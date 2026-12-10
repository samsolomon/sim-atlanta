import { readFileSync } from 'node:fs';
import type { Mesh } from 'three';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { stubPage } from '../terrain/ground-bake.node';
import { createDowntownTerrain } from '../terrain/model';
import { groundTrack, TRACK_BED_WIDTH, TRACK_RAIL_LIFT } from '../terrain/track-bed';
import { trackJoinPoint } from '../terrain/track-join';
import { createSurfaceTransport } from '../terrain/transport';
import { Builder, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import kingRail from './fixtures/king-rail.json';
import inventory from './fixtures/row-seam-buildings.json';
import { hulseyTrackJoins } from './hulsey-track-joins';
import { drawHulseyGuideway, hulseyGroundTracks } from './hulsey-yard';
import { buildingFootprintForFoundation, rowSeamBuildings } from './row-seam-buildings';

const source = new URL('../../../pipeline/prototypes/', import.meta.url);
const files = {
  king: 'king-memorial', auburn: 'sweet-auburn',
  'east-s9': 'square-board/east-s9', 'east-s10': 'square-board/east-s10',
  'brookwood-station': 'square-board/brookwood-station', 'brookwood-south': 'square-board/brookwood-south',
  'north-band': 'square-board/north-band', 'midtown-south': 'square-board/midtown-south',
  'midtown-central': 'square-board/midtown-central', 'midtown-upper': 'square-board/midtown-upper',
} as const;
type Row = keyof typeof files;
const json = (path: string) => JSON.parse(readFileSync(new URL(path, source), 'utf8'));
const ground = (row: Row) => {
  const dir = row === 'king' || row === 'auburn' ? files[row] + '/ground' : files[row];
  const bytes = readFileSync(new URL(dir + '/ground.i16', source));
  const grid = new GroundGrid(json(dir + '/ground.json'), Uint8Array.from(bytes).buffer);
  const zero = grid.manifest.vertical.sceneZeroNavd88M;
  return { grid, zero, bounds: grid.manifest.bounds, sample(x: number, z: number) {
    const y = grid.sample(x, z);
    return y === null ? null : y - zero;
  } };
};

it('renders a single whole footprint for each restored building and keeps an in-row footing', () => {
  const rendered = new Map<string, { row: string; building: VBuilding; original: VBuilding }>();
  for (const [row, path] of Object.entries(files)) {
    const pieces: VBuilding[] = json(path + '/context.json').buildings;
    const joined = rowSeamBuildings(row, pieces);
    // All other buildings keep the exact published input, including finish and floor metadata.
    const untouched = (b: VBuilding) => !Object.hasOwn(inventory, b.id);
    const originalPieces = pieces.filter(untouched);
    const retainedPieces = joined.filter(untouched);
    expect(retainedPieces).toHaveLength(originalPieces.length);
    retainedPieces.forEach((piece, i) => expect(piece).toBe(originalPieces[i]));
    for (const building of joined) {
      if (!Object.hasOwn(inventory, building.id)) continue;
      expect(rendered.has(building.id)).toBe(false);
      rendered.set(building.id, { row, building, original: pieces.find(piece => piece.id === building.id)! });
    }
  }
  expect(rendered.size).toBe(Object.keys(inventory).length);
  for (const [id, entry] of Object.entries(inventory)) {
    const { row, building, original } = rendered.get(id)!;
    expect(row).toBe(entry.owner);
    expect(building.rings).toEqual(entry.rings);
    expect(buildingFootprintForFoundation(building)).toBe(original.rings);
    const { rings: _whole, ...finish } = building;
    const { rings: _clip, ...originalFinish } = original;
    expect(Object.fromEntries(Object.entries(finish))).toEqual(originalFinish);
  }
});

it('retains the original detailed buildings at streamed joins outside the surveyed roofs', () => {
  const pieces = (row: Row): VBuilding[] => json(files[row] + '/context.json').buildings;
  const east = new Set<string>();
  for (const row of ['east-s9', 'east-s10'] as const) {
    const buildings = pieces(row);
    expect(rowSeamBuildings(row, buildings)).toEqual(buildings.filter(b => !Object.hasOwn(inventory, b.id)));
    for (const b of buildings) east.add(b.id);
  }
  for (const row of ['king', 'auburn'] as const) {
    const buildings = pieces(row);
    const retained = rowSeamBuildings(row, buildings);
    const shared = buildings.filter(b => east.has(b.id) && !Object.hasOwn(inventory, b.id));
    expect(shared.length).toBeGreaterThan(0);
    for (const piece of shared) expect(retained.find(b => b.id === piece.id)).toBe(piece);
  }
});

it.each(['king', 'auburn', 'brookwood-south'] as const)('draws the whole roofs with only their first-loading row present (%s)', row => {
  const { grid, bounds } = ground(row);
  const original: VBuilding[] = json(files[row] + '/context.json').buildings;
  const owned = new Set(Object.entries(inventory).filter(([, entry]) => entry.owner === row).map(([id]) => id));
  const buildings = rowSeamBuildings(row, original.filter(piece => owned.has(piece.id)));
  expect(buildings).toHaveLength(row === 'king' ? 2 : 1);
  const restore = stubPage();
  try {
    for (const building of buildings) {
      const area = createDowntownTerrain(grid, { bounds, roads: [], rail: [], buildings: [building] }, [], { quality: 'high' });
      try {
        const shell = area.scenery.children.find(child => child.userData.building) as Mesh | undefined;
        expect(shell?.geometry.getAttribute('position').count ?? 0, building.id).toBeGreaterThan(0);
        if (row === 'auburn') {
          shell?.geometry.computeBoundingBox();
          expect(shell?.geometry.boundingBox?.max.x).toBeCloseTo(1853.59, 2);
        }
      } finally {
        area.dispose();
      }
    }
  } finally {
    restore();
  }
});

it('draws both ballast edges at the common King and S10 section', () => {
  const west = ground('king'), east = ground('east-s10');
  const source = kingRail.find(run => run.id === 'osm:way:144595771')!;
  const trackJoins = hulseyTrackJoins('king', source, west.sample)!;
  const king = createSurfaceTransport({
    bounds: west.bounds, buildings: [], roads: [], rail: [],
    terrainTransport: { version: 1, roads: [], rail: [{ ...source, sub: source.sub ?? undefined, kind: 'ground',
      pts: source.pts as P2[], trackJoins }] },
  }, west.grid, west.sample);
  try {
    const mesh = king.group.getObjectByName('Freight track') as Mesh;
    const pos = mesh.geometry.getAttribute('position');
    const other = hulseyGroundTracks('east-s10').find(run => run.id === source.id)!;
    const model = groundTrack(other.pts, east.sample, false, east.bounds, hulseyTrackJoins('east-s10', other, east.sample))!;
    const builder = new Builder();
    model.draw(builder);
    const section = trackJoins[0]!;
    for (const width of [-TRACK_BED_WIDTH / 2, TRACK_BED_WIDTH / 2]) {
      const [x, z] = trackJoinPoint(section, width, 1);
      const y = section.bed;
      let kingEdge = false, hulseyEdge = false;
      for (let i = 0; i < pos.count; i++) {
        kingEdge ||= Math.hypot(pos.getX(i) - x, pos.getY(i) - y, pos.getZ(i) - z) < .0001;
      }
      for (let i = 0; i < builder.pos.length; i += 3) {
        hulseyEdge ||= Math.hypot(builder.pos[i] - x, builder.pos[i + 1] - y, builder.pos[i + 2] - z) < .0001;
      }
      expect(kingEdge && hulseyEdge).toBe(true);
    }
  } finally {
    king.dispose();
  }
});

it.each([false, true])('matches all five continued track levels at both Hulsey seams (High %s)', high => {
  const west = ground('king'), north = ground('east-s9'), south = ground('east-s10');
  const southRuns = hulseyGroundTracks('east-s10');
  for (const [row, runs, host] of [
    ['king', kingRail.map(run => ({ ...run, pts: run.pts as P2[] })), west],
    ['east-s9', hulseyGroundTracks('east-s9'), north],
  ] as const) {
    let matches = 0;
    for (const run of runs) {
      const other = southRuns.find(piece => piece.id === run.id);
      if (!other) continue;
      const joins = hulseyTrackJoins(row, run, host.sample);
      const join = joins?.find(Boolean);
      if (!join) continue;
      const across = hulseyTrackJoins('east-s10', other, south.sample);
      const tip = across?.findIndex(spot => spot?.axis === join.axis) ?? -1;
      expect(tip).toBeGreaterThanOrEqual(0);
      expect(across?.[tip]).toEqual(join);
      const track = groundTrack(other.pts, south.sample, high, south.bounds, across)!;
      expect(track.railheadAt(tip ? track.line.length : 0)).toBeCloseTo(join.bed + (row === 'king' ? 0 : TRACK_RAIL_LIFT), 8);
      matches++;
    }
    expect(matches).toBe(5);
  }
});

it.each([false, true])('draws identical two-track viaduct sections at z = 280 (High %s)', high => {
  const boundary = (row: 'east-s9' | 'east-s10') => {
    const { bounds, sample, zero } = ground(row);
    const builder = new Builder();
    drawHulseyGuideway(builder, row, { bounds, roads: [] }, zero, sample, high);
    const points = new Set<string>();
    for (let i = 0; i < builder.pos.length; i += 3) {
      if (builder.pos[i + 2] === 280) points.add(builder.pos.slice(i, i + 3).map(v => v.toFixed(4)).join(','));
    }
    expect(points.size).toBeGreaterThanOrEqual(16);
    return points;
  };
  expect(boundary('east-s9')).toEqual(boundary('east-s10'));
});
