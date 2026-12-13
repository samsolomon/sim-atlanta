# Season designs (13 December)

- **State:** design round only. No PR; nothing merges until Sam picks.
- **Page:** `docs/log/season-designs/README.md` on `design/season-looks`.
- **Lawn work:** `winter/dormant-lawns` (pushed). Its `pnpm test` had three canvas-stub failures that were
  fixed and rerun as a subset; `pnpm test:perf` was stopped part-way and has no result.
- **Variants:** `web/src/landscape/season-looks.ts`, `?dev&seasonlook=`. Production ignores it.
- **After the pick:** date rules for the chosen looks, dispose the `inkFoliageMesh` registration with its
  area if bold branches ship, `pnpm data:bake` for lawns, tests, `pnpm test:perf`, the 29-camera stills, PRs.
- **Render tools:** `~/Developer/ref/codex-batch/winter/tools/` (outside the repo).
