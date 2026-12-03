# Merge integrator handoff (2026-12-03, release 28 live)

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
- Release 26 (`b2e2b8c0`) was live from 2026-12-01 until release 27, deployed by the coordinator (Worker version
  `f605f3bf-c299-40c8-9a05-e15a9c57c701`). The coordinator's `verify-production.py` passed (436
  assets, settled in 2 rounds; MARTA shape ok); the integrator's own check is that the live
  `index.html` matches the package. Package: `~/Developer/releases/sim-atlanta-release-b2e2b8c0.tar.gz`
  (SHA-256 `df41215d…b6b9`; a first seal, `dd8bb4cb…`, differs only in `RELEASE.md`), report, gate
  runs and scripts in `…-b2e2b8c0-evidence/`. **Roll back to release 24.** Compare the next release
  It is release 27's rollback. Its `RELEASE.md` says "not deployed": it was written first.
- Release 27 (`20d34c1e`) was live from 2026-12-02 until release 28, deployed by the coordinator (Worker version
  `364cdfae-c905-4db9-a637-72999637e95b`; `verify-production.py` passed: 436 assets, MARTA shape ok).
  Package: `~/Developer/releases/sim-atlanta-release-20d34c1e.tar.gz` (SHA-256 `5543edd9…e133`),
  report, gate runs and scripts in `…-20d34c1e-evidence/`. It is release 28's rollback. The coordinator's A16 runs, release 27 against 26 (two paired
  passes): every opener within about 1.5 fps, day and night, with ready equal or faster.
- **Release 28 (`32f9dac5`) is live** since 2026-12-03, deployed by the coordinator (Worker version
  `592e98af-efe1-4f75-9763-db05fed2368a`; `verify-production.py` passed: 435 assets, MARTA shape ok).
  Package: `~/Developer/releases/sim-atlanta-release-32f9dac5.tar.gz` (SHA-256 `dbb087f2…917e`),
  report, gate runs and scripts in `…-32f9dac5-evidence/`. **Roll back to release 27.** Compare the
  next release against release 28. The coordinator's A16 runs, release 28 against 27: every opener
  within about 1.5 fps, day and night; Centennial at night re-run four times paired read 30.2 fps on
  release 28 against 28.4 on 27.
- Release 28 holds #793, #798, #800, #801, #803 and #804, with the feed record #799 and docs #802.
  The lost deck is still off. On today's board: ramp lines stop at the Hill Street junction, way
  38964506's cut end is closed (#800), and the Capitol portal slabs take the ground's colour (#801).
  Row 1 stays behind `?stream=1`.
- Release 28's gate against release 27 (6x CPU, Low, medians) was flat: ready within 0.4% in all four
  views, north + south build work 4,853 → 4,856 ms, "streets and freight" +10 to 12 ms. Heap on the
  eight openers: Low 304 to 306 MB, High 396 to 421 MB. `test:perf` and `lint:roads` passed; the
  ground audit ran on High only, where one downtown row varies between runs (read as moving vehicles,
  not verified). 110 frames; the 44 public cameras within 0.01%.
- Release 27 holds #744, #749, #785, #786, #789, #790, #792, #794, #795 and #796, with the docs and
  feed record #788 and #791. **The lost deck (the raised Gulch plaza, covered spans and freight
  ghosts) is switched off** (`lostDeck.on`, #795): the plaza, portals and Congress Center look as on
  release 26. Row 1 loads only behind `?stream=1`.
- Release 27's gate against release 26 (6x CPU, Low, medians): ready +2.0% default, +1.1% board,
  +1.2% south and +1.3% on the area runs (limit 3%); north + south build work 4,896 → 4,945 ms
  (+1.0%); "streets and freight" +50 to 60 ms and terrain +6 to 20 ms (not separated by PR). Heap on
  the eight openers: Low 304 to 306 MB, High 395 to 422 MB. `lint:roads` passes on both tiers; the
  ground audit ran on High only (the Low tier prints nothing and hangs, on both builds); the High
  night CSX view reads 101 programs on releases 26 and 27 alike, and its freight-selected state was
  not measured. 143 frames, 44 public cameras within 0.014%.
- Release 27 was packaged across three Studio reboots (13:36 to 13:42 on 2 December): `/tmp` was
  cleared, the clones were rebuilt from the package's own data and the gate was rerun in full.
- Merged after release 27's package, on the coordinator's go: #799, which records release 27's Amtrak
  file (`614dc9ee`). #800 and #801 are on `main` too (not the integrator's).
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

1. **Release 29 is the plaza release** (the lost deck returns): stand by for the coordinator. The
   readiness list is gulch-undercroft's (`lost-deck-release-state` memory, and #797): the Congress
   Center frontage, a hand-drawn precinct boundary and the CTR portal with its street at grade. Check
   a generated terrain fixture's extremes, not only stills. Its gate should include `lint:roads` on
   both tiers and the High ground audit.
2. MARTA's feed ends **2026-12-11**. A new file needs a release and a record commit before then.
3. The ground audit's Low tier hangs and prints nothing (the full run also does not exit): give High
   a short limit, and find out why before relying on Low.
4. "Streets and freight" at startup has crept up (release 27: +50 to 60 ms over 26; release 28: +10
   to 12 ms more). #768 (each band's build figure includes the other's slices) is why only the sum is
   gated.
5. The High night CSX view (`cam=-250,-380,20,45,520`) read 101 programs, ceiling 100, on releases 26
   and 27 (not remeasured on 28). `test:perf` measures other views; the coordinator accepted it.
6. #769's real bank fix (cut sites are off since #772); #780 (the ground-bake fingerprint misses
   files terrain imports, so check a diff against `web/ground-bake-code.ts` before saying "rebuild
   only", and package from a fresh clone). #610, #612 and #665 are held as rework. #804: ink on clip
   seams blocks row 1 default-on.
7. Budgets at `32f9dac5` (`test:perf`, release 28): opening view Low 164.9 MB geometry (ceiling 190),
   heap 305 (340); High 260.9 MB (300), heap 396 (460), programs 100 of 100; High night 224 calls on
   the opening, 488 on the full board.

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
- `/tmp` is cleared on reboot: keep tools under `~/Developer`. The merge helper is
  `~/Developer/merge-batch-sheets-2026-11-27/tools/merge-pr.sh` (CI, build of the merge ref and the head,
  `--match-head-commit`, tree check). After a reboot, `…-20d34c1e-evidence/scripts/recover27.sh` rebuilds the
  release clones from a package's own data.
- Release 28's scripts are the latest set: copy them from `…-32f9dac5-evidence/scripts/`
  (staging copy in `~/Developer/merge-batch-sheets-2026-11-27/rel28/`), rename and rebase them onto
  the new live release.
- A frame stage of about 130 views needs more than an hour; set each limit for the list's size.
- To separate a shape change from a light change, compare High frames at 22:00 at the changed place.
- If Chrome "did not report its DevTools port", try `timeout 8 pbpaste >/dev/null`. On 2026-12-01 the
  macOS clipboard service stopped answering and every new Chrome hung at startup until `pboard` was
  restarted (with Sam's approval). Do not kill a system process without it.

Evidence, scripts and contact sheets are in `~/Developer/merge-batch-sheets-2026-11-27/` on the
Studio.
