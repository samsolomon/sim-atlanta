# Gulch deck as a built slab

Sam, 2026-12-03: raising the ground made slopes, draped footways and raised paths, and r28's
junction at Centennial Olympic Park Dr looks better. So the ground stays exactly as r28 draws it,
and the deck is structure standing over it: a flat top, straight concrete faces, no banks.

**Decided 2026-12-03 (Sam):** build it, with grass on top wherever the real deck has grass. The top
carries r28's own ground paint (lawns, paths, streets) and trees, lifted onto flat terraces, not
its slopes; paving only where the deck is paved. Increments, each a PR behind a dev flag, off in
production: (1) the slab, lawn and paving, paths and trees on it, edges; (2) height readers (cars,
figures, lamps, picking, traffic); (3) ramps and edges (Centennial Olympic Park Dr, CTR, the NS
portals).

Lawn comes from USDA NAIP aerial imagery (2023-10-08, four bands; the vegetation index), an
inference; the image is not committed. Paths are bridged, holes under 50 m2 filled and the
outline simplified by 1.5 m; only patches checked against the aerial are kept (tree crowns over
paving and parking planters are not lawn).

## What the slab is built from

- **Footprint:** where the 2018 lidar surface stands more than 4 m over the bare earth, inside the
  hand boundary (`PRECINCT`), with straight edges (smoothed outline, 2.5 m simplification), minus
  buildings over 600 m². About 7.5 ha. Rail open cuts stay open.
- **Height:** one flat deck at the base of the arena's ATLANTA sign (-1.6 on the scene datum; Sam,
  2026-12-03), close to the lidar's plaza (-1.3) and Andrew Young (-1.7), about 1.4 m above the
  Congress Center forecourts (-3.0). A second level put an inked step line across the paving. The
  street past the arena is part of it, with a ramp (about 6%) down to r28's own deck at each end.
- A small committed fixture of polygons, `{ y, rings }`. No ground fixture, caps or wall traces.

## Slab or ground

One function, `slabAt(x, z)`: the slab's height there, or null. Nothing else changes the ground.

- **Roads and footways:** inside the footprint they are on the slab, split at its edge. Exceptions
  are a hand list of ways that really run underneath (our data has `bridge` and `tunnel` flags but
  no layer). Bridge decks the slab covers are not drawn.
- **Everything that stands on a way** (cars, buses, figures, lamps, trees, kiosks) asks `slabAt`
  before the terrain. This is the largest job.
- **Buildings:** large ones keep their r28 base and pass through a hole in the slab; their doors
  move to the slab level one landmark at a time (the Congress Center's are already done on #797).
  Small ones wholly inside stand on the top.

## Edges

- **Street meeting the slab:** a short structural ramp from the slab to the way's r28 height, as a
  bridge approach. Never a ground change.
- **Centennial Olympic Park Dr:** keep r28's decks and cut the slab back from them. Sam prefers
  r28's junction, so the slab stops short of it.
- **CTR portal by the Omni:** the slab runs over the track and the street sits on top; the portal
  is the slab's face with two side walls. No recess, flush-mouth yields or retaining ledge.
- **Norfolk Southern portals:** the same, over the open cut's ends.
- **Arena side and stadium side:** one straight face, 10-15 m, to the ground below. Where an r28
  street runs under the edge, the face is only a 1.4 m fascia on piers.

## What carries over from `samsolomon/undercroft-precinct` (kept, unmerged)

- **Keeps:** the lidar scan and roof bound (`DECK_TOP_M`), the hand boundary, the Congress Center
  entrances and roofs (#797), covered spans, portals and freight ghosts, the tests that print the
  fixture's maximum and probe the landmark's roofs.
- **Drops:** the ground raise, ground yields and traced walls, caps, wall snapping,
  `walksToGrade`, the seated junction and walkway floors, the CTR retaining wall.

## Cost

About 6-7 agent days: generator and mesh with night lighting 1.5; height readers 2; edges (ramps,
COP Dr, CTR, arena, portals) 1.5; other landmarks 0.5; tests, lint, audit, perf and stills 1.
Rendering: one merged mesh of a few thousand triangles (it can share the transport mesh, so no new
draw call), a smaller fixture than today's, no per-visitor server cost.

## Risks

- **Hidden consumers of ground height:** camera, follow, picking, traffic bakes, ghosts, far LOD.
  One that is missed shows a car or lamp under the slab.
- **Road lint and ground audit** only know the terrain. The slab top has to count as ground in
  both, or every way on it reads as unsupported.
- **Flat terraces** differ from the lidar by up to about 1.5 m; real steps and planters are lost.
- **Big blank faces** at the edges will look heavy without piers, openings or planting.
- **Under the slab** the r28 ground is still drawn and is wasted triangles and dark at night.
