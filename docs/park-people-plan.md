# Park people: plan

Sam asked for this on 2026-12-06: illustrative people walking and cycling in Atlanta's parks and on the
BeltLine Eastside Trail, so the parks feel alive. This is phase 1, the plan only. It adds no feature code.

## Decisions (coordinator, 2026-12-06)

- 150 Low and 300 High in view are the caps; density is judged from stills.
- Distant downtown walkers join the kit mesh if the downtown openers stay pixel-identical.
- Order: Piedmont, then the downtown and Midtown parks, then the east side and the trail.
- Bikes on Piedmont's pedestrian ways are fine. It is an estimate, not mapped cycling.

Step 1 is built: see [the step 1 results](log/ui/park-people/step1.md).

## Summary

- **One new instanced mesh** for every park person on every board. It costs **+1 draw** when a park is
  close enough to show people and **0** otherwise, including the full-board night frame.
- **No new shader program.** The new mesh uses the figure material City already compiles.
- **Counts:** at most 150 figures in view on Low and 300 on High.
- **Memory:** under 0.5 MB in all, of which under 0.1 MB is geometry.
- **Truth tier:** `illustrative`, ambient, no on-screen label, not selectable.
- **Order:** Piedmont Park first, then the other downtown and Midtown parks, then the east side.

## What exists today

City already has walkers and cyclists downtown: `StreetFigures` (`web/src/city/street-figures.ts`), on
sidewalks and the Westside Beltline Connector, plus the High Museum visitors. They are illustrative, and
their pose is a pure function of the scene clock (`walkways.ts`, `travellerAt`). See
[the street-life note](log/ui/street-life/README.md).

Park people reuse their palette (`figure-looks.ts`), material and clock rule. They can't reuse the
batches: `StreetFigures` draws one instanced mesh per body part (8, or 9 with the museum seats). A batch
with no visible instance costs nothing (three.js r180 returns early, `WebGLBufferRenderer.js:21`), so
adding park people to those batches would switch on 2 to 6 draws in a park view with no sidewalk in frame.
That is the case today at both Piedmont views: all the figure batches have zero instances.

## Which parks

**Rule:** a named park area on a current board, at least 1 ha (pieces merged by name across boards), with at
least 100 m of walkable path inside. 24 parks pass. A "park area" is a board's `park` ground: OSM
`leisure=park` on the square boards, and Overture's `park` land use downtown.

| Park | ha | Path in park | Boards | Phase |
| --- | ---: | ---: | --- | --- |
| Piedmont Park, default City | 40.6 | 11.9 km (no cycleway) | midtown-central, midtown-upper, brookwood-south | 1 |
| Piedmont Park, east of x = 1800 | 26.6 | 6.2 km (1.7 km cycleway) | east-s3 to s5 | 3 |
| Centennial Olympic Park | 8.0 | 4.2 km | downtown | 2 |
| Pemberton Place | 7.9 | 1.2 km | downtown | 2 |
| Central Park | 6.5 | 1.4 km | midtown-south, north-band | 2 |
| Grant Park (the part on the board) | 4.2 | 0.6 km | summerhill-north, east-s11 | 2 |
| Tanyard Creek Park | 3.9 | 0.4 km | r16 | 2 |
| Rosa L. Burney Park | 3.6 | 1.0 km | summerhill-north | 2 |
| Home Depot Backyard, Renaissance, Rawson-Washington, Woodruff, Pardis, Capitol Hill, Georgia International Plaza, Midtown Green, Dale Way, Butler | 1.2–2.6 | 0.1–0.9 km each | downtown, Midtown, south, r16 | 2 |
| Morningside Nature Preserve | 12.9 | 2.1 km | east-s1, s2 | 3 |
| Freedom Park | 11.4 | 2.1 km | east-s7 to s9 | 3 |
| Historic Fourth Ward Park | 5.9 | 3.3 km | east-s6 to s8 | 3 |
| Orme, Springvale, Cabbagetown, John Howell | 1.2–3.1 | 0.4–0.6 km each | east rows | 3 |
| **BeltLine Eastside Trail** (not a park) | — | about 3.9 km | east-s5 to s9 | 3 |

