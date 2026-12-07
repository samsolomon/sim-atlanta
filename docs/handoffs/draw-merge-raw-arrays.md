# Draw-call merge on raw arrays (2026-12-07)

- Owner: merge integrator. Branch `samsolomon/draw-merge-raw`.
- What: `city/draw-merge.ts` gains `concatBaked`; the sign merges and the underpass soffit use it.
- Why and numbers: `docs/perf.md`, "Draw-call pass".
- Deploy: `web/src/terrain` changed, so a release needs `pnpm data:bake`, a rebuild and a redeploy.
  No data or Worker change.
- Next: the coordinator's go. `?perf&merge=off` still keeps every mesh apart.
