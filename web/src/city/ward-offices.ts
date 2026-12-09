import { surfaces } from '../materials';
import type { GroundGrid } from '../terrain/grid';
import type { Builder } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';

const towerOne = 'osm:way:1139043888';
const towerTwo = 'osm:way:1139043887';
const bridge = 'osm:way:1229184073';
const steel = '#242724';
const glass = '#536367';
const concrete = surfaces.precast().colour;
const plaza = -42;

// Fractions of each elevation occupied by one continuous lit suite. The
// adjoining levels overlap horizontally, as in the blue-hour photograph N81.
function occupiedSuite(id: string, level: number, edge: number): [number, number] | undefined {
  if (id === bridge) return level === 0 ? [.18, .81] : [.04, level === 2 ? .45 : .81];
  if (id === towerTwo) {
    if (level >= 6) return [.08 + .10 * ((level + edge) % 3), .65];
    if (level === 3) return [.61, .22];
  } else {
    if (level >= 1 && level <= 3) return [.15 + .12 * ((edge + level) % 2), .48];
    if (level === 7) return [.69, .20];
  }
}

export function wardOfficeMasses(buildings: VBuilding[]) {
  return buildings.map(b => {
    if (b.id !== towerOne && b.id !== towerTwo && b.id !== bridge) return b;
    return { ...b, floorY: plaza, h: b.id === bridge ? 33 : 46 };
  });
}

