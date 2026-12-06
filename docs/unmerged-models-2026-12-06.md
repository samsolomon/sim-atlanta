# Unmerged models audit, 2026-12-06

Read-only audit against `main` `3e9ff2c6`. Sam's question: which finished landmark and building models, and other visible art, were built but never reached `main`? Nothing was changed, rebased, merged, closed or deleted. This file is the only change.

## Answer in brief

- **14 building models never reached `main`, plus one add-on.** None of the 14 is on `main` under another module or id. The add-on is the 260/270 Peachtree roof bays: its garage skin landed, the parked cars did not. All 15 are small city skins, 1 to 4 commits each, last touched 2026-11-24 or 25, about 1,680 to 1,850 commits behind `main`.
- **Three have PRs** (#610, #612, #665). The other twelve are branches with no PR. Eight are "approved 2026-11-25 (coordinator record), never finished": Sam approved "the building models that passed their checks" and, as integrator task 4, finishing about ten unfinished skins (30 Allen, H5 Courtland, the Baker St garage roof, American Hotel, 150 Carnegie, the NCR sky garden, the Medical Arts garage, W. D. Grant, the AJC printing plant; source: the coordinator's notes, and `docs/handoffs/studio-triage.md` question 1). #610, #612 and #665 are only plan listed and then held as rework. The other four (Ellis, Urban Life, Emory, Langdale) have no approval on record; they are Codex drafts from the 2026-11-25 pause.
- **Two names on that approved list are not findings.** The Baker St garage roof is not on `main`: the painted stalls and parked sedans are the roof-bay add-on in Table 1 (the garage skin itself landed). The NCR sky garden is on `main`: #679 merged 2026-11-28 (`ee7cb4ec`), and `ncr-hq.ts` on `samsolomon/ncr-sky-garden` is identical to `main`'s.
- **Reviews on record are thin.** American Hotel has an independent review with no findings. 30 Allen Plaza and the 260 Peachtree roof bays record a cross-review with no issues. H5 Courtland's review found a portal overlap that later commits addressed. #610 and #612 have Grok "needs fixes". The other nine have no recorded review.
- **Cost is unmeasured on current `main`.** The stated figures (S) come from PR bodies on 2026-11-24 to 26. Those bases predate #575 and #682. The rest are estimates (E). High night on the full board is 490 calls today, and Sam's reserve (ceiling 535 less 40, `web/src/core/perf-budget.json`) starts at 495, so 5 calls are free. The coordinator's brief earmarks 4 of them for the BeltLine rail mod, which leaves 1. Past 495 a PR must remove at least as much as it adds (`docs/review-charter.md`).
- **The sweep found no orphans.** Every non-test `web/src/city/*.ts` on `main` is imported by another module, except `freight-clearance.ts` and `placeholder.node.ts`, which only tests and a bake script import. Neither is art.
- **Non-building art that never landed** is listed in the second table. The biggest is the landscaped Fifth Street deck.

## How this was checked

- **Branches.** `git fetch --prune`, then every `origin/*` branch (425), including `study/*`, `pause/*`, `codex/*`, `backup/*`. For each I listed the `web/src` TypeScript files that exist on the branch and not on `main`, then read each branch's commits and diff. The branches with a merged PR whose head moved afterwards are listed in the last section.
- **PRs.** 15 open. The closed-unmerged search (`is:closed is:unmerged`) returns 18; every one is in the last section. No merged PR has a base other than `main`.
- **Archive.** I fetched `all-local-branches.bundle` into a scratch repository (754 branch heads) and listed the 122 with commits not on any `origin` ref. For each building or rework branch I compared its changed files with `main`, by blob history and by how many of its added lines are on `main`. The three bundles in `worktree-extras-2026-11-27` and the shared repository's local branches (992) got the same check. `untracked-extras.tgz` holds only study snapshots (`.study/before/...`), not models.
- **Site ids.** For each model I took the id the module is keyed on and searched `main`'s `web/src` and `pipeline`, and the staged downtown data in a sibling worktree (`web/public/data/scene/downtown/vignette.json`). The 13 Overture ids are in the data and in no module on `main`. The 260 Peachtree id is in `peachtree-260-parking.ts` on `main`, because the garage skin landed; the roof bays are the add-on. The two OSM ids (`osm:way:269542287`, `osm:way:39450435`) are in `main`'s pipeline data (`grades.json`, the Brookwood context); the packed Midtown boards were not searched, so confirm the id resolves when porting. The grep only proves no module on `main` dispatches those ids. It does not prove the building looks generic: **verify in a browser** at the camera each branch's README names.
- **Docs.** `docs/pr-triage-2026-11-26.md` and `.json`, `docs/handoffs/*` on `main`, and the merge-train plan, which lives only on `samsolomon/north-expansion-lead-handoff` ([permalink](https://github.com/samsolomon/sim-atlanta/blob/7a94a136feb28f4b23de40f98580713dfa98d7c8/docs/handoffs/merge-train-plan-2026-11-25.md)).
- **Not checked:** the packed Midtown boards for the two OSM ids (see above); nothing was rendered; no `test:perf` or build was run (they cannot measure these on a clean `main` without the performance window).

## Table 1: building models

Where: `origin/samsolomon/<branch>` at the tip shown. "Behind" is commits behind `main`. Every branch merges with a text conflict in `city.ts`, `model.ts` or `docs/build-log.md`, which is the mount chain or the log, not the model. The exception is the roof-bays branch, which also conflicts add/add in `peachtree-260-parking.ts`: it carries an older copy of the garage skin, and only commit 53174904 is wanted. Cost: **S** = stated in the PR or branch docs, **E** = my estimate from the diff (one new landmark mesh pair is +0 to +1 night call). "Calls / Low MB / High MB" are deltas.

| Item | Where it lives | On main already? | Approved? | Review | Cost | Why stalled | Recommendation |
|---|---|---|---|---|---|---|---|
| 201 17th Street | #610 `201-seventeenth` @ 03d6375a, 2026-11-24; 12 files +195; 1,850 behind | No. Not dispatched in `model.ts`; `osm:way:269542287` | Plan listed only. Not Sam-approved on record | Grok NEEDS FIXES 2026-11-26: two canopy plates float ~5 m with nothing under them; tests never raycast them | +1 / +0.1 / 0 S, 2026-11-24 | Held as rework (`integrator-merge-batches.md`, release 28) after the Grok finding; budget | **port**: fix the two plates, then batch |
| One Peachtree Pointe | #612 `one-peachtree-pointe` @ cf40231b, 2026-11-24; 6 files +142; 1,807 behind | No. `osm:way:39450435` (drum `osm:way:1456732497`) | Plan listed only | Grok NEEDS FIXES 2026-11-26: crown ring fitted to the wrong circle, half of it inside the drum | +1 Low, +1 High (night not stated) / 0 / +0.2 S | Held as rework after the Grok finding | **port**: refit the ring, then batch |
| Hurt Plaza Garage | #665 `hurt-plaza-garage` @ a2bd317e, 2026-11-24; 9 files +223 −2; 1,698 behind | No. Overture `8de7071d` | Plan listed only. `next-steps.md` lists #665 under "waiting on decisions" | No review comment on the PR | +1 / 0 / +0.1 S | `low-zoomout` never settled in its perf run, so no result; later held as rework | **port**: re-run perf on current `main` first; the +1 call needs an offset |
| American Hotel | `american-hotel` @ 3f897a1e, 2026-11-25; 10 files +201; 1,683 behind | No. Overture `f546e179` | Approved 2026-11-25 (coordinator record), never finished | Independent review: zero reportable issues. Build and targeted footprint fixture passed. Full suite and perf not run | not measured; +0 to +1 E | Studio waiter stopped before the full suite and perf; 2026-11-25 pause | **port**: best-evidenced of the twelve |
| 30 Allen Plaza | `30-allen-plaza-skin` @ 87d4324a, 2026-11-25; 8 files +95; 1,683 behind | No. Overture `f78605b6` | Approved 2026-11-25 (coordinator record), never finished | Build passed; footprint audit: 0 vertices outside, 0 detached parts; second cross-review found no issues. Its earlier perf run had test timeouts and exceeded the low-zoomout ceiling | not measured; +0 to +1 E | Paused 2026-11-25. Its handoff lists the combined `city.ts` mount with H5 and the Baker Street garage roof | **port** |
| W. D. Grant Building | `wd-grant-building` @ 04bd27c0, 2026-11-25; 6 files +206; 1,683 behind | No. Overture `a9313126` (appears on `main` only as a neighbour in `commerce-building.test.ts`) | Approved 2026-11-25 (coordinator record), never finished | Daylight comparison only. No matched views, tests or perf | not measured; +0 to +1 E | Captures and verification not run | **port** after matched views and tests |
| Ellis Hotel | `ellis-six-bay-wip` @ 544f146d, 2026-11-25; 4 files +173; 1,683 behind. Contains `ellis-hotel-skin` @ 121d408b | No. Overture `d6a94661` | None recorded | None. WIP checkpoint of the six-bay sash treatment | not measured; +0 to +1 E | WIP; needs captures, tests, perf. The triage said keep this branch and delete `ellis-hotel-skin` after it merges | **port** from `ellis-six-bay-wip` |
| H5 Data Centers (345 Courtland) | `h5-courtland` @ 0039bd38, 2026-11-24; 9 files +95; 1,683 behind | No. Overture `9e51304f` | Approved 2026-11-25 (coordinator record), never finished | First build and footprint audit passed; review found the portal head overlapped the first glazing row, then two commits placed the plinth and checked the portal | not measured; +0 to +1 E | Paused with the skins batch | **port**; low recognition value |
| 150 Carnegie garage | `150-carnegie-garage` @ d921686e, 2026-11-25; 5 files +273; 1,683 behind | No. Overture `5dd0ec77` | Approved 2026-11-25 (coordinator record), never finished | None. Handoff: reconcile the mount, then strict suite, build, perf, four-side and day/night captures, independent review | not measured; +0 to +1 E | Paused 2026-11-25 mid-verification | **port** after review |
| AJC printing plant and deck | `ajc-printing-plant` @ 1c768400, 2026-11-25; 8 files +232; 1,683 behind. The older `ajc-building` (`bb2e3ae3`) is an earlier WIP of the same file | No. Overture `df3490e1` (plant) and `08b3e01b` (deck) | Approved 2026-11-25 (coordinator record), never finished | None. Paused before final independent review | not measured; +0 to +1 E | Paused 2026-11-25 before review and paired performance checks | **port** `ajc-printing-plant`; `ajc-building` is **superseded** by it |
| Medical Arts parking garage | `skins7-medical-arts-garage` @ 159d925d, 2026-11-24; 9 files +245; 1,683 behind | No. Overture `770fb440`, plus part rings `bdd899a4`, `d62bcf1f`, `09e9a822`. `main` has the Medical Arts tower (`medical-arts.ts`) only | Approved 2026-11-25 (coordinator record), never finished | None. Day, night, close and four-side captures exist | not measured; +0 to +1 E | Paused with skins 7 | **port** |
| Urban Life Building | `urban-life-building` @ c135cf66, 2026-11-24; 4 files +188; 1,683 behind | No. Overture `c2886eef` | None recorded | None. Heights and cores checked; generic baseline and fixture not run; no images | not measured; +0 to +1 E | Parked at the pause with checks queued | **needs Sam** (no captures to judge) |
| Emory Faculty Office Building | `emory-faculty-office` @ d922c1aa, 2026-11-25; 5 files +171; 1,683 behind | No. Overture `806a6dd9` | None recorded | None. One four-side study; no night photo | not measured; +0 to +1 E | Draft only partly verified | **needs Sam**: finish views, tests and perf first |
| Langdale Hall | `langdale-hall` @ 5041e216, 2026-11-25; 4 files +115; 1,683 behind | No. Overture `948a44ff` | None recorded | None. No build, tests or screenshots ran | not measured; +0 to +1 E | Unverified draft; first step was to re-run #665's perf | **needs Sam**: lowest-evidence branch |
| 260/270 Peachtree roof bays | `260-peachtree-roof-bays` @ 53174904, 2026-11-24; the roof-bay commit is 6 files +21; 1,705 behind | Partly. The garage skin is on `main`; the painted stalls and seven parked sedans are not | Approved 2026-11-25 (coordinator record), never finished | Build and footprint checks passed; cross-review found no code issues; perf pending | not measured; E ~0 calls (draws into the existing body mesh) | Paused with skins 1; depends on the garage skin that already landed | **port**: smallest item; cars only |

## Table 2: other visible art that never landed

| Item | Where it lives | On main already? | Approved? | Cost | Why stalled | Recommendation |
|---|---|---|---|---|---|---|
| Landscaped Fifth Street deck (park lawns, trellis, uplights, banks through both abutments) | `codex/fifth-street-park-release` @ 98798ba7, 2026-11-24 (also `claude/fifth-street-park`); 16 files +635, 7 in `terrain/` | No. `terrain/fifth-street-park.ts` is absent; the bridge itself landed (#649) | None recorded; the handoff plans a release PR | not measured; adds terrain geometry and touches shared Midtown floor code | Never opened as a PR. Final build, tests, ground audit and perf not run. Shared terrain files have since changed | **needs Sam**: highest visual value in this audit, but it needs a rebase onto the baked ground |
| CQ400 cars seated on both bogies | `cq400-bogies` @ a7a95322, 2026-11-24; 5 files +80 | No (`trains.ts` has no bogie logic) | None recorded | CPU only, E | WIP; probe frames are in `passenger-swing-evidence` | **needs Sam** |
| Streetcar door-frame trim | `streetcar-door-decals` @ f39dc614, 2026-11-24; 2 files +68 | No (differs from `main`) | None recorded | triangles only | One unreviewed commit | **needs Sam** |
| Freight look-alikes (NS-like, CSX-like, car types) | `freight-lookalikes` @ 1b3b574d, 2026-11-23; 2 files +197 | No | None recorded | E small | "WIP, parked for S70 pass 3" | **needs Sam**; check against the freight stock that landed |
| American holly (tree species lab) | `american-holly-lab` @ d93cf2cc, 2026-11-23 | No (`trees/american-holly.ts` absent) | No. The tree lab handoff says "not an approved default" | n/a | Lab start only | **drop** unless Sam wants the species |
| F-150 City traffic | #706 `f150-traffic`, draft | No | No | 0 draws, 0 programs S (reworked to one mesh) | Needs tests, a City still, Grok and `test:perf` | In flight; not a finding |
| Historic Fourth Ward Park | #858 `old-fourth-ward-park` | No | In flight | | Opened 2026-12-06 | In flight; not a finding |
| Ansley clubhouse and Piedmont Driving Club | `study/*` (local, archive) | No | Approved per the merge-train plan | | Being ported by `clubhouses-port` | In flight; not a finding |

Local-only branches in the shared repository that never reached `origin` but are not models: `gulch-slab-edges` (slab parapets; the slab is off since #795), `i20-row1-decks-mounted` (road kit row 1), `ghost-3b-v4`, `light-levers` and `merge-both` (study, never merge).

## Ranked by visual value per cost

Value is how much a viewer notices at the default City framing, plus how finished the work is. Cost is the call count plus the work left. This is a judgement; no render backs it.

1. **260/270 Peachtree roof bays.** Near-zero cost (no new mesh); small value. Take it first because it adds no call.
2. **American Hotel.** Downtown, reviewed with no findings, photographed day and night. Likely +0 to +1 call.
3. **30 Allen Plaza.** A large downtown stepped-roof tower; audited clean; tests and perf left.
4. **W. D. Grant Building.** A recognisable limestone landmark with photo and lidar evidence; needs matched views and tests.
5. **Ellis Hotel.** A recognisable 15-storey Peachtree building; needs captures and tests.
6. **201 17th Street and One Peachtree Pointe.** Visible in Midtown; each needs one known geometry fix; #610 states +1 High-night call, #612 +1 Low and High call.
7. **Medical Arts garage, 150 Carnegie, AJC plant, Hurt Plaza Garage.** Parking and industrial masses; modest recognition; Hurt Plaza needs a perf re-run.
8. **H5 Courtland.** Plain data-centre block.
9. **Urban Life, Emory Faculty Office, Langdale Hall.** Weakest evidence; decide after captures.
10. **Fifth Street deck.** Highest value of all, but it is a terrain change, not a skin. Put it to Sam as its own decision.

**Budget.** One call is free after the BeltLine earmark, so these do not fit as separate +1 skins. Port them as one batch with the offset in the same PR, and measure each skin's real delta on current `main` first. The stated figures are +1 for three skins (#610, #612, #665) and the estimates are +0 to +1; some may batch into an existing draw and cost nothing.

## Closed-unmerged PRs (all 18, none to revive)

| PR | What | Closed because |
|---|---|---|
| #314 | Phone shadow map in 80 m steps | Superseded by #318 (same branch, retargeted; merged) |
| #361 | North Avenue road and covers | Superseded by #380 |
| #368 | Route 49 live GPS steering | Closed per Sam 2026-11-27: superseded, City already shows live MARTA buses on drawn streets |
| #398 | `?trees=all-species` preview | Superseded by #411 |
| #409 | Bus network plan (docs) | Closed per Sam 2026-11-27: parked; it returns with the route-steering follow-up |
| #476 | Connector seam links | Closed per Sam 2026-11-25: stale, conflicts with #682, little visible change |
| #482 | Frame pacing governor | Closed per Sam 2026-11-25: net loss on the A16 |
| #498 | Tilt-shift at half resolution | Measured not worth it: +3 fps inside the run-to-run spread, +1 program, +20 MB |
| #541 | More road vehicle types | Closed per Sam 2026-11-27: `main` has the kinds, #693 and #706 replaced the rest |
| #569, #581 | Colony and Azure follow-ups | Merged through #599 and #622 (stacked, so GitHub did not mark them) |
| #571 | Far ground settle | Superseded by #615 |
| #619 | Shaded-glass flags | Superseded by #631 |
| #654 | MSAA for City on High | Closed per Sam 2026-11-27; a cheaper shimmer fix is planned |
| #663 | Freight tunnel portals | Closed per Sam 2026-11-28: the Gulch is a deck, not tunnels; #744 draws the track |
| #728 | Piedmont House slice, Centergy posts | Superseded; #726 covers the slice |
| #740 | Train cutaway | Closed per Sam 2026-11-28: no cutaway; #737's ghosts stay |
| #797 | Congress Center doors | Carried by #815 behind its dev flag |

Branches whose PR merged but whose head moved afterwards: `north-line-ghosts` (the later commit is on `main` as #751), `prado-building-identification`, `king-memorial-building` (no `web/src` change) and `ui-frosted-glass` (docs only). Nothing is left behind.
