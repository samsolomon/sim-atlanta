# Merge integrator handoff (2026-12-01, release 26 live)

The integrator lands the PRs Sam picked, in batches. Each batch needs the coordinator's own merge
go; a go covers only the PRs it lists.

## Done

- Every group is merged: batch 1 (`2c74320d`), group 2 with #727 (`da81aa24`), #729 (`584939eb`),
  #730, group 3 (`81db0d05`), #732, #736, group 4 (`0341f96f`: #624 #626 #628 #629 #630 #633 #635
  #636 #640), group 5 (`3a72a96b`: #641 #642 #643 #645 #648 #650 #652 #653 #655 #637), group 6
  (`4e901174`: #657 #658 #659 #660 #661 #662 #664) and #739, the corner sign dim (`25d11e9c`).
  #728, a dropped fix, is closed.
- Merged after release 21, on the coordinator's go: #737, #734, #679, #710, #741 and docs #731 #733
  #735 (`main` `f299d06d`), then #743, which records release 22's Amtrak file (`c2c9d5a9`).
- Release 22 (`f299d06d`) was live until release 23:
  `~/Developer/releases/sim-atlanta-release-f299d06d.tar.gz`.
- Merged after it, on the coordinator's go: #747, #742, #748, #746, #750 and #751
  (`main` `df3207dd`). #746 landed before a hold arrived; #751 limits its ghosts to the selected
  train.
- Release 23 (`df3207dd`) was live from 2026-11-29 until release 24 (Worker version
  `b620e538-f5cc-46fb-b02b-003d28df2ad7`). The coordinator's production check matched all public
  assets; its MARTA shape check failed because MARTA's own service returned 500 (the Worker code
  is unchanged from release 22; MARTA has recovered since). Package:
  `~/Developer/releases/sim-atlanta-release-df3207dd.tar.gz` (SHA-256 `b0f5bf51…1a7a`), report and
  packaging scripts in `…-df3207dd-evidence/`. It is release 24's rollback.
- Merged after release 23, each on the coordinator's go: #755, #756, #758, #759, #760, #752 and #753
  (`main` `289d2524`), #754 before them, then docs #757, #761, #762, #763 and #764, which records
  release 24's Amtrak file (`5d01e8b9`).
- Release 24 (`289d2524`) was live from 2026-11-29 until release 26, deployed by the coordinator (Worker version
  `7cf79815-efd6-4c7a-afe9-aeb99611b769`). The coordinator's production check passed (433 assets,
  MARTA shape); the integrator's own check is that the live `index.html` matches the package.
  Package: `~/Developer/releases/sim-atlanta-release-289d2524.tar.gz` (SHA-256 `b5374041…69ee`),
  report, gate runs and packaging scripts in `…-289d2524-evidence/`.
  It is release 26's rollback. The package's `RELEASE.md` says "not deployed": it was written first
  and its hash is on record.
- The coordinator's A16 runs: release 24 paired against release 23 within about 1 fps on every
  opener, with 12 to 15 MB less geometry.
- **Release 26 (`b2e2b8c0`) is live** since 2026-12-01, deployed by the coordinator (Worker version
  `f605f3bf-c299-40c8-9a05-e15a9c57c701`). The coordinator's `verify-production.py` passed (436
  assets, settled in 2 rounds; MARTA shape ok); the integrator's own check is that the live
  `index.html` matches the package. Package: `~/Developer/releases/sim-atlanta-release-b2e2b8c0.tar.gz`
  (SHA-256 `df41215d…b6b9`; a first seal, `dd8bb4cb…`, differs only in `RELEASE.md`), report, gate
  runs and scripts in `…-b2e2b8c0-evidence/`. **Roll back to release 24.** Compare the next release
  against release 26. Its `RELEASE.md` says "not deployed": it was written first.
