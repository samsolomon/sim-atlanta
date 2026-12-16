---
name: cross-review
description: Have another model review this branch's diff read-only before a PR (Claude reviews Codex's work and Codex reviews Claude's, through pnpm review), then triage its findings under docs/review-charter.md. Use when the user says "review", "cross review", "get a second opinion", "have Codex/Claude look at this", or before opening, updating or merging a PR in this repo.
---

# Cross-model review

1. Run the checks for the change's risk (`docs/review-charter.md`, "Checks by risk"), and make
   sure any visual change has been checked in a browser.
2. Commit, then run `pnpm review`. It picks the other model (Claude for Codex's work, Codex for
   Claude's); `--reviewer codex|claude` forces one and `--base <ref>` changes the base. Run it in
   the background if your harness allows that.
3. A review that did not run is not a clean review: a non-zero exit (including a reply without
   MERGEABLE or NEEDS FIXES) means report the reason. It says `nothing to review` for a branch
   with no changes.
4. Triage each finding against the charter:
   - CONFIRMED and in your diff: fix it.
   - PLAUSIBLE: record it for the PR body, and don't edit for it.
   - Visual-only: open the named URL, take a screenshot, then confirm or dismiss it.
5. After fixing, review once more (round 2). Stop there, and list anything still open in the PR
   body.
6. Put the verdicts in the PR body, send the coordinator the head, and wait for the merge go.
   Report the result in one line, e.g.
   `Review (Claude, abc1234): MERGEABLE; 1 confirmed (fixed), 2 plausible, 0 dismissed`.
