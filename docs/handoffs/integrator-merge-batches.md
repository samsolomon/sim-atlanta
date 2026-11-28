# Merge integrator handoff (2026-11-28, evening)

The integrator lands the PRs Sam picked, in batches. Each batch needs the coordinator's own merge
go; a go covers only the PRs it lists.

## Done

- Every group is merged: batch 1 (`2c74320d`), group 2 with #727 (`da81aa24`), #729 (`584939eb`),
  #730, group 3 (`81db0d05`), #732, #736, group 4 (`0341f96f`: #624 #626 #628 #629 #630 #633 #635
  #636 #640), group 5 (`3a72a96b`: #641 #642 #643 #645 #648 #650 #652 #653 #655 #637), group 6
  (`4e901174`: #657 #658 #659 #660 #661 #662 #664) and #739, the corner sign dim (`25d11e9c`).
  #728, a dropped fix, is closed.
- Release 21 (`25d11e9c`) is live; roll back to release 20.
- Since release 21, merged on the coordinator's go: #737, #734, #679, #710, #741 and docs #731 #733
  #735 (`main` `f299d06d`).
- Release 22 is packaged from `f299d06d`, not deployed:
  `~/Developer/releases/sim-atlanta-release-f299d06d.tar.gz` (SHA-256 `6a4fc0c5…9ec4`), report and
  packaging scripts in `…-f299d06d-evidence/`.
- Release 20 is packaged from `584939eb`:
  `~/Developer/releases/sim-atlanta-release-584939eb.tar.gz` (SHA-256 `6bd3ebda…0afad`), with its
  evidence and packaging scripts in `…-584939eb-evidence/`.
- The 1180 Peachtree crown veil stays single-pass: two passes need one more High program. The held
  branch is `samsolomon/veil-two-pass-held`.

## Open

1. Release 22 waits for the coordinator's decision. At 6x CPU on Low, ready is 7,481 ms against
   release 21's 7,118. About 210 ms is the one-surface-owner pass in
   `web/src/terrain/connector-corridor.ts` running at module load (#710), and about 70 ms
   `web/src/city/ghost-stations.ts` (#741). The north route fills 1.3 s later.
2. #743 records the Amtrak file release 22 ships; it needs a merge go.
3. #742 (white-far) is Sam's decision and is not in release 22. Until it lands, merge nothing that
   adds Low geometry: 164.9 MB, 0.1 under the 165 MB reserve.
4. #610, #612 and #665 are held as rework.
5. Other budgets at `f299d06d`: High night 485 calls (reserve at 495), High programs 94 of 100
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
