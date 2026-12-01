# The white placeholder

Sam's decisions (2026-11-27):

- Anything not loaded yet draws as the white study model, so the board never shows an empty square.
- Areas fade from white to colour as they load, as City's opening does.
- Content is buildings only: white masses with ink on one plain paper ground, seated at true height. Streets,
  trees, rail and water arrive with the colour.
- At night the masses take the loaded ground's night look (its albedo, lit by City's night light) with cream ink
  (Sam, 2026-11-30; it was a lifted blue that glowed).
  By day they stay white with dark ink.
- Unloading (increment 3, later) drops an area back to white, never to blank.

Code: `web/src/city/placeholder.ts` (City layer), `placeholder-data.ts` (file format),
`placeholder.node.ts` and `web/scripts/placeholder.bake.ts` (the bake). The opening's white model is
`white-model.ts`. The night ink is in `vignette/ink.ts`.

## What it draws

There is one mesh per area: a coarse paper ground (40 m grid), a skirt down to the plinth's bottom, and the
area's building masses. Each mesh is one draw plus its shadow. The masses are the area's own far form, so
each white mass stands where its coloured building lands:

- the far-board boxes of generic buildings and houses (`area.farBoxes`);
- a box stack per landmark part, taken before landmark batching, glass included (`boxesFromObject`,
  `seeThrough`).

Rings are simplified to 0.75 m and at most 40 vertices. Masses are seated on the drawn ground as the far form
seats its boxes. A part standing clear of the ground (a skybridge, a canopy) is dropped, unless it rests on a
kept part of the same landmark: a tower's upper bands start where the band below ends. The bake fails if any
landmark's masses stop short of its top. The 12 areas hold 7,371 masses.

A landmark's masses are its far-board box stacks, so an L-shaped podium fills its rectangle. That is visible
in `06-midtown-towers-white-colour.jpg`, a matched white and colour pair. Generic buildings keep their
footprints.

Coverage check (in the bake): 4,588 of 4,601 footprints of 150 m² or more have a mass. The 13 without one are
buildings that City builds outside the area builders:

- Ebenezer and Heritage Sanctuary (`auburn-sanctuaries.ts`);
- The Brookwood and the Brookwood station structures;
- a handful of R16 seam buildings (`north-seam-neighborhood.ts`).

Downtown has no placeholder. It is built at boot, before any frame, so its placeholder could never show.
Increment 3 adds it if downtown ever unloads.

## The file

`web/public/data/scene/placeholder/board.bin.gz` is written by `pnpm data:bake`, which runs after the rest of
`pnpm data` because it reads the staged areas. It is gzipped because the host sends binaries without
Content-Encoding; City inflates it with `DecompressionStream` (`bakeBytes`).

The format is per area: a ground grid, then building rings with y0 and y1. It is source-agnostic. The
bake fills it from each area's far form. A tile City never builds, the rest of the I-285 square, can be
filled from Overture footprints and heights alone with the same reader.

