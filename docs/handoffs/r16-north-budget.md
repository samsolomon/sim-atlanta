# R16 north Low guard · 29 December 2026 · Refs #1390

Codex owns `samsolomon/r16-north-budget` on merged main `fbbc487ac`, including #1404, #1413 and #1422. The Studio lead owns integration. This is a test-only change. No deploy or new data.

The camera is `1000,-6400,0,53,540` at 384 × 692, 30 March 2027 at 18:02:22 UTC. The guard requires all 13 areas, including R16. The ceiling is 660,000 for the settled median. The separate forced shadow refresh measured 1,412,417 during the earlier #1422 image check. A maximum over ordinary frames would not force a redraw.

The exclusive Studio run used fresh `pnpm data:bake` output and `PERF_ONLY=low-atlantic-ne,low-r16-north pnpm test:perf`. No phone.

| Camera | Triangles | Ceiling | Calls | Geometry / peak MB | Heap GC / peak MB |
|---|---:|---:|---:|---:|---:|
| R16 north | 658,239 | 660,000 | 39 | 168.8 / 168.8 | 339 / 339 |
| Atlantic northeast | 1,430,932 | 1,435,000 | 75 | 153.7 / 153.7 | 297 / 298 |
