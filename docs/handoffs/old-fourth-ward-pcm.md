# Old Fourth Ward item 3: Ponce City Market, step 2 (2026-12-07)

Owner: the east-s6 agent (worktree `east-s6`, branch `old-fourth-ward-pcm`). Coordinator: the Air
City-view agent. PR to main, not merged until the coordinator's go.

## Done

- `web/src/city/ponce-city-market-roof.ts`: the rooftop sign (amber at night), Skyline Park and the
  tents as plain massing, parapets, and the courtyard (lawn roof, painted front, pergola terrace).
- `web/src/terrain/eastside-trail.ts`: the footbridge to the BeltLine holds its level to the bank.
- Sources, estimates and what is left out: `docs/landmarks/ponce-city-market.md`, "Step 2".
- Stills: `docs/log/old-fourth-ward-pcm/`. Cameras (`?view=city&east=1&dev&mindist=20&cam=`):
  south `2372,-2104,0,62,360`, above `2384,-2074,0,35,420`, courtyard `2367,-2065,0,45,210`,
  footbridge `2483,-2083,-70,55,150`, landing `2490,-2082,160,45,45`, Ponce front
  `2388,-2133,180,66,300`.

## Cost

No new draws or programs: High night full board with `?east=1` stays at 484 (ceiling 495), and the
views with S6 mounted draw what main draws. Geometry +0.1 MB. Low tour with `?east=1`: 178.7 MB at the
z −3300 street view, 183.4 MB at its highest (the R16 leg).

## Deploy

`pnpm data:bake` (terrain code changed) and a rebuild of `web/dist`.

## Next

Item 4, the buildings beside it. Also asked for: the stray ink line on main, as its own small PR.
