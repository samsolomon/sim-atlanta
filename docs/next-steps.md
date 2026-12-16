# Next steps (stopping point, 2026-11-26)

Where the project stands and what comes next, in priority order. Written at the end of
2026-11-26, right after release 19 went live. All Studio agents are stopped. Each has a handoff in
`docs/handoffs/` with its branch, head and exact next step.

## Live now

**Release 19** (`92e71e45`, Worker version `2d07942e`):
- the north expansion and the Connector repairs (Sweet Auburn, the Jackson Street bridge, Freedom Parkway, the Capitol Gateway lid and tunnel, Ellis);
- loading fixes, so there are no multi-second freezes after ready;
- far-board, light pools, the semi, the Model Lab cleanup and the F-150 in the Lab;
- baked ground for Brookwood South.

**Rollback:** release 18 (`6c5aa4e6`).

## How we work now (decided 2026-11-26)

- **Release train.** Ship whenever main reaches a stopping point and the release is no worse than live. The coordinator deploys without asking, and Sam reviews afterwards in Orca tabs.
- **Checks sized to risk** (`docs/review-charter.md`):
  - CI (`.github/workflows/ci.yml`) runs tests and the build on every PR.
  - The other model reviews each PR with `pnpm review`. The coordinator does a final check and gives the merge go.
  - `pnpm test:perf` runs only for new meshes, materials, programs or per-frame code.
  - The full packaging pass and the device A/B run once per release.
- **Budget reserves:** Low geometry 25 MB, High programs 10, High night calls 40. Until a reserve is restored, a PR that adds to a budget already inside its reserve must offset its own cost in the same PR. #708 encodes this.
- **Quiet agents:** they message only for decisions, blockers and completion. A fresh session starts each new task from a handoff.

## Priorities

### 1. Small and ready (release 20)
1. **Remove "Frame the full board" from the menu.** Add a **Retry** link to the top-left area-failure notice, the "Could not load the north section…" messages, so a failed area can still be retried. Update the messages that point at the menu. Sam approved this.
2. **Radio: Next starts playback.** Pressing Next on the radio while it's off should start playing the next track, not just change the track silently. Sam reported this.
3. **Merge the ready PRs:**
   - #708, budget reserves: needs its `test:perf` run.
   - #707, the weekly feed watcher.
   - #711, the integrator handoff.
4. **Park baked ground:** turn it off by default and stop shipping the bake files (1.9 MB Low and 4.0 MB High per visitor for a 0.5 s post-ready gain). Keep the code and the CI bake step for future heavy areas.

### 1b. Live MARTA motion smoothing (high: live trains are the core of the site)
The branch `samsolomon/live-marta-motion` (8 commits, 2026-11-24) was never opened as a PR. It smooths live trains between position fixes: cruise speed carries through known moving fixes, braking has a bounded tail, and a late fix holds the train. Its Codex agent was closed in the 2026-11-26 Studio cleanup, and the branch is on origin.
- Rebase it onto main. Main has changed a lot since: follow, sliced builds, light pools, Connector traffic.
- Check it against the live feed and the replay fixtures.
- A review (`pnpm review`), then a device check.

### 1c. PR backlog triage
About 75 older PRs are still open, mostly building skins from 2026-11-24.
- **Approved by Sam but never merged:** #594, #604, #627, #632, #481, #521 and #542, plus #404 for the Model Lab only.
- **Merge path:**
  1. Rebase each.
  2. Run one batch `test:perf`.
  3. Each must offset its own cost under the budget reserves.
  4. The coordinator does the final check.
- **The rest:** sort into merge, rework or close. Many are stale against main.
- **Superseded branches with no PR:** the `study/*` branches from the north expansion, `traffic-wheel-plane`, `aligned-vertices` and `far-landmark-merge`. They can be deleted from origin once confirmed, since copies are in the Studio archive bundle.
- **Branches with real unmerged work and no PR:** `footpath-rail`, `phone-single-pass`, `langdale-hall`, `emory-faculty-office`, `ellis-six-bay-wip`, `wd-grant-building`, `skyline-medium-handoff` and `ansley-tee-legibility`. Check each and open a PR or close it.

