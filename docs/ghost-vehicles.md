# Ghost vehicles

Approved by Sam on 2026-11-27 for release 21: approaches 1 and 2 from the hidden-vehicles sketch,
with the track-window change from the same day.

1. **Ghost tunnels.** A MARTA train that City hides in tunnel shows through the ground as a flat
   silhouette of its real CQ400 cars: city-rail blue, a thin ink line, no windows or livery. Deeper
   runs are fainter, so the two levels at Five Points read apart (Blue/Green above, Red/Gold below).
   Each ghost train carries a short window of ghost track, 1.5 train lengths ahead and behind
   (120–320 m, sized on the whole consist), fading toward its ends. At night the fill stays blue, and the ink and track turn
   cream, matching the white placeholder's night look.
2. **X-ray.** The selected or followed train, bus or streetcar draws as the same ghost, in its own
   service colour with a soft outline in that colour, wherever it is hidden: behind a tower, under a
   deck, or underground. Only that one vehicle gets it. Its visible parts are left alone.

Positions are the existing live or timetable ones. The ghost changes no tier, and no card text.

## Where a ghost shows

A ghost covers exactly what City doesn't draw (`ghostHidden` in `city/trains.ts`): track inside its
line that `trackVisible` says is hidden. That includes tunnels and the spans City hides under a deck
or roof (`covered`, `roofed`), so a ghost never blinks out at a tunnel-to-deck boundary while the
train is still out of sight. To ghost tunnels only, also require
`al.coverAt?.(s) === undefined || 'open'` there (a look call for Sam).

A car straddling a portal is drawn whole, as before, and also ghosted with a per-instance clip plane
at the mouth (`carCover`), so its ghost starts exactly where the open part ends. As the train moves,
each car is drawn, ghosted or both, and never neither (the portal test in `ghosts.test.ts`).

## How it draws (no new program)

- **Batches.** Each source geometry is one `InstancedMesh` (`city/ghosts.ts`). Its geometry shares the
  vehicle's own position and normal attributes, so no vertex bytes upload twice, and adds a level
  and a clip plane per instance. Trains in tunnel use two batches (cab and middle cars) and the
  track window one, so the cost with nothing selected is at most three draws. A selected bus adds
  one, a streetcar up to three (its sections), and a rail car from another source one per geometry.
- **Program.** The batches draw with the bus material (`vignette/xcelsior.ts`) and its `ghost` uniform
  at 1. That program is already compiled at boot on both tiers, instanced and custom-keyed. Its ghost
  branch discards the clipped side and writes only a code, level / 16, into the scene target's alpha.
- **When.** From `scene.onAfterRender` during the scene pass, after the transparent objects, while three
  still holds the scene's lights (the program key matches). The batches sit in the scene with no
  instances while three walks it, which uploads their buffers but draws nothing. The hook resets
  alpha to 1, then draws with an alpha-only write mask and MIN blending: the lowest level wins
  where ghosts overlap, and each pixel takes one code however many faces cover it, so inner
  detail never shows. It syncs three's blending and colour-mask state first and restores what it
  changed by hand.
- **Look.** The ink pass (`vignette/ink.ts`) reads the codes: it fills each level in its service colour,
  under the scene's own lines (see-through), and outlines levels 1–9 where the code changes. For the
  x-ray it rebuilds the surface point from depth and skips pixels within the vehicle's radius of
  its centreline (`pushCarEnds`), sized from the car's own geometry: those are the vehicle's own
  visible faces. The test is a body, not a ball, so a deck just over the roof still shows the x-ray.

| Level | What | Fill | Line |
|---|---|---|---|
| 1–3 | X-ray bus, streetcar, train | its service colour (`MODE_COLOR`: bus teal, streetcar blue, city-rail blue, intercity violet), 50 % | its colour |
| 4–9 | Train in tunnel, shallow to deep | city-rail blue, 56 % to 26 % | ink (cream at night) |
| 10–15 | Track window, at the train to its ends | city-rail blue (cream at night), 60 % to 15 % | none |

