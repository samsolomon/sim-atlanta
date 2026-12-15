# MLK link ramp: the steep jump in the lane opening

Branch `mlk-link-ramp`. Aimed at release 51, not blocking it. The coordinator owns the merge.

## Cause

The MLK southbound ramp is at MLK's level where it meets the street (lidar 312.9-313.4 m in
`ramp-register.json`). Its deck was drawn 2.5 m into way 755543583. The last 4.5 m, OSM
1278959969, is tagged `bridge` because it sits on the MLK deck, so City gave it an inferred deck
that started on the trench floor (304.9 m) and climbed to the MLK deck. That was the dark slab.
#980 then left an opening in the abutment face for it, and one at Piedmont for the Baker exit
(38974051). Both lanes arrive on the approach, not under it. Cars had the same fault: an
unconnected motorway samples bare ground, so they dived to 304.9 m at MLK and 291.2 m at
Piedmont.

## Fix

`ONTO_STREET` in `terrain/ramp-decks.ts` names the three ways. Their unprofiled runs become
ground runs with `atStreetGrade`, so nothing is meshed for them (the approach and deck already
pave the footprint). A car on one rides the deck or approach (`city/road-height.ts`). The
abutment face no longer opens for them (`terrain/bridge-approaches.ts`). `transport.ts` and
`city/stream/` are not touched. Shared file: `transport-data.ts` (one new field).

## Checked

- Built geometry against main, both tiers: 78 transport triangles gone at MLK, 12 face
  triangles added at each of MLK and Piedmont, nothing else.
- Car heights on the two traffic routes: MLK 312.6-313.4 m (was 304.9-313.1), Piedmont
  300.6-300.7 m (was 291.2-300.5).
- The crossing gate's sites (17th, Peachtree, Capitol) have no changed geometry.

Three tests fail on this Studio with release50's data on main too: `ground-bake.test.ts`
(Midtown row, both tiers), `row-rail.contract.test.ts`, `terrain-rail.test.ts`.

## Deploy

`pnpm data:bake` and a rebuild. No `pnpm data`.

## Pending before merge (December 14, late evening)

[PR #989](https://github.com/samsolomon/sim-atlanta/pull/989): CI passed; Grok round 1 on
`fd1bbaec9` was MERGEABLE (now `d569a35c7` after a rebase onto `6a32be8e6`; later commits are docs
only). The pictures have not been taken or
looked at, so nothing here has been checked on screen.

The first stills run gave 16 blank frames (the city was still building after a fixed 18 s), so
none of them is evidence. The script now waits until the city is ready. Two untimed jobs are
queued on the Studio lock:

- Stills retake: script `/private/tmp/claude-501/-Users-samsolomon-orca-workspaces-sim-atlanta-mlk-link-ramp/0efd8723-a1c5-4dde-8b25-6dc1606267ae/scratchpad/job.sh`, log `/private/tmp/claude-501/-Users-samsolomon-orca-workspaces-sim-atlanta-mlk-link-ramp/0efd8723-a1c5-4dde-8b25-6dc1606267ae/scratchpad/job2.log`, pictures in `/private/tmp/claude-501/-Users-samsolomon-orca-workspaces-sim-atlanta-mlk-link-ramp/0efd8723-a1c5-4dde-8b25-6dc1606267ae/scratchpad/shots/`. "Before" is
  the temporary main worktree at `/private/tmp/claude-501/-Users-samsolomon-orca-workspaces-sim-atlanta-mlk-link-ramp/0efd8723-a1c5-4dde-8b25-6dc1606267ae/scratchpad/base` (at `6a32be8e6`); remove it with
  `git worktree remove --force` once the pictures are composed.
- `pnpm lint:roads` on the rebased head: log `/private/tmp/claude-501/-Users-samsolomon-orca-workspaces-sim-atlanta-mlk-link-ramp/0efd8723-a1c5-4dde-8b25-6dc1606267ae/scratchpad/lint2.log`. The first run left no result.

Then: look at each pair, commit captioned BEFORE | AFTER composites to
`docs/log/mlk-link-ramp/`, link them from the PR body and the build log, and record the lint
result. The scratch folder does not survive a reboot; if it is gone, queue the stills again.
