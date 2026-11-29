# Merge integrator handoff (2026-11-29)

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
- **Release 23 (`df3207dd`) is live** since 2026-11-29 (Worker version
  `b620e538-f5cc-46fb-b02b-003d28df2ad7`). The coordinator's production check matched all public
  assets; its MARTA shape check failed because MARTA's own service returned 500 (the Worker code
  is unchanged from release 22). Package:
  `~/Developer/releases/sim-atlanta-release-df3207dd.tar.gz` (SHA-256 `b0f5bf51…1a7a`), report and
  packaging scripts in `…-df3207dd-evidence/`. Roll back to release 22. Compare the next release
  against it.
- The coordinator's A16 runs (Low, 2 passes, means, day/night frames per second): release 22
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

1. Check that live MARTA recovered: on 2026-11-29 at 03:46 EST `/api/marta/rail` still answered
   502, `MARTA responded 500`. City shows the timetable meanwhile.
2. Next, as the coordinator listed them: #752 with #753 (after an A16 gate), then #744, then #749.
   Wait for each go.
3. High on the opening shots is at its limits: heap 570-572 MB on the Bank of America Plaza shot
   (ceiling 570, not gated by `test:perf` on that shot; release 22 reads 569-570 at the same
   camera), programs 100 of 100 on Centennial.
4. Startup on a slow CPU, full board, is the same as release 22's (7,487 ms at 6x on Low): #747
   cut about 220 ms from City-open, and streets-and-freight and City-built grew by about as much.
   A profile points at `terrain/transport.ts`, `city/vehicle-follow.ts` and `city/trains.ts`.
   One of ten release 23 boot runs took 8,305 ms with a 2.2 s task; not explained.
5. #610, #612 and #665 are held as rework.
6. Budgets at `df3207dd` (`test:perf`): opening view Low 176.8 MB geometry (ceiling 190), High
   275.6 MB, heap 561; High night 223 calls on the opening, 486 on the full board.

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
- A new terrain yield can add a ground rebuild at boot, and ground cut after City drapes the
  streets lets them draw over the new surface. Pass such yields into terrain creation, and compare
  boot at 6x CPU throttle.
- Review: `REVIEW_CODEX_MODEL=gpt-6.2-sol REVIEW_CODEX_EFFORT=medium pnpm review --reviewer codex`,
  two rounds.

Evidence, scripts and contact sheets are in `~/Developer/merge-batch-sheets-2026-11-27/` on the
Studio.