| | Measured (17.3 km², 12 areas) |
| --- | --- |
| Download | 226 KiB gz, 13 KiB/km² (scaling plan §3.1: L1 ≤ 80, L2 ≤ 10 KB/km²) |
| Low geometry, resident | 2.89 MB (0.17 MB/km²) |
| Triangles, every area shown | 144k (all areas loaded: 0 drawn) |
| Fetch and decode | 2 ms at 1×, 13 ms at 6× |
| Mesh build (one task, before the first frame) | 10 ms at 1×, 61 ms at 6× |
| New programs | 0 on Low and High (shares the mosaic plinth's plain Lambert program) |
| Draws | one per area shown, plus its shadow |

At 1,239 km² the same density is about 16 MB of download and 210 MB of geometry, so the full square needs
the L2 form (scaling plan §3.3). The format carries that form unchanged.

## Budget: same-build A/B (`test:perf`, 2026-11-27)

The build is the same for both columns: 16110fa6, on main with #721 (night windows), #708 and batch 1, held
under the perf lock. `PERF_QUERY='&placeholder=off'` is the B side. The views are `test:perf`'s: the default
open view, with 12 areas mounted. R16 loads only when looked at, so it is white at the default view.

| | Low on | Low off | Δ | High on | High off | Δ |
| --- | --- | --- | --- | --- | --- | --- |
| Geometry MB | 163.1 | 160.3 | +2.8 | 274.5 | 271.6 | +2.9 |
| Triangles | 1,693,057 | 1,679,728 | +13.3k (R16's white) | 6,495,223 | 6,481,894 | +13.3k |
| Calls | 338 | 337 | +1 | 432 | 431 | +1 |
| Calls, High at 22:00 | | | | 480 | 479 | +1 (ceiling 535) |
| Programs | 80 | 80 | 0 | 94 | 94 | 0 |
| Programs, High at 22:00 | | | | 94 | 94 | 0 |
| Texture MB | 108.7 | 108.7 | 0 | 772 | 772 | 0 |
| Heap after GC MB | 432 | 429 | +3 | 544 | 540 | +4 |

Both sides pass `test:perf`, with no late compiles. The extra call is R16's white mass. Low geometry stays
inside the 25 MB reserve: 27 MB is left under 190.

Partial boards, where the layer actually draws, cost less than the full board in every currency except
geometry: each white area replaces the area that would stand there. Every area shown draws 144k triangles in
12 draws.

## One system with the opening

- **The same white.** The material is `WHITE_MODEL` at `WHITE_ALBEDO`, on the same Lambert shading the opening
  swaps onto the scene.
- **The same ink.** Ink is one pass over the frame. `WHITE_INK` and the normal strength are both 0.9.
- **The same fade.** The fade takes `WHITE_FADE_MS` (1 s) on the opening's ease-in-out (`WHITE_EASE`,
  `easeInOut`).

The opening leaves placeholder meshes alone: they are white already. In map mode (white buildings over the
2D map) the placeholder draws its masses only, so no paper ground covers the map.

## The dissolve

If the file arrives more than 400 ms after City reaches its first frame, each area dissolves in the same way in reverse,
rather than popping in.

When an area mounts, `addArea` calls `reveal(id)`. Its placeholder dissolves from the next frame drawn, so a
first-draw shader compile doesn't eat the fade, and is then hidden.

The dissolve draws no blending, so phones get a stippled dissolve and every tier gets the same one. The
index is ordered skirt, ground cells, masses. Masses and ground cells are each in a stable shuffled order.
The draw range shrinks over the fade:

1. Masses disappear one at a time over the first 65%.
2. Ground cells disappear over the rest.
3. The skirt goes last.

The material has a small polygon offset toward the camera, so where a white surface and the area arriving
under it coincide, white wins until it leaves. Nothing pops: each mass that remains sits on its coloured
building.

Trees, lamps and anything taller than the paper ground show in colour from the first frame of the dissolve.
That is Sam's "they arrive with the colour". The 40 m ground lets the real ground show through in places
where it stands higher, and only mid-dissolve.

## Night

With City's darkness, the material colour moves from white to the loaded ground's albedo (`#b5bd97`, the
ground map's base fill), with no emissive. City's own night light then darkens it just as it darkens the real
ground beside it (Sam, 2026-11-30). The first version used a lifted blue (`#47547c`, emissive `#2b3554`).
That glowed: on the full board at blue hour and night, unloaded R16 read as a bright blue rectangle against the
navy table (`07-night-ground-before-after.jpg`). On Low the same material is the far form's white masses, so
loaded areas' masses now also read dark and ground-toned at night rather than blue (`08-night-ground-low.jpg`).
Day is unchanged.

The ink pass draws its lines cream (`#efe6cf`) where the nearest surface under a line lies inside an area
still drawn white. It reconstructs that surface from depth through the inverse view-projection, and tests it
against at most 16 area rectangles. This costs no program and no extra pass, and runs only after dark.
Lines on coloured areas stay dark.

## White as the far form (Low, option B)

Sam's decision (2026-11-28, "option B"): on Low, a loaded area's far form is its white study model, not
coloured far-board boxes. Code: `city/far-board.ts` (`setWhiteFar`), `terrain/model.ts` (`FarForm`,
`setFarForm`, `buildFarBoxes`), `placeholder.ts` (`far`, `canFar`, `addArea`, `areaFromBoxes`) and `city.ts`.

- **What goes white.** Beyond `FAR_BUILDINGS_M` (15 km), an area's generic buildings and houses draw as its
  white masses. The draw range runs `[groundEnd, genericEnd)`: masses only, with no paper ground or skirt,
  because the area's real ground, roads, rail and trees are loaded. Landmarks keep their own far forms (the
  landmark batch's far versions), in colour. Sam knows them by silhouette and colour.
- **The file.** The bake now writes each area's generic masses first and its landmark masses last, each
  shuffled on its own, and stores the landmark count in the header (`landmarks`). White turns on only once
  the file has arrived with counts for every area. Areas built before then keep coloured far boxes for the
  session, and so does every area if the file fails or is old.
- **Freed, not hidden.** Coloured far boxes are never fitted or meshed for mosaic areas, and the per-building
  box fit (about a third of a generic building build) is skipped. That frees the far meshes' 8.8 MB of Low
  geometry at the default view (9.4 MB with R16).
- **Downtown** isn't in the file, because it's built before any frame. After ready, it fits its boxes a few ms
  a frame (`buildFarBoxes`, the old deferred path), and City builds its white masses from them at runtime
  (`areaFromBoxes`, 0.35 MB). Until then downtown draws near at far range, as it did before.
- **The switch.** It uses the placeholder's stipple and the same 1 s ease. Going out, the white dissolves in
  over the coloured buildings (the polygon offset lets white win), and they hide only once it covers them.
  Coming in, the buildings show first and the white dissolves out. A reversal part-way starts from the range
  drawn now. At mount, an area that is already far goes straight from whole to far: the ground, skirt and
  landmark masses leave together while the generic masses stay. There is never a frame with neither form.
- **Night.** The same lifted blue as the loading placeholder. The far boxes' lit windows (#613) are gone,
  and landmark lights stay. Cream ink applies inside far-white areas, as it does in loading ones (`rects`).
  At 15 km and beyond, ink lines are under a pixel, so landmark lines turning cream there doesn't read.
- **Where it shows.** "Show full board" frames the board at 21–25 km on a phone, so every area is far, and the
  board reads as the white miniature with coloured landmarks. Sam kept that, and on 2026-11-28 City stopped
  opening there. It opens on a curated landmark shot instead (`city/opening-shots.ts`, `docs/perf.md`), well
  inside 15 km. `?open=board` keeps the old opening. Every view closer than 15 km is unchanged.
- **Off.** `?perf&whitefar=off` keeps the coloured boxes (the A/B side). With `?perf&placeholder=off` there
  is no white, so the boxes stay as well.

## Streaming hooks

These are all show and hide. Nothing is torn down:

| Call | Effect |
| --- | --- |
| `show(id)` | whole (at boot, and on unload later) |
| `appear(id)` | dissolve in (a file that arrives late) |
| `reveal(id)` | dissolve into the mounted area |
| `hide(id)` | at once |
| `ids` | the areas the file covers |
| `rects(out)` | the areas drawn white now, for the ink |

Increment 3 calls `show(id)` when an area unloads. A failed area stays white, and its area note still
tells the visitor why.

## Switches

| Switch | Where | Effect |
| --- | --- | --- |
| `?perf&placeholder=off` | any build | No placeholder, for A/B runs |
| `?perf&placeholder=flat` | any build | Shared vertices, flat shading: 1.41 MB instead of 2.89, one more program |
| `?placeholderhold` | dev only | Load no area past downtown, to review the placeholder |
| `?placeholderfade=0.3` or `=brookwood-station:0.3` | dev only | Hold dissolves at that progress, for stills |
| `?perf&whitefar=off` | any build | Coloured far boxes instead of the white far form (Low), for A/B runs |
| `PERF_QUERY='&placeholder=off' pnpm test:perf` | script | Same-build A/B |

## Deploy

The change needs `pnpm data` (its last step, `pnpm data:bake`, writes the file), a `web/dist` rebuild and a
redeploy. Older data has no file: City logs "City placeholder unavailable" and runs as before.

The bake reads the far form, so the placeholder is only as fresh as the last `pnpm data:bake`. A building
that changes shape keeps its old mass until the next bake. Unlike the ground bake, there is no code hash yet.

## Known gaps

- Coloured trees and rail drawn by City-wide layers float over white areas that aren't loaded. Before this
  change they floated over bare table.
- The 13 buildings listed under coverage have no mass.
- There is no downtown placeholder (see above).
