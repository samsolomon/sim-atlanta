import { readFileSync } from 'node:fs';
import { Raycaster, Vector3, type Mesh } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from "../terrain/model";
import { addSection, joins, type Area, type Board } from "../square-board/sections";

const source = new URL("../../../pipeline/prototypes/square-board/east-s9/", import.meta.url);
afterEach(() => vi.unstubAllGlobals());

it.each(["low", "high"] as const)("mounts S9 with both tunnel lanes open at %s", async tier => {
  // Mount through the same registration as City with the published S9 context and real Auburn seam.
  const ctx: object = new Proxy(function () {}, { get: () => ctx, apply: () => ctx });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal("location", { search: "?east=1&slice=0" });
  vi.stubGlobal("fetch", async (url: string) => {
    const file = url.split("/east-s9/")[1];
    if (!["ground.i16", "ground.json", "context.json"].includes(file)) return new Response(null, { status: 404 });
    return new Response(Uint8Array.from(readFileSync(new URL(file, source))).buffer);
  });
  const parent = new URL("../../sweet-auburn/ground/", source);
  const manifest = JSON.parse(readFileSync(new URL("ground.json", parent), "utf8"));
  const grid = new GroundGrid(manifest, Uint8Array.from(readFileSync(new URL("ground.i16", parent))).buffer);
  const empty = { bounds: manifest.bounds, roads: [], rail: [], buildings: [] };
  const auburn = Object.assign(createDowntownTerrain(grid, empty, [], { quality: tier, join: joins("auburn") }),
    { connectorBoard: { city: empty } });
  const mounted = new Map<Board, Area>([["auburn", auburn], ["downtown", auburn]]);
  const areas = await addSection("east-s9", mounted, tier, new AbortController().signal, { eastRows: true });
  const row = areas.get("east-s9")!;
  const mesh = row.scenery.children.find(child => child.userData.building) as Mesh;
  const ground = row.groundSurface;
  const along = new Vector3(38.19, 0, 110.69).normalize();
  const right = new Vector3(along.z, 0, -along.x);
  for (const lane of [-2.3, 2.3]) {
    const origin = new Vector3(2565.76, -13.65, 51.79).addScaledVector(right, lane);
    const ray = new Raycaster(origin.clone().addScaledVector(along, -4), along, 0, 126);
    expect(ray.intersectObject(mesh)).toHaveLength(0);
    expect(ray.intersectObject(row.board, false)).toHaveLength(0);
    for (const station of [-10, -5, 119, 124, 130]) {
      const p = origin.clone().addScaledVector(along, station);
      const tread = new Raycaster(p, new Vector3(0, -1, 0)).intersectObject(mesh)[0];
      expect(tread?.point.y).toBeLessThan(-15.3);
      expect(mesh.geometry.getAttribute('aBase').getX(tread.face!.a)).toBe(1);
    }
    for (const station of [1, 29, 58, 87, 116]) {
      const p = origin.clone().addScaledVector(along, station);
      if (station > 20 && station < 100) {
        const lid = ground.sampleScene(p.x, p.z)!;
        expect(lid).toBeGreaterThan(-11);
        expect(Math.abs(lid - (row.grid.sample(p.x, p.z)! - row.grid.manifest.vertical.sceneZeroNavd88M))).toBeLessThan(.45);
      }
      expect(new Raycaster(p, new Vector3(0, 1, 0)).intersectObject(mesh)[0]?.distance).toBeCloseTo(2.65, 2);
    }
  }
  const porch = new Vector3(2559.1, -18, -374.0);
  const platform = new Raycaster(porch, new Vector3(0, -1, 0)).intersectObject(mesh);
  const snowMarker = (height: number) => mesh.geometry.getAttribute('aBase')
    .getX(platform.find(hit => Math.abs(hit.point.y - height) < .01)!.face!.a);
  expect(snowMarker(-24.05)).toBe(1); // covered floor
  expect(snowMarker(-24.05 + 4.75)).toBe(0); // open canopy
  const original = row.grid.sample(porch.x, porch.z)! - row.grid.manifest.vertical.sceneZeroNavd88M;
  expect(original).toBeGreaterThan(-24.05);
  expect(ground.sampleScene(porch.x, porch.z)).toBeLessThan(-24.05);
  row.dispose();
  auburn.dispose();
});
