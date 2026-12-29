# Phipps Plaza in the City strip (flag off)

28 December 2026 · Refs #1309 and #1228. Branch `samsolomon/phipps-city`. **Rendered from a scratch strip bake. The shared integration bake and pin are still the lead's, and these numbers are not from it.**

## Price, per view

Triangles and bytes are counted from the built geometry in `phipps.test.ts`. Draws and programs were measured in the scratch build, in views of Phipps and not at the join. The Lab model is in [sonnet-malls-phipps](sonnet-malls-phipps.md).

The form depends only on the camera's distance from the site centre: near inside 1.8 km, far again beyond 2.1 km. That is **not** only Phipps views. Buckhead station and Lenox Square are about 750 m from Phipps and Lenox station about 940 m, so their ordinary views load Phipps near, and the Lenox and Phipps near forms are then resident together.

| View | Phipps form | Triangles Low / High | Draws | Geometry, two copies |
|---|---|---:|---:|---:|
| Join (4.5 km), Lindbergh (3.4 km), strip-wide | far | 106 / 106 (cap 110) | +1 | 0.02 MiB |
| Phipps, Lenox Square, Buckhead station, Lenox station | near | 2,584 / 4,444 | +1 | 0.43 / 0.74 MiB |
| GA 400 mid-strip | by distance | either | +1 | either |

No new programs or textures. The 1,800 / 2,100 m radii are my estimate (a 2 m rooflight is about 3 pixels at 1.5 km), not a measurement. Whether to shrink them is the lead's call.

Join baseline goes from 1,477,901 Low / 204 draws to about 1,478,007 / 205. No credit is claimed for the removed generic shells until a bake diff measures it.

One mesh is visible at a time (`strip-landmark.ts`): far beyond 2.1 km, near inside 1.8 km. The near form is built on approach, charged to the strip ledger, and disposed on leaving; if the ledger refuses, the far form stays. It keeps the Lab's stucco and brick surfaces on City's surfaced static-landmark material. The lead wants them dropped only if a matched still at 150 m cannot tell. Night windows and the dome are a vertex-colour boost standing in for the Lab's lamp mesh. It takes shadows and casts none, like the strip's other buildings, and does not darken in rain.

## Measured in City (scratch bake, headless Studio, clock pinned to 8 January 2027)

- Each view adds one draw; the near form holds 2,584 Low / 4,444 High triangles and the far form 106. Phipps's material reuses programs that other materials already use; total programs in these views (and the street-level ones) were 82 at most on Low and 96 on High (one view; ceiling 100).
- The near form's ledger reservation loaded in near views and was released in far views.
- There were three scratch bakes (the second for the seventh shell, the third for the street level). The third is kept for the review round and deleted after it. **The integration bake and pin are the lead's and are open.**

## Stills

High and Low, 14:04 and 21:11, rendered on 28 December (hotel entrance just after).