Areas and lengths come from the staged board data at `0ba31b2e1`. They are what falls on our boards, not
official park figures. Building step 2 dropped **Pardis Park**: once sidewalks, steps and bridges are left
out it has 44 m of path, under the 100 m rule.

- **East rows exist only behind `?east=1`**, with one row resident at a time. So Fourth Ward Park and the
  Eastside Trail do not appear in the default City, and park people do not change that.
- **Left out:** parks with almost no mapped path (Winn Park has 26 m), and unnamed park polygons, since
  there is no name to check them against. 14 unnamed polygons are over 1 ha and have some path (the
  largest is 11.2 ha in east-s6); several run along cycleways. Step 3 can add the ones that prove to be
  parks.
- **A data limit:** the square-board extract reads multipolygon relations only for buildings
  (`king_memorial_context.py`), so a park mapped only as a relation is missing. Downtown comes from
  Overture and is not affected.

### Which paths

- **Walkers:** `footway`, `path`, `pedestrian` and `cycleway` runs, clipped to the park ring. Sidewalks,
  crossings (`sub` is `crosswalk` downtown and `crossing` on the square boards) and steps are excluded, so
  nothing doubles up with `StreetFigures`.
- **Cyclists:** `cycleway` runs, **and Piedmont's `pedestrian` ways** (3.5 km). The default City's part of
  Piedmont has no cycleway, so a cycleway-only rule would show no bikes in step 1. That bikes use those
  ways is an **estimate**, not mapped data. Downtown's own rule is different and unchanged: its
  riders use only the Westside Beltline Connector.
- **Eastside Trail:** match the name case-insensitively on "beltline eastside trail" (the data has
  "BeltLine", "Beltline" and "Interim" spellings).
- **Filters:** reuse `cityTravellers`' checks (not inside a building or a carriageway, no step steeper than
  1 in 4).
- **Bridges and tunnels:** phase 1 splits paths at them (Piedmont has 0.4 km on bridges). Phase 3 puts the
  trail's bridges on their deck heights, so people don't turn back at Ponce de Leon. The tunnel run at
  east-s9 stays empty.

## Draws and programs

### One kit mesh

One `InstancedMesh`, created at boot with a fixed capacity (150 Low, 300 High). Its geometry is a "kit"
holding every shape once: torso, head, legs, arms, bicycle and dog, **at most 180 triangles**. Each
instance says what it is:

| Attribute | Per | Meaning |
| --- | --- | --- |
| `part` | vertex | which piece of the kit this vertex belongs to |
| `lookOffset` | instance | clothes and skin row, as today |
| `gait` | instance (2 floats) | kind (walker, jogger, cyclist, dog walker) and stride phase |

The vertex shader collapses the pieces an instance does not use to a point, and swings legs and arms from
the phase. The CPU writes one matrix and two numbers per figure, where `StreetFigures` writes six matrices
per close walker.

**Programs are the second hard limit.** High's ceiling is 100. `docs/perf.md` records 100 at the Centennial
opener and the baseline below read 99, so there is at most one to spare and this feature should not take it. So the kit logic goes into the existing `figureMaterial(true)` patch. Today's figure batches have
no `part` or `gait` attribute, so they read 0, which means "always draw, don't swing". The old batches and
the new mesh then share one program. The first build must prove it by diffing `__perf.programs()` cache
keys with people on and off, and run the official `?open=centennial` check. The mesh is added to the scene
at boot, so prewarm covers it and nothing compiles late. Two details the build must get right:

- A new `InstancedMesh` starts with `count` equal to its capacity. Set it to **0** at construction, or the
  first frames draw every instance piled at the origin.
- Add its group to the lists in `city.ts` that hide moving things (beside `figures?.group`, including the
  white opening model's), or people would walk on the white model.

### What it costs per view

| View | Added draws |
| --- | ---: |
| Full board, day or night (High night is about 491 of 495) | **0**: every park is past the cut |
| Phone opener (backed off to about 3.7 km) | 0 |
| Desktop Centennial opener (1.3 km orbit) | +1 |
| Any park close-up | +1 |

The cut is the distance at which a 1.7 m figure drops under 1.5 CSS px: about 2.6 km on a 900 px-tall
desktop window and 2.0 km on the A16's 692 px canvas (City's lens is 22°). A count of 0 means no draw.
Figures cast and receive no shadows, like today's, so there is no shadow-pass draw.

