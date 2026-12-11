# Mount re-measure: A16 package for the build cap (2026-12-11)

Branch `mount-profile`, measure only, never merges, no PR. Owner of the next step: the coordinator
(phone run on the MacBook Air, then Sam decides 50 → 25 ms).

- Builds from f08773ad2 (main 2b0741557 merged, marks over the sliced steps). A = as committed
  (cap 50). B = `SHARE.idleMaxMs` 25 in `web/src/core/slice.ts`, not committed, baked again so
  its downtown bake is adopted (same geometry bytes, new code stamp).
- Package, run sheet and Studio dry runs: `~/Developer/ref/codex-batch/mt-mp/mount-remeasure/`.
- Table: `node tools/mount-profile/ab.mjs RESULTS_DIR`.
- If 25 ships, it needs `pnpm data:bake` and a rebuild: the bake's code stamp covers `slice.ts`.