- [Matched to the dusk photo](../log/phipps-city/match.webp), camera `2600,-11070,122,72,300`. Compare the Beck Group [dusk photo](https://www.beckgroup.com/?p=181096) (`PhippsPlaza_MixedUse_01`).
- [Street level](../log/phipps-city/street.webp): south, Peachtree, Saks east, north, Nordstrom, fitness club, hotel podium and roof pools; High day, Low day, Low night. The Saks south and west and office doors are in no still.
- At normal viewing distance no still shows the hotel canopy; the close view is dark on dark.
- [Hotel entrance](../log/phipps-city/hotel.webp), rendered from near street height after its direction was corrected (see below). The hotel view in the street-level composite shows the podium only and predates that change.
- [Across the swap](../log/phipps-city/swap.webp), 1,750 m (near) and 2,150 m (far).
- A sheet with each photo beside High and Low stays on the Studio, outside the repository.
- No full-night photo of the group was found, so window occupancy and the glowing dome are estimates.

The night stills use `d567d19eb`'s warmer shared glow, applied for the render only; this branch still has the old constant, with which lit panes read flat grey. On 29 December it is on `origin/samsolomon/lenox-square-city`; this branch has not been rebased onto it.

## Coordinator answers, applied

- `2b2ea352` (Life Time Parking) is a seventh skipped shell and the Lab's restaurant wing is back. In City only it has warmer walls and a lit glass band, because the Lab's near-black read as a blank block.
- The far form has one lit band per tower face and a lit rotunda patch (now 106 triangles with the restaurant wing). It no longer goes dark at the swap, but it is visibly dimmer than the near form, which has many windows; matching it needs far more triangles than the far form holds.

## Seen and not changed

- The mall's own entrance pavilion in the [2025 front photo](https://www.flickr.com/photos/arbron/54692728836/) is in City only, not in the Lab model.
- The hotel's shaded side is nearly black by day.

## Street level (City only)

`phipps-street.ts` draws it when City passes a site; the Model Lab output is byte-identical to `94eece258`, so the Lab still shows the old brick band and thin pools. Changing the Lab too is the lead's call. Entrance positions are OpenStreetMap `entrance=main` nodes (© OpenStreetMap contributors). Every front is solid massing, so Low and High read alike.

| Front | What is drawn | Source, seen 28 December 2026 |
|---|---|---|
| South atrium | charcoal gabled pavilion, black canopy, terrace roof, upper window band | [2025 photo](https://www.flickr.com/photos/arbron/54692728836/); Street View, [capture January 2026](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.852186,-84.363252&heading=34&pitch=8&fov=90) |
| Peachtree Road | tall pale entrance slab, dark and white box shopfronts, columned loggia | Street View, [capture February 2026](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.852147,-84.360816&heading=305&pitch=5&fov=80) |
| Saks east | white four-column portico | Street View, blurred tiles; proportions estimated |
| North atrium | red brick surround, small gable | Street View, blurred tiles; proportions estimated |
| Saks south and west, Nordstrom, office tower | canopy and glass | OSM position only; no usable photo |
| Fitness club | west-corner doors, glass and canopy under the piers | [2022 aerial](https://atlanta.urbanize.city/post/life-time-buckhead-photos-gym-offices-rooftop-beach-club-unveiled) |
| Hotel | porte-cochère; grey gridded podium to 13 m | OSM position; [Street View, July 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.853955,-84.364003&heading=75&fov=90) for the podium |

The brick band and the uniform windows are gone from the mall walls; elsewhere they are blank pale stone. The fitness club's roof has two 28 m by 9 m pools, a pale deck, a shade roof and a brick pavilion, from the same aerial. The hotel's blank base was partly a bug: its windows began 7 m above the highest corner, about 8 m up on City ground.

Two mapped entrances are left out: (105, −61) lies inside the north block, and (−72, 5) is against the fitness block. **No night photo of any entrance was found**; lit glass is illustrative. The hotel's porte-cochère first faced into the hotel and was buried; `ccebcb006` has that fault and the next commit corrects it. The office tower's doors faced a few degrees off their wall, leaving part of the glass inside it; they now face square to it. The door test reads the lit glass itself, on both tiers, and fails for any of the ten without it.

## Datum

Roofs are 3DEP absolute heights (294 m NAVD88 frame), so they are not hung from a footprint corner. The pinned strip terrain was compared with the Lab ground grid on its 60 m nodes: within 0.6 m on the western rows of nodes, up to 3.3 m elsewhere. On the west side the ground is about 3 to 4 m below 294 m. City takes each door's sill from City ground at the door; tests check all ten on both tiers and that each faces out of its building. The city ground is a 30 m sample of the pinned bake in `phipps.ts`. One other City difference: the parking deck stops at u −137.

## Generic footprints in leaf 0/41/26

| Overture id | What | Decision |
|---|---|---|
| cb113932 | Phipps Plaza, the 39-vertex ring | replace |
| 25008df7 | One Phipps Plaza | replace |
| a68b86e3 | Nobu Hotel | replace |
| 7100b1e3 | Life Time | replace |
| ca6c0ab9 | curved parking deck | replace with the Lab's rectangle, cut at u −137 (not the curved outline) |
| 2aa30ec9 | Nobu pickup roof | replace (inside the Nobu outline) |
| 2b2ea352 | Life Time Parking, 4 floors | replace (coordinator, 28 December); the Lab's restaurant wing stands there |
| 53b8570c | 20-floor building inside the Lab deck rectangle | keep |
| af6d8620 | Atlanta Fire Station 3 | keep |

## Open

- The seven ids are in `pipeline/scripts/tile_strip_skip.json`. The lead runs one shared strip bake and pin at integration. **Deploy note:** this needs that bake, repack, pin and `web/dist` rebuild; on the old pin the model draws over the generic shells.
- `phippsCityGround` is a copy of the pinned terrain (`phipps-ground.json`). `test_tile_strip.py` now holds it to each bake's leaf 0/41/26 within 0.3 m, so a rebake that moves that ground fails the staged tests.
- `04b8cf8fd` (the staged building count) is shared pipeline; the Lenox branch does not have it, and the integration bake's staged test fails without it.
- **Open:** night lighting across the near/far swap (1.8 to 2.1 km) on the integration pin, with the shared glow merged. It waits on the lead's bake.
- Not checked: rain (Phipps does not darken while the strip's masses do), the join budget run, heap, a phone, the near/far switch in motion, a ground audit, and the build on the integration pin.
- Heavy runs, all under the lock, finish times on 28 December: strip-off app builds (18:15; the first found `phipps.ts` running code at module load, then 0 leaks in 45 outputs), scratch bake (18:27, stopped at the staged building count, now allowed for; 20 tests passed when resumed, 18:43), stills and counts (18:58), glow rebuild and stills (19:03), tests, second bake and first retry (about 19:25 to 19:45), then tests, tsc (314 passed, 5 skipped), strip-off (0 leaks in 45 outputs) and final stills. The staged strip tests (21, including the new ground check) passed on the second bake. For the street level: strip-off (0 leaks in 45 outputs), a third scratch bake (21 staged tests passed), stills, a queued re-render with pulled-back cameras (22:08), and two rounds of strip-off check, rebuild and hotel stills.

## Low night panes

On City's Low the office tower drew 6 floors by 12 m bays and the hotel tower 3 rows, so each lit pane read as a large orange block. They now draw 13 floors by 9 m bays with narrow panes, and 6 rows. That change took the near form from 1,992 to 2,552 Low triangles (reservation 2,600) with High, the far form, draws and programs unchanged, and the Lab model is untouched. Stills beside the neighbours, 21:11: [Low](../log/phipps-city/night-low.webp), [High](../log/phipps-city/night-high.webp), camera `2700,-11000,122,68,750`, cropped on the left to leave out the title card and the notice. They are built from the integration `bake1/input2` data, and the "ground colours couldn't load" notice there is a pin mismatch (lead). The earlier composites above predate this change.

## Codex round 2

City's far form now draws the restaurant wing, whose baked shell is skipped at every range: far 96 to 106 triangles, so the reservation is 110. The club's shade roof stands on four posts: near +32 triangles on both tiers (2,584 Low of 2,600). [Club by day, Low and High](../log/phipps-city/club-day.webp), 150 m. No new draw or program; the Lab model is unchanged.
