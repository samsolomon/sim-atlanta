# Merge integrator handoff (2026-11-29, release 24 live)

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
- **Release 24 (`289d2524`) is live** since 2026-11-29, deployed by the coordinator (Worker version
  `7cf79815-efd6-4c7a-afe9-aeb99611b769`). The coordinator's production check passed (433 assets,
  MARTA shape); the integrator's own check is that the live `index.html` matches the package.
  Package: `~/Developer/releases/sim-atlanta-release-289d2524.tar.gz` (SHA-256 `b5374041…69ee`),
  report, gate runs and packaging scripts in `…-289d2524-evidence/`.
  Roll back to release 23. Compare the next release against release 24. The package's `RELEASE.md`
  says "not deployed": it was written first and its hash is on record.
- The coordinator's A16 runs: release 24 paired against release 23 within about 1 fps on every
  opener, with 12 to 15 MB less geometry.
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

1. [#765](https://github.com/samsolomon/sim-atlanta/issues/765): High heap on the Ansley opening
   shot is 572-573 MB, over 570. Accepted for now (wide windows only). `high-ansley` and
   `high-bofa` have no heap ceiling in `perf-budget.json`, so `test:perf` does not catch it.
2. Release 24 moved the window grids on ordinary buildings (#752's 8-bit normals; lit windows move
   with them). Accepted. `?perf&pack=off` shows the old placement.
3. MARTA's feed ends **2026-12-11**. A new file needs a release and a record commit. The feed watch
   had no runs yet on 2026-11-29; its first scheduled run is Monday 2026-11-30.
4. Sweet Auburn `stackedRoadM2` reads 579 on both tiers against its 581 budget (581 on the #755
   tree). #759 and #760 did not hash-check that board; not traced.
5. Next PRs need the coordinator's go: #744 and draft #749 both conflicted with `main` on
   2026-11-29. #610, #612 and #665 are held as rework.
6. Low route longest tasks read higher in release 24's one `test:perf` run: `low-r16` 405 ms (release
   23: 349; ceiling 500), north load 212 (173; 300).
7. Budgets at `289d2524` (`test:perf`): opening view Low 164.6 MB geometry (ceiling 190), heap 425
   (460); High 258.9 MB (300), heap 547 (570), programs 100 of 100; High night 223 calls on the
   opening, 487 on the full board. Bank of America shot High heap 552.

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

Evidence, scripts and contact sheets are in `~/Developer/merge-batch-sheets-2026-11-27/` on the
Studio.