Ghosts draw only while ink runs and colour is up: not during the opening's white stages, beyond
ink's 4.2 km fade (the default far view) or with `?perf&nopass=ink`.

## Switches

- `?perf&ghost=off` (also in dev): no ghost layer, for same-build A/B runs.
- Dev: `__cityDev.ghosts.enabled = false` turns ghosts off in a running page, for matched stills.

## Known gaps

- The North Line in Midtown and the Brookwood cars have no tunnel ghosts. They x-ray when selected
  while drawn, but a North Line train that its own portal has dropped isn't ghosted.
- Ghosts show through buildings in front of a tunnel as well as the ground. That is the x-ray reading.

## Ghost platforms (2026-11-28)

Sam: no cutaway (he pictured a soft fade around the train, not a cut; #740 is closed and its branch
kept). Instead, stations get platforms in the same outline look.

- **Which stations.** The below-grade stations on the board from
  [`underground-stations.json`](underground-stations.json), in
  `web/src/city/fixtures/underground-stations.json` (a compact copy that a test re-derives). This PR
  covers the stations the downtown ghosts already reach: Five Points (both levels: a centre island
  and side platforms on each), Peachtree Center (island, 36.6 m deep) and SEC District (island). The
  North Line stations (Civic Center, North Avenue and Midtown, all side platforms, and Arts Center)
  need North Line tunnel ghosts first (next PR).
- **When.** A station's platforms show when a ghost train's track window reaches them, and with the
  selected train's (its x-ray has a window). Not in the default view (ink is off at 5.5 km).
- **Depth (estimated).** A ghost's track descends gradually from each mouth to the platform level
  (`ghostProfile`), stays level along the platform, and never rises above City's profile. It is held
  at the drawn height for a car length inside every mouth, so a straddling car's ghost half keeps the
  drawn car's pose. A tunnel with no station of known depth keeps its profile exactly.
- **Island spacing.** At an island station the two ghost tracks part to the mapped spacing (at least
  7.4 m: a car each side of the island), easing over 80 m beyond the platform ends. This also happens
  only in tunnel, after the held car length.
- **Berths.** Where the GTFS stop lies apart from the mapped platform (Peachtree Center's is about
  150 m south), a timetable train calling there is drawn inside the platform, as at King Memorial.
  The easing reach is at least twice the shift, so the drawn train never moves backward. Live trains
  are drawn as reported.
- **Codes.** The table widened to k/64. Each depth class has a train code and its platform one above
  it, so a train is outlined on its own platform and a shallower level covers a deeper one. A
  platform takes one code, from its depth at the centre.