### 2. MARTA timetable expiry (deadline: ship by about Dec 8)
MARTA's published feed ends **2026-12-11**, and no newer feed existed as of 2026-11-26. Sam decided that past a feed's end, City repeats the last published week labelled **inferred**, never scheduled:
- The card reads "Inferred from MARTA's last published timetable (ended Dec 11)".
- The scene word stays honest.
- Fix the notice that says "showing the timetable" when nothing is shown.
- Live MARTA keeps priority.

The coordinator checks the wording before merge. The feed watcher (#707) opens an issue when MARTA publishes a new feed.

### 3. The phone: the boot freeze
The biggest phone problem left is about 10 s of frozen page before ready (iPhone 15 Pro). At 6x it's two single tasks: `stage:terrain` (2.7–3.0 s) and streets and freight (1.2–1.3 s).
- **The fix:** slice them like area builds: yield between landmark builders, and use the existing step forms for terrain, batches and transport.
- **Where to start:** the profile is `~/Developer/sim-atlanta-boot-profile-f0c5ef55/PROFILE.md` on the Studio, and the integrator handoff has the plan.

### 3b. The phone: near-house builds freeze a moving camera
`HouseTile.ensureNear` (`web/src/city/house-lod.ts`) builds a tile's near houses in one go inside a render frame: one a frame, no slicing. It is on main with or without streaming.
- **Measured (2026-12-03, A16, `route:row1visit`, flip build 75853f69):** the three tasks on the way back north (about 50, 55 and 58 s into the sample) were 116–518 ms. At 6x on the Studio each is 170–220 ms, almost all `buildingSteps` and `dressRoof`, and the same tasks appear with `stream=0`.
- **Fixed (2026-12-04), A16 check pending:** the near build runs through the slice budget (2 ms a frame while the camera moves), one tile at a time, with the far houses up until it is complete. On the Studio at 6x, `route:row1visit` has no task over 100 ms (longest 56-62 ms; 738 ms with `?slice=0`). Near houses arrive up to 0.9 s after they are wanted, no closer than about 790 m while approaching on that route. The build's finish is split into three steps (`vignette/world.ts`); its longest, making the geometry and its normals, is about 31 ms at 6x (it was one 48-53 ms step).
- **For stills:** `?slice=0` builds in one task as before; otherwise wait for `__perf.building === 0` and then two more frames (the near houses show on the next render).

### 3c. The phone: a return-leg stall with a major GC in it (low priority)
On the A16, `route:row1visit` has a task of about 500-670 ms on the way back, with streaming on or off.
- **Measured (2026-12-03, flip build 9fbad0ef, one tab, five alternating pairs):** each task over 450 ms contains one major GC. Streaming on: 576 ms (GC 119), 485 (105). `stream=0`: 670 (157), 673 (133).
- **The other ~400 ms, most likely 3b (Studio profile, 2026-12-04):** at 6x, each long task on the way back is one near-house tile built inside a render frame (`ensureNear`): 156–181 of 185–241 ms at about 49, 54 and 58 s, two runs. One of those six held a major GC (21 ms). On the A16, 3b's builds at those times run to 518 ms, so a build plus a major GC fits the 500–670 ms. Inferred for the phone: no CPU profile was taken there. No separate stall was found, so fixing 3b is the fix here.
- **Files:** on the Air, `~/Developer/sim-atlanta-releases/gc-trace/`.
- **Not blocking** release 29 or streaming.

### 4. The Connector: road kit (`docs/road-kit.md`)
Draft #710 is part 1 (overlaps, merge and diverge with one surface owner). Its next step is in `docs/handoffs/studio-connector-repairs.md`. Then:
- part 2, parapets, at 0 net draw calls (High night is at 629/630);
- part 3, abutments and one profile per structure, which fixes the Ellis to Sweet Auburn 2.2 m step;
- part 4, lane tapers;
- part 5, piers;
- part 6, paint.

**Washington Street bridge:** comes after part 3 (`docs/washington-street-bridge.md`). Sam approved building it.

### 5. Scaling to the full square (`docs/scaling-plan.md`)
- **The finding:** memory is the wall. A phone holds about 20 km² at full detail, which is today's board, and the target is about 1,239 km².
- **In order, before any further expansion:**
  1. Increment 0: a device A/B (draft #709, the `hidelm` switch) to learn whether triangles, glass or shading is the real phone cost.
  2. Restore headroom: night windows, programs phase A, freeing and packing near houses.
  3. Area unload. The plan lists 5 undo gaps in main.
  4. A coarse horizon LOD about 20x lighter per km² than far-board's boxes.
- **Streaming rule (Sam):** the far version may show first, with detail streaming in, but there must **never be empty squares**. Every area always has at least its far or coarse form drawn. Unloading drops an area to far, never to blank, and loading starts from far. Make this a test.
- **Next expansion:** not before road kit parts 1–3 and area unload, or its roads and rail structures will need rework. Realistically release 22 or 23.

### 6. Vehicles (`docs/handoffs/studio-vehicles.md`)
1. **#706, the F-150 in traffic:** a draft. It was reworked to one mesh (0 draws and 0 programs). It needs tests, a City still, a review and `test:perf`.
2. **Next models,** each in the Model Lab first for Sam's approval: Model Y, Rivian R2, and a Waymo-style robotaxi (an I-Pace-like crossover with a roof dome, no branding). No logos or lettering.

## Open PRs at the stopping point
- **Ready:** #708. (#707 and #711 merged after this list was written.)
- **Drafts:** #706 (F-150 traffic), #709 (`hidelm` switch), #710 (road kit part 1).
- **Older PRs waiting on decisions:** #404, #427, #663, #665, #681, #435 (streaming prototype, approved; to be rebased), #541 (road vehicle variety, partly superseded by the semi and the F-150).

## Known issues (tracked, not blocking)
- **Ellis side walls:** draw as short uneven pieces (road kit part 2).
- **Default view on the iPhone 15 Pro:** a few fps below release 16 (about 23 vs 25), GPU-side.
- **Far-board night windows:** reshuffle slightly at the 14 km switch on stepped buildings.
- **Capitol tunnel nits:** listed in `docs/road-kit.md`.
- **A flaky test:** the road-semi test can time out under heavy load (4.8 s against 5 s).
- **Capitol/Pollard kerb dots (parked 2026-12-03, row 1; in the default view since #816):** a row of dots each side of the approach. Best guess: the approach's kerb faces seen edge-on, under a pixel wide. Camera: `?view=city&cam=353.6,1199,0,45,150`.
- **Capitol/Pollard faint line (parked 2026-12-03, same camera):** across the road above the crosswalks, z 1185.8. Best guess, not confirmed: a hairline where two Capitol Avenue ways meet over a mapped crossing way, showing its concrete. Evidence for both: `docs/handoffs/studio-road-kit-approach-handover.md`.
- **Row 1, Hill Street bridge ends: ragged road paint (road kit's, ticket only; nobody is on it):** stair-stepped ground paint, about 0.49 m a texel, where the crisp deck meets the ground. It's there with the seam blend off too. A real fix is draped approach geometry at crisp deck ends. Views: [both ends](log/streaming/row1-hill-bridge-ends.jpg), `?view=city&q=high&cam=1135,1170,0,55,150`; [one end close](log/streaming/row1-hill-bridge-end-close.jpg), `__setView(0,45,150,1134,1132)` on a dev server.
- **Row 1, Cherokee Avenue night glow (low priority; left as designed, 2026-12-04):** the city-wide underpass pavement lights (`terrain/underpass-lights.ts`) spill past this narrow deck. A possible future change is to trim the pools to the deck, which changes every underpass and needs a bake. Camera: `?view=city&cam=1685,1167,285,62,180` at night.
