---
name: cross-review
description: Review this branch's diff read-only with Grok through OpenCode and triage findings under docs/review-charter.md. Use for independent reviews and before opening or merging a PR.
---

# Cross-model review

1. Run `pnpm test` first, and make sure any visual change has been checked in a browser.
2. Run `pnpm review` for a Grok review through OpenCode. To use a different base,
   run `pnpm review -- --base <ref>`.
3. If the script exits non-zero, the review **did not run**. Report the reason. Don't treat
   it as a clean review.
4. Triage each finding against `docs/review-charter.md`:
   - CONFIRMED and in your diff: fix it.
   - PLAUSIBLE: record it for the PR body, and don't edit for it.
   - Visual-only: open the named URL, take a screenshot, then confirm or dismiss it.
5. After fixing, run `pnpm review` once more (round 2). Stop there, and list anything still
   open in the PR body.
6. Tell the user the result in one line, e.g.
   `Review (Grok): 1 confirmed (fixed), 2 plausible, 0 dismissed`.