- **Cost.** One more draw (an instanced box batch of 6 m segments), 0 programs. Ghosts now skip
  trains out of view (their window's reach included); the selected train keeps its x-ray.
- **Truth.** Layout and depth are ambient, with no on-screen tier. Key and About say they're estimated.
- **Switch.** `?perf&ghoststations=off` (also in dev): #737's ghosts without platforms or estimated
  depth.

## North Line tunnel ghosts (PR B, 2026-11-28)

City draws the North Line only where it's open, by its portal near Brookwood, and drops cars past
the mouth (`midtown-marta-rail.ts`). PR B gives CityTrains a ghost-only alignment for the tunnel
under Midtown (`north-ghost.ts`), from downtown's train edge (z = −1300) to the portal (z ≈ −5145), so
its trains ghost as everywhere else, with their track windows and the four stations' platforms:
Civic Center, North Avenue and Midtown (side platforms) and Arts Center (island).

- **Centreline.** The longest Red Line GTFS path's shape, from the first to the last point beside a
  mapped North Line tunnel way (`inMappedTunnel`, the same claim follow makes).
- **Ghost-only.** Hidden end to end, and CityTrains never draws a car or track on it
  (`ghostOnly`). Its trains are placed out to the square board's extent. The ghosts there clip to
  four board-wide planes (still the bus program's plane count). Batches are kept per clip set, so a
  batch made at boot with downtown's edges never clips them.
- **Depth (estimated).** None of these stations has a sourced depth, so the track runs at the
  schematic layer −2 depth (16 m) under the ground. It eases up to 6 m over 150 m at each end of the
  tunnel, so it meets downtown's tunnel and the drawn track by the portal without a step. The ground
  comes from the white placeholder's baked grids, which cover every area, loaded or not.
- **Seam.** Where downtown's tunnel meets this one at z = −1300, a consist's cars beyond its own
  alignment's end aren't ghosted until it crosses, a few seconds at line speed.
- **Switch.** `?perf&northghost=off` (also in dev).

## Whole underground routes (Sam, 2026-11-28, replaces the track window)

When a train on a line is ghosted, that line's whole underground route draws as ghost track: both
tracks along every hidden span of each alignment its trains run on, portal to portal, with all the
stations' ghost platforms. A route's alignments come from its GTFS shapes (located every 40 m, once per route per
40 m cell, about 1,300 lookups whenever the tracks change), so Red's route spans downtown's
north-south tunnel and the North Line under Midtown even when no Red train is on one of them. Dashes (every 10 m) fade
with distance from the camera, not from the train: a step fainter every 300 m past 400 m. The selected
train's route draws a step stronger. Dash matrices are built once per alignment. Codes are recomputed
only when the camera moves to another 40 m cell, so a moving train changes nothing. Same batches, no
new calls. Default views are unchanged (ghosts build only while ink runs).

## Only the selected train (Sam, 2026-11-29; supersedes ambient ghosts)

Sam: "even if the camera's near the train, I wouldn't expect to see them. I'd only expect to see them if they had
been selected underground." Underground and covered trains no longer draw as ghosts on their own:
- Only the selected (or followed) train is ghosted: #737's x-ray, every car, riding the estimated depth profile.
- Its whole underground route shows with it, portal to portal, with its stations' platforms (the section above),
  from wherever the train is.
- Deselecting removes all of it. Selecting a train that's already underground, from its card or search, shows it
  on the next frame.
- The depth-cued tunnel codes (8–23) are now used only by platforms. Trains draw as x-ray (code 3).

## Freight under covered spans (step 3b, 2026-11-28; whole route 2026-12-01)

CSX freight is drawn only on its drawn treads. Each covered span (gulch-undercroft's covered-span.ts) ends the
tread at the back of its portal's recess, so a passage's cars disappear under the Courtland, Five Points, Gulch
and CTR lids. While the downtown freight train is selected or followed, CityFreight places those cars as
ghosts, in rust, using the same ink look as #737. Unselected, nothing draws.
- **Placement:** from its own passage chainage (`at`), in the gaps between drawn sections. Cars ride the covered
  run's track, linear in chainage between its mapped mouths, blended to meet both drawn tread ends exactly. A car
  astride a mouth keeps the gap side of that section's own cut plane. A car longer than its cover gets none.
- **Codes:** 24 and 25 on alternate cars, so the ink outlines every break (seen along the track, a box's end face
  covers a plain coupler gap). Translucent fill: 0.45 by day, 0.5 at night.
- **Whole route:** every cover on the route shows its track, portal to portal, wherever the train is (Sam,
  2026-11-29, as for MARTA routes). Dashes in code 28 (above the cars' codes, so a car wins over the track
  beneath it): rust by day, cream at night like the MARTA route dashes. Built once.
- **Proxy boxes** (final), 1.6 m short of each car: one batch. With the dashes (freight's own clip set, so their
  own batch) a selected freight train costs +2 calls at most. `?freightghost=real` (dev or ?perf) draws each
  kind's own shape (a batch per kind; wells keep the box, since their load can't ride a ghost batch). `off`
  draws none.
- **Truth:** freight stays `illustrative` on its card, including while it is wholly under a cover (follow keeps
  it, sliding the aim from the tail going in to the lead coming out). A ghost adds no claim.
- **The NS span** under Georgia International Plaza carries no illustrative freight, so it has no ghosts.

Not in 3b (coordinator, 2026-11-28):
- **Buses and cars:** no bus runs in a road tunnel, and a blink under a bridge deck isn't worth a call.
- **Amtrak:** has no covered span.
- **Streetcar:** never hidden. The only cover is the Connector viaduct over Edgewood.