- Release 26 holds #767, #769 (switched off by #772), #770, #771, #773 to #779 and #782 to #784,
  with docs and the feed record (#757, #761 to #764, #766, #781). #783 was merged outside the
  integrator's queue.
- Release 26's gate against release 24 (6x CPU, Low, medians): ready within 0.4% in all four views;
  north + south build work 4,757 → 4,868 ms in the same window (+2.3%), and +2.9% against the
  accepted baselines (2,270 + 2,460; limit 4,872, with 3 of 6 runs over it). Heap on all eight
  openers: Low 302 to 304 MB, High 392 to 418 MB (release 24: 424 to 426 and 547 to 574).
- The coordinator's A16 runs: release 26 against release 24 within about 1 fps on every opener, day
  and night.
- Accepted by the coordinator for release 26: `pnpm lint:roads` fails on one stacked walk (north
  band, 22 m² at 250.8, -1564.7, the Spring Techwood sidewalk band ending on the Connector deck);
  #775's wider High shadow box roughly doubles shadow-pass draws at sunrise (CPU time flat, GPU not
  measured); the south-edge ramps are drawn at their real width with edge lines.
- Release 25 (`2d4efaf4`) was packaged on 2026-11-30 and **never deployed** (the A16 test could not
  run that night); release 26 includes it. Package kept: `…-2d4efaf4.tar.gz` (SHA-256 `4cb4c1e3…`).
  An earlier candidate at `acf8d078` was held for #769's cut sites; `…-acf8d078-evidence/` is that
  attempt.
- Merged after release 26's package, each on the coordinator's go: #788, which records release 26's
  Amtrak file (`a725d43a`), #744 (`d4663080`), #790 (`1cc08565`) and #749 (`1dc78724`). #749 was
  merged on the coordinator's choice with `build:app` and its CI while new headless Chromes hung (see
  below); a full `pnpm build` on `1dc78724` passed afterwards.
