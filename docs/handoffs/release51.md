# Release 51 candidate · 2026-12-15

Owner is the release51 integrator. The coordinator owns the A16 comparison and deployment decision.
The package uses main `c7d9b42ed165b133d49926233a8ddbf335c8c230`. This handoff is separate from its source.
No deployment was performed. Roll back to R50 Worker `b6da1132-a491-4765-b82c-fb3536bcfb59`.

- Studio folder `~/Developer/releases/sim-atlanta-release-c7d9b42e/`. See `RELEASE.md`, `A16.md`,
  `smoke/seasonal.log`, `smoke/perf-f208c9145.log`, `smoke/ab-aa885bf51.jsonl`, `smoke/m-*.jpg` and `smoke/previews-*.jpg`.
- Adjacent tarball SHA-256 `50c68c501c99f058f9143b72018479df48e7d5a6efeb556718203cdef87f7045`.
  Verified archive and all 529 checksums in the folder and extracted copy. All 486 dist files matched over HTTP.
- [CI passed on retry](https://github.com/samsolomon/sim-atlanta/actions/runs/49612493229).
  Local strict suite and build passed. Both tiers measured 631/1632 on downtown road lint.
- The coordinator accepted April 375/370 peak and both April and July 341/340 after GC (MiB).
  High east walk reached 469/460 once, with median 456 under the 470 release threshold.
  December Low east walk reached 372/400, High visit 98 programs, Low north 27.809 s.
- Against R50, paired ready medians moved −10/+1 ms on Low/High full board and −6/+24 ms on Low/High east walk.
  The production Gulch slab remains off. The Piedmont view shows the approach edge but obscures the lower face.
