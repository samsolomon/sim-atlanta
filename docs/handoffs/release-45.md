# Release 45 handoff

The release45 worker owns integration. The City coordinator owns deployment, post-deploy verification and the A16 gate. The candidate was built from `90b19899e4a94a87027eb3084fa24c909cfb559d` with #942, #945, #944, #946, #943, #947, #948, #949 and #950. Main advanced to `8b7e17f4d` (#951) during the cut and is not included. Release 44 (`5bbb7afbf`, live Worker `f1691a01-9f92-4dbb-98d1-e07d86a1ec15`) is the control and rollback.

The frozen candidate, `RELEASE.md`, `A16.md` and smoke evidence are in `~/Developer/releases/sim-atlanta-release-90b19899/`. The 229,485,240-byte tarball has SHA-256 `e7e23aeabaffd6caf48861b0833df5c64145e9ab93f36fbb6706098a87134d0b`. All 770 manifest entries matched after extraction. The verifier is at `smoke/verify-production.py` and listed in `SHA256SUMS`; run `python3 smoke/verify-production.py` from the extracted release root after deploy.

- CI, the feed pins, staging, data, grade, bake, the strict suite and the production build passed. The public MARTA archive on December 10 is still the pin ending December 11. The post-expiry view reads Inferred.
- `test:perf` passed all 26 entries with zero retries: 95 and 93 programs, 478 High night board draws, 350 MiB Low east-walk peak heap, 174.6 MiB geometry. Low north missed the 30,000 ms target at 30,315 ms (release 44: 31,068). All target misses are in `RELEASE.md`.
- High night board draws read 478, and 482 with `east=1`, on both releases.
- 192 matched frames settled. The Armour black block is gone and no large black block remains. The autorack end door is very dark brown by day, not pure black.
- 33 of 33 browser smoke checks passed. Local HTTP matched all 484 assets.
- Release 44's A16 gate ran and was even. Release 45's is to run after deploy.