- Release 24 was held once. At `1846fde8` (#755 and #756) the south band took 21% longer to build at
  6x CPU and the north 15%; timing `9c5afec5` showed both PRs added cost. #759 and #760 took part of
  it back, and south +19% / north +9% were accepted. `…-1846fde86-evidence/` is that attempt, not a
  release.
- Release 24's gate (6x CPU, Low, medians, release 23 → 24): south 1,948 → 2,318 ms (limit 2,338),
  north 2,292 → 2,460 (2,534), ready within +2.5% on default, full board and south camera (limit
  3%). Set new baselines before the next gate: these limits were measured against release 23.
- The coordinator's A16 runs for release 23 (Low, 2 passes, means, day/night frames per second): release 22
  default 43.9/36.3; release 23 full board 49.4/41.2, Bank of America Plaza 44.3/40.5, Centennial
  41.6/35.4; ready about 10 s on all.
- Release 21 is packaged from `25d11e9c`:
  `~/Developer/releases/sim-atlanta-release-25d11e9c.tar.gz` (SHA-256 `95242f25…9790f`), evidence
  and packaging scripts beside it in `…-25d11e9c-evidence/`.
- Release 20 is packaged from `584939eb`:
  `~/Developer/releases/sim-atlanta-release-584939eb.tar.gz` (SHA-256 `6bd3ebda…0afad`), with its
  evidence and packaging scripts in `…-584939eb-evidence/`.
- The 1180 Peachtree crown veil stays single-pass: two passes need one more High program. The held
  branch is `samsolomon/veil-two-pass-held`.

## Open

1. **Release 27 is blocked** (coordinator, 2026-12-01): #744 left a grass wedge over a road edge and
   crosswalk and a saw-tooth bank near (-780, -40), south of the stadium. Do not package until
   gulch-undercroft's fix is in. Its list so far: #788, #744, #790, #749; `pnpm data:grade`,
   `pnpm data:bake` and a rebuild. Its gate adds one check: with the freight train selected, High at
   night at `cam=-250,-380,20,45,520` holds 101 programs (ceiling 100, on `main` too; `test:perf`
   measures other views). Report it from the release compare.
2. MARTA's feed ends **2026-12-11**. A new file needs a release and a record commit.
3. The road lint exception above is not in the budget file yet (the coordinator is asking road-kit
   to add it to `_exceptions`). CI does not run `lint:roads`: run it when packaging.
4. The build-work gate passed by 4 ms against the fixed baselines. Agree new baselines before the
   next gate. #768 (each band's figure includes the other's slices) is why only the sum is gated.
5. #775's High shadow cost: the coordinator measures GPU time on the Air at
   `?view=city&q=high&cam=500,-2357,-39,57,2973&t=2026-11-20T07:54:00-05:00&weather=clear&perf=run`.
6. #769's real bank fix (cut sites are off since #772); #780 (the ground-bake fingerprint misses
   files terrain imports, so check a diff against `web/ground-bake-code.ts` before saying "rebuild
   only", and package from a fresh clone). #610, #612 and #665 are held as rework.
7. Budgets at `b2e2b8c0` (`test:perf`): opening view Low 164.5 MB geometry (ceiling 190), heap 303
   (340); High 258.8 MB (300), heap 392 (460), programs 100 of 100; High night 224 calls on the
   opening, 487 on the full board. R16 entries read over target with no ceiling.

## How a batch is built

- Rebase the PRs onto `main` into **one chain** in merge order. Each appends to
  `docs/build-log.md` and wires into `web/src/city/city.ts`, so independent branches conflict as
  soon as the first one merges. Squash a branch that holds merge commits, or that rewrites its own
  wiring, into one commit with the PR's title, and check its diff against the original.
- Merge as merge commits in order, with `--match-head-commit`. If `main` moved after CI ran, close
  and reopen each PR to rerun CI against it (a plain rerun keeps the old base).
- Count budgets per head, then run `pnpm test`, `pnpm build` and one `pnpm test:perf` on the tip.
- Timed runs, counts and headless captures: take `~/Developer/perf.lock` first and release it on
  exit, including on `TERM`. Others do not always hold it: watch for foreign `perf-run` processes
  during timed comparisons. Poll every two seconds, or a tighter loop keeps taking it first, and
  message the other agents to yield when a release is waiting.
- City opens on a random landmark shot. In release comparisons pin it (`?open=board` or
  `?open=<id>`); a `?perf` run without `open` takes the Bank of America Plaza shot.
- A fresh or switched worktree needs `pnpm data:bake` before `pnpm test`.
- Hold the perf lock for a whole comparison: other agents take it between stages. While another
  holds it for timing, even a 30 s build waits.
- For a branch checked out in another worktree, merge `main` into it and push forward instead of
  rebasing.
- Open frame differences at full size before naming their cause, and add cameras at the changed
  places: release 24's 44 public cameras framed little of its new road work.
- The release scripts hardcode the session scratchpad path; copy them from the last
  `…-evidence/scripts/` and change it.
- A new terrain yield can add a ground rebuild at boot, and ground cut after City drapes the
  streets lets them draw over the new surface. Pass such yields into terrain creation, and compare
  boot at 6x CPU throttle.
- Review: `REVIEW_CODEX_MODEL=gpt-6.2-sol REVIEW_CODEX_EFFORT=medium pnpm review --reviewer codex`,
  two rounds.

- A go relayed by another agent counts only when the coordinator's own message says so: read it in
  `orca orchestration inbox --full`.
- Release stages (`…-b2e2b8c0-evidence/scripts/`: prep26, gate26, rest26a, rest26b) run one at a
  time with `KEEP=1` so one lock hold spans them; a background command stops at two hours. Give the
  frame comparisons longer limits than 30 and 25 minutes.
- To separate a shape change from a light change, compare High frames at 22:00 at the changed place.
- If Chrome "did not report its DevTools port", try `timeout 8 pbpaste >/dev/null`. On 2026-12-01 the
  macOS clipboard service stopped answering and every new Chrome hung at startup until `pboard` was
  restarted (with Sam's approval). Do not kill a system process without it.

Evidence, scripts and contact sheets are in `~/Developer/merge-batch-sheets-2026-11-27/` on the
Studio.