**Checked on today's figures:** one live figure batch is one draw, with no second pass. Hiding them drops
the Centennial close view by 4 calls with 4 batches live (117 → 113 at 14:00, 133 → 129 at 22:00), and the
full board by 2 with 2 live (440 → 438, and 491 → 489).

**Optional offset (a decision for the coordinator):** move `StreetFigures`' two far-silhouette batches
into the kit mesh too. That saves 1 draw wherever both show today, including the full board. The costs:
the full board shows 323 + 7 far figures on High and 211 + 7 on Low, so at up to 180 triangles each in
place of about 40 it adds about 45k triangles on High and 30k on Low; the pool must grow by that many
instances; and distant downtown walkers look different. It is not in phase 1 unless asked for.

## Streaming, mounting and culling

- **The pool never grows.** Boards add and remove *paths*, not meshes. `addArea` registers a board's park
  runs, `unmountArea` drops them after the unmount succeeds, and only `mesh.count` changes. Downtown
  registers at boot. A mount or unmount can't add a draw.
- **Path table:** built per board when it mounts, from the `roads` and `ground` the board already holds, in
  idle slices of a few ms. Each run is at most 300 m, resampled every 4 m, with ground height sampled
  **once**. Per-frame code never samples terrain. (`StreetFigures` samples every traveller every tick,
  before culling; don't copy that.)
- **Culling order:** test each run's bounding sphere for distance and frustum, then evaluate only the
  figures on surviving runs.
- **Runs and turnarounds:** a figure walks one run of path and turns back at its end: the park edge, a
  bridge, a board seam (one crosses Piedmont at z = −3300), or 300 m. Culling uses the run's bounds.
- **Over capacity:** thin everywhere in view, don't pick the nearest. Lower the rank threshold until the
  visible figures fit (each run keeps a small histogram of its ranks, so this is a few additions). The
  threshold is then `min(density, what fits)`: when density falls, nobody new can appear, and the result
  doesn't depend on mount order.

## CPU per frame

Per visible figure: find the point on its run, add the cached height, write a matrix and two floats.
No allocation and no terrain sample. It updates every 80 ms on Low and 40 ms on High, as `StreetFigures`
does, and also whenever the camera moves, so **the worst case is a full update every frame while panning**.

A benchmark of exactly that work (node on the Studio, warmed up, 160 runs) gives:

| Figures, all in view | Studio, per update | A16 estimate (×6) |
| ---: | ---: | ---: |
| 150 (Low cap) | 0.012 ms | about 0.07 ms |
| 300 (High cap) | 0.027 ms | about 0.16 ms |

Treat these as a floor: a tight loop runs warmer than a frame does, and the ×6 factor is a rule of thumb,
not an A16 reading. Even at three times the estimate, 150 figures stay near 0.2 ms. For scale, City's whole
scene update reads 1.0 to 2.7 ms in the Low baseline below. The GPU also takes an 11 KB buffer upload per
update on Low, and about 80k vertices to shade at the cap.

**Gate for the build:** the park update takes **at most 1 ms on the A16** at the 150 cap, measured with
`?perf=run`, with `?people=off` (new, `?perf` only) for the A/B. The coordinator runs it on the device.

## Memory

| Item | Estimate |
| --- | ---: |
| Kit geometry (180 triangles, non-indexed) | about 30 KB |
| Instance buffers, 300 figures × 76 bytes | 23 KB |
| Path table, all 24 parks and the trail (about 56 km at 4 m, 12 bytes a point) | about 170 KB heap |
| Figure seeds | under 50 KB heap |
| **Total** | **under 0.5 MB** |

Geometry grows by under 0.1 MB. S6's Low street view has 9.4 MB of headroom, and row 1 stay already sits
near 190 MB, so the build must report both before and after. There are no textures beyond the 6×64 palette
City already has, and no new data files or downloads.

## Behaviour

All of it is invented, from a seeded table. Nothing measures how busy a park is.

- **Seeded:** each run's figures (kind, look, speed, phase, rank) come from `rng(hashStr(...))` on the
  run's geometry. The same data gives the same people.
- **Positions** are a pure function of the absolute scene time, so pause and scrub reproduce them.
- **Who shows** also depends on the scene's weather and, when the cap binds, on the camera and viewport.
- **Density** is a number from 0 to 1. A figure shows when its seeded rank is below it, so a change of hour
  adds or removes individuals without moving anyone else.

`density = hour × season × weather`, in Atlanta local time. The hour values are interpolated by the minute
between the middles of these bands, so people arrive one at a time and not in a block on the hour:

| Hour | 0–5 | 6 | 7–8 | 9–11 | 12–13 | 14–16 | 17–19 | 20 | 21–22 | 23 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Weekday | 0 | .15 | .45 | .35 | .60 | .45 | .80 | .40 | .12 | 0 |
| Weekend | 0 | .10 | .30 | .70 | 1.00 | 1.00 | .75 | .45 | .15 | 0 |

- **Season** (by day of year, smoothed): spring 1.0, summer 0.8, autumn 0.95, winter 0.55.
- **Weather:** rain scales by `1 − 0.85 × rain`, snow by 0.3, fog by 0.85. Darkness takes up to a further
  30% off, so early winter dusk thins the paths.
- **Cold:** temperature does not reach City, and observed temperature exists only at the real present. The
  winter season factor stands in for it. This is a deliberate simplification.
- **Weather source:** the `Atmosphere` that City is given (`rain`, `snow`, `fog`, `dark`), not the eased
  values or the drawn streaks (reduced motion hides the streaks). A condition picked in the weather menu
  wins, at any clock. Without one, the real present uses the observed condition (none if the fetch fails),
  and any other clock has no rain, snow or fog.
- **Shared links:** a link carries the clock and camera, **not the weather chosen in the weather menu**
  (`ui/share.ts`). A recipient at a pinned clock gets no rain, snow or fog, so more people
  than a sender who had picked rain. Hour, season and darkness still apply, and positions still match.
- **How many at peak:** one figure per 20 m of path on High and per 40 m on Low, then the in-view cap (doubled from
  40 m and 80 m on 2026-12-07, after the step 1 stills).
  The BeltLine Eastside Trail is denser: one per 8 m on High and 16 m on Low, about 10 m and 20 m shown on a
  November Saturday afternoon (coordinator, 2026-12-07: it is the city's busiest walk). The cap is unchanged, so
  wide views holding both thin the parks a little.
  The default City's part of Piedmont (11.2 km of routes) holds about 550 and 270 at peak, above the
  caps, so a view of the whole park on a weekend afternoon is at the limit.
- **Reduced motion:** figures hold still at their clock positions.

## Truth tier

- `illustrative` for presence, count, path choice, speed and appearance. Set `userData.positionTier`, as
  road traffic does.
- Ambient scenery: **no on-screen label, and not selectable.** If someone later makes a person selectable,
  the card says `illustrative`.
- The Key already lists walkers (`ui/next/panel.ts`); the About page's sentence (`web/about.html`) grows to
  name park walkers, joggers and cyclists and says counts follow an invented pattern by hour, day, season
  and the scene's weather. Rain being observed does not make the thinner crowd an observation.
- Nothing reads a live feed, and nothing suggests real attendance, events or opening hours.

## Look

- Low-poly and faceted, in the same 64-row palette as downtown's figures, with no logos.
- **Silhouette first** ([future-features](future-features.md#people-and-seasons-at-street-level)): at these
  sizes a figure is read from its legs' swing, its torso colour and a bicycle's two wheels.
- **Mix:** about 65% walkers, 15% joggers (faster, longer stride), 12% dog walkers (a four-legged shape and
  a lead beside the walker), and cyclists where the path rule above allows them.
- **Up close the kit is plainly simpler than downtown's walkers**: at most 180 triangles, with no
  backpack, no shoes and solid wheels. That is the price of one draw, and Centennial is where the two
  meet. Step 1 includes a side-by-side still for Sam to judge.
- Check the thin ink pass at 2 to 4 px: if figures turn into black dots, lighten the palette or raise the
  cut.
- **Later, same mesh:** people sitting on blankets on Piedmont's lawns would do a lot for "alive". It is
  one more kind in the kit, and not in phase 1.

## Phasing

| Step | What | Done when |
| --- | --- | --- |
| 1. Piedmont Park (default City) | Kit mesh, shared program, path table, density, Key/About wording | Stills by day, evening, rain and winter; the gates below |
| 2. Downtown and Midtown parks | Register Centennial and the other pinned-board parks; Centennial walkers only | Same gates; matched openers |
| 3. East side and Eastside Trail | East rows, deck heights on the trail bridges, trail bikes | Same gates with `?east=1`; S6 memory before and after |

**Gates for every step:** at matched views, people on against people off: at most +1 draw and 0 on the full
board; the same program keys; geometry within +0.1 MB; no new long task on mount; the A16 CPU gate; the
same clock gives the same positions, and a falling density never adds a figure (unit tests); nothing
shows on the white opening model.

**Overlap to settle:** [the Old Fourth Ward plan](landmarks/old-fourth-ward.md) says to propose trail people
before building them, comparing 20, 40 and 80 figures. This plan is that proposal: density follows path
length under the citywide cap. With one east row resident at a time, that is about 12 to 24 on High and
half that on Low per row's stretch of trail at peak. The
east-side owner should agree before step 3, and the future BeltLine rail work keeps its 4 reserved draws.

## Today's baseline

Measured at `0ba31b2e1` on the Mac Studio, from a frozen preview build, with the clock at
`t=2026-11-20T14:00:00-05:00&speed=0.001`, `?perf=run`, two runs each, 12 areas mounted. Scene data was
copied from the `east-s6` worktree, then restaged with `pnpm data:midtown && pnpm data:bake`.

| View | Query | Still |
| --- | --- | --- |
| Piedmont wide | `cam=1550,-3600,20,45,900` | [High](log/ui/park-people/before-piedmont-wide.jpg) |
| Piedmont close | `cam=1600,-3500,30,50,300` | [High](log/ui/park-people/before-piedmont-close.jpg) |
| Centennial opener | `open=centennial` | (the park is in the lower right corner) |
| Centennial close | `cam=-180,-696,0,50,500` | [High](log/ui/park-people/before-centennial-close.jpg) |

**Low**, at the A16's 384×692 canvas with 6× CPU throttling:

| View | Draws | Triangles | Programs | Geometry | Heap after GC | CPU update / render, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Piedmont wide | 55 | 1.11M | 81 | 153.7 MB | 288 MB | 1.9–2.7 / 3.7–4.9 |
| Piedmont close | 50 | 0.96M | 81 | 158.6 MB | 293 MB | 1.0–1.7 / 2.3–3.3 |
| Centennial opener | 167 | 1.73M | 81 | 142.4 MB | 278 MB | 1.6–2.0 / 4.3–4.5 |
| Centennial close | 87 | 1.80M | 83 | 134.4 MB | 277 MB | 0.8–2.1 / 2.3–4.3 |

**High**, desktop 1440×900 at DPR 2:

| View | Draws, 14:00 / 22:00 | Triangles | Programs | Geometry | Heap after GC | CPU update / render, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Piedmont wide | 109 / 125 | 3.77M | 96 | 223.0 MB | 359 MB | 0.5–0.7 / 1.1–1.5 |
| Piedmont close | 82 / 97 | 3.06M | 96 | 231.0 MB | 367 MB | 0.5–0.7 / 1.0–1.5 |
| Centennial opener | 198 / 226 | 3.75M | 99 | 207.6 MB | 343 MB | 0.7–0.8 / 1.2–1.5 |
| Centennial close | 117 / 133 | 4.03M | 99 | 207.7 MB | 343 MB | 0.5–0.6 / 1.0 |
| Full board, 22:00 | **491** | 6.95M | 94 | 207.3 MB | 344 MB | 1.1 / 2.4 |

**Frame time:** every run held 60 fps (p50 16.7 ms, p95 16.7–16.8 ms), which is the display's cap, so it
says only that the Studio has room. The CPU split swings by up to 2× between runs. Neither is an A16
frame time; that has to come from a device run through the coordinator.

At the cap the kit adds at most 27k triangles on Low and 54k on High, inside every ceiling at these views
(Low's is 2.06M).

## Questions for Sam and the coordinator

1. Are the counts right (150 Low, 300 High in view)?
2. Take the optional offset (distant downtown walkers join the kit mesh, saving 1 draw)?
3. Should the east side wait for step 3 as planned, or should the trail go second, even though it needs
   `?east=1` today?
