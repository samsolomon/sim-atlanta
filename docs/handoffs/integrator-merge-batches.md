# Merge integrator handoff (2026-11-28, night)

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
- **Release 22 (`f299d06d`) is live** (Worker version `a2039746-197f-47e7-91a0-b7e84ac7acb5`); the
  coordinator's production check passed on 433 files and the MARTA response shape. Roll back to
  release 21. Package: `~/Developer/releases/sim-atlanta-release-f299d06d.tar.gz` (SHA-256
  `6a4fc0c5…9ec4`), report and packaging scripts in `…-f299d06d-evidence/`. Compare the next
  release against it.
- The coordinator's A16 runs, release 22 against 21, two each: day 43.4 against 43.9, night 36.6
  against 36.6, ready the same after the first load, and at the ghost camera 60.9 against 63.9 with
  ghosts visible.
- Release 21 is packaged from `25d11e9c`:
  `~/Developer/releases/sim-atlanta-release-25d11e9c.tar.gz` (SHA-256 `95242f25…9790f`), evidence
  and packaging scripts beside it in `…-25d11e9c-evidence/`.
- Release 20 is packaged from `584939eb`:
  `~/Developer/releases/sim-atlanta-release-584939eb.tar.gz` (SHA-256 `6bd3ebda…0afad`), with its
  evidence and packaging scripts in `…-584939eb-evidence/`.
- The 1180 Peachtree crown veil stays single-pass: two passes need one more High program. The held
  branch is `samsolomon/veil-two-pass-held`.

## Open

1. Startup on a slow CPU is still slower: at 6x on Low in the Studio, ready was 7,481 ms against
   release 21's 7,118 (the A16 showed no difference after the first load). About 210 ms is the
   one-surface-owner pass in `web/src/terrain/connector-corridor.ts` running at module load (#710),
   and the coordinator has asked road kit to fold the fix into its step 2. About 70 ms is
   `web/src/city/ghost-stations.ts` (#741). The Studio's north route filled 1.3 s later.
2. #742 (white-far) is Sam's decision. Until it lands, merge nothing that adds Low geometry:
   164.9 MB, 0.1 under the 165 MB reserve.
3. #610, #612 and #665 are held as rework.
4. Other budgets at `f299d06d`: High night 485 calls (reserve at 495), High programs 94 of 100
   (inside the reserve), High heap 559 of 570 MB, Low heap 444 of 460 MB.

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
  during timed comparisons. Poll every few seconds, or a tighter loop keeps taking it first.
- A fresh or switched worktree needs `pnpm data:bake` before `pnpm test`.
- A new terrain yield can add a ground rebuild at boot, and ground cut after City drapes the
  streets lets them draw over the new surface. Pass such yields into terrain creation, and compare
  boot at 6x CPU throttle.
- Review: `REVIEW_CODEX_MODEL=gpt-6.2-sol REVIEW_CODEX_EFFORT=medium pnpm review --reviewer codex`,
  two rounds.

Evidence, scripts and contact sheets are in `~/Developer/merge-batch-sheets-2026-11-27/` on the
Studio.