export function wardOfficeFinish(id: string, high: boolean, grid: GroundGrid): BuildingFinish | undefined {
  if (id !== towerOne && id !== towerTwo && id !== bridge) return undefined;
  const span = id === bridge;
  return {
    wall: glass, roof: span ? '#74765a' : '#535655', parapet: 0, officeWindows: true,
    dressRoof(batch, ring, roof) {
      if (!high) return;
      const cx = ring.reduce((v, p) => v + p[0], 0) / ring.length;
      const cz = ring.reduce((v, p) => v + p[1], 0) / ring.length;
      if (span) {
        batch.box(5, .5, 7, cx, roof + .25, cz, '#637151');
      } else {
        batch.box(10, 2, 9, cx, roof + 1, cz, '#656765');
      }
    },
    drawRing(body, ring, _hole, foot, top, lights) {
      const bottom = span ? plaza + 21 : Math.min(foot - .5, plaza - 2);
      const cx = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
      const cz = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
      const area = ring.reduce((s, a, i) => {
        const b = ring[(i + 1) % ring.length];
        return s + a[0] * b[1] - b[0] * a[1];
      }, 0);
      if (span) {
        body.quad(...(ring.map(([x, z]) => [x, bottom, z]) as [number[], number[], number[], number[]]), steel);
      }
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
        // The two short sides meet tower walls. Leave the ends of the bridge open.
        if (span && length < 28) return;
        const point = (u: number, y: number, offset: number) => [
          ax + (u * dx + Math.sign(area) * offset * dz) / length, y,
          az + (u * dz - Math.sign(area) * offset * dx) / length,
        ];
        function panel(batch: Builder, u: number, v: number, lo: number, hi: number, offset: number, colour: string) {
          batch.quad(point(u, lo, offset), point(v, lo, offset), point(v, hi, offset), point(u, hi, offset), colour);
        }
        // The parking podium takes the change in grade from trail to park.
        // Above it, three floors below the span align with the three bridge floors.
        const first = span ? plaza + 21 : plaza + 8.25;
        // Pull the lobby back on all sides. Using one scaled ring keeps its corners closed.
        function lobby(u: number, y: number, offset = 0) {
          const [x, , z] = point(u, y, offset);
          return [cx + (x - cx) * .86, y, cz + (z - cz) * .86];
        }
        if (!span) {
          body.quad(lobby(0, bottom), lobby(length, bottom), lobby(length, first), lobby(0, first), '#293333');
          body.quad(point(0, first, 0), point(length, first, 0), lobby(length, first), lobby(0, first), steel);
        }
        panel(body, 0, length, first, top, 0, glass);
        const bays = Math.max(1, Math.round(length / 5.2)), bay = length / bays;
        for (let y = first, level = 0; y < top - 1; y += 4.25, level++) {
          const upper = Math.min(top, y + 4.25);
          // Contiguous occupied suites in N81: a bright upper stack in Two, smaller
          // lower suites in One, and a band of offices crossing the glazed bridge.
          const suite = occupiedSuite(id, level, i);
          if (suite) {
            const [start, width] = suite;
            const left = Math.floor(start * bays);
            const right = Math.min(bays, left + Math.max(1, Math.round(width * bays)));
            const bright = span || (id === towerTwo && level >= 6);
            panel(lights, left * bay + .25, right * bay - .25, y + .55, upper - .35, .06, bright ? glass : '#4a565a');
          }
          panel(body, 0, length, y, y + .35, .13, steel);
          if (high) {
            // The three storeys level with the bridge project beyond the skins above and below.
            const nose = y >= plaza + 21 && y < plaza + 33 ? 1.55 : .52;
            for (let k = 1; k <= 4; k++) {
              const slat = y + .76 * k;
              if (slat < upper - .2) panel(body, 0, length, slat, slat + .18, nose, steel);
            }
            if (nose > 1) panel(body, 0, length, y, y + .35, nose, steel);
          }
        }
        if (span) {
          // The three-storey span has paired diagonal braces behind its sunshades.
          for (let j = 0; j < 4; j++) {
            const l = j * length / 4, r = (j + 1) * length / 4;
            const start = j % 2 ? bottom + .4 : top - .4;
            const end = j % 2 ? top - .4 : bottom + .4;
            body.quad(point(l, start, .3), point(r, end, .3), point(r, end + .35, .3), point(l, start + .35, .3), steel);
          }
        }
        if (!span && high && length > 40) {
          const centre = length / 2;
          const [x, , z] = lobby(centre, 0, .24);
          const elevation = grid.sample(x, z);
          const threshold = elevation === null ? plaza : elevation - grid.manifest.vertical.sceneZeroNavd88M;
          body.quad(lobby(centre - 2.5, threshold - .15, .2), lobby(centre + 2.5, threshold - .15, .2),
            lobby(centre + 2.5, threshold + 3.65, .2), lobby(centre - 2.5, threshold + 3.65, .2), steel);
          for (const offset of [-2.25, .12]) {
            const u = centre + offset;
            body.quad(lobby(u, threshold + .12, .24), lobby(u + 2.13, threshold + .12, .24),
              lobby(u + 2.13, threshold + 3.4, .24), lobby(u, threshold + 3.4, .24), glass);
          }
          body.quad(lobby(centre - 3, threshold + 3.8), lobby(centre + 3, threshold + 3.8),
            lobby(centre + 3, threshold + 3.8, 1.8), lobby(centre - 3, threshold + 3.8, 1.8), steel);
        }
        if (high) for (let j = 0; j < bays; j++) {
          panel(body, j * bay, j * bay + .22, first, top, .57, steel);
          if (!span && j % 2 === 0) {
            const [x, , z] = point((j + .5) * bay, first, -.85);
            const rim = (k: number, y: number) => [x + .67 * Math.cos(k * Math.PI / 4), y, z + .67 * Math.sin(k * Math.PI / 4)];
            for (let k = 0; k < 8; k++) body.quad(rim(k, bottom), rim(k + 1, bottom), rim(k + 1, first), rim(k, first), concrete);
            if (j % 4 === 0 && length > 24) {
              const [px, , pz] = point((j + 1) * bay, first, -1.35);
              const h = grid.sample(px, pz);
              if (h !== null && h - grid.manifest.vertical.sceneZeroNavd88M < first - 1)
                body.box(2.1, .85, 1.4, px, h - grid.manifest.vertical.sceneZeroNavd88M + .35, pz, '#465840');
            }
          }
        }
        panel(body, 0, length, top - .45, top, .64, steel);
      });
    },
  };
}
