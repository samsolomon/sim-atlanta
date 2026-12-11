# Release 46 handoff

The release46 worker owns integration. The City coordinator owns deployment and post-deploy verification. The candidate was built from `3c938f49e5d679d3b5107dd390917e9ba33d25d9` with #951 to #957. Release 45 (`90b19899e`, live Worker `c89cd5cf-103e-4db9-9b3c-a5a871c14168`) is the control and rollback.

The frozen candidate, `RELEASE.md`, `A16.md` and smoke evidence are in `~/Developer/releases/sim-atlanta-release-3c938f49/`. The 172,594,853-byte tarball has SHA-256 `c6d4844e7c992180632568094b624d9a8a98c8087c2986c60293fe3733989a88`. All 711 manifest entries matched. After deploy, run `python3 smoke/verify-production.py` from the extracted release root.

- CI, staging, data, grade, bake, the strict suite and the production build passed.
- MARTA's published archive is still the pin, ending 2026-12-11. Today reads Timetable; 08:00 on December 12 reads Inferred.
- Amtrak was built from the 2026-12-10 file (`cb0b63a4`). No Crescent trip differs from the previous pin. The record is PR #958, waiting for the coordinator's go.
- `test:perf` passed all 26 entries with zero retries: 95 and 93 programs, 478 High night board draws, 427 High board day draws (release 45 also 427), 350 MiB Low east-walk peak heap, 174.6 MiB geometry. Low north missed the 30,000 ms target at 30,584 ms. All misses are in `RELEASE.md`.
- Matched views passed. At Sam's two Freedom Parkway cameras a fresh load leaves S7 in its far form, so the westbound deck stops at the row seam until you look north (documented in #954).
- 41 of 41 browser smoke checks passed. Local HTTP matched all 484 assets.
- The A16 gate did not run: the phone is away. Commands against release 45 are in `A16.md`.
