# Release 44 handoff

The release44 worker owns integration. The City coordinator owns deployment, post-deploy verification and the A16 gate. The candidate was built from `5bbb7afbfb3820b26ca4d81cd781c61ba6728118` with #936, #935, #937, #938, #939, #940 and #941. Main advanced through #942, #945 and #944 during the cut. Release 43 (`4b2ea0dbc`, live Worker `805de12f-3832-4bd8-8267-9959395d3535`) is the control and rollback.

The frozen candidate, `RELEASE.md`, `A16.md` and smoke evidence are in `~/Developer/releases/sim-atlanta-release-5bbb7afb/`. The 142,626,630-byte tarball has SHA-256 `8a7dc1667c668071d36e2638f81444da3fe7390325bd5f26d1da8500b85db352`. All 684 manifest entries matched after extraction. The verifier is at `smoke/verify-production.py` and listed in `SHA256SUMS`.

- CI, the feed hashes, both board staging commands, data, grade, bake, strict tests and the production build passed. The built Crescent feed contains 28 trips. The MARTA public archive still matches the pin ending December 11.
- All 26 performance ceiling checks and both shader sweeps passed with zero retries. High default and board had 95 and 93 programs. High night board had 478 draws against the 486 release limit and 495 ceiling. Low east walk peaked at 350 MiB heap and 174.6 MiB geometry. Low north missed the 30,000 ms fill target at 31,068 ms, versus 29,744 ms in release 43. Its longest load task was 223 ms against a 150 ms target and 300 ms ceiling. Full target readings are in `smoke/perf-results.md`.
- All 120 frames settled. The 250 m High Armour view at 22:00 showed an inherited black rectangle in both releases with the grade pass on and off. Both grade-off frames had 793,710 pure-black pixels out of 1,024,000. The 185 m switch view rendered both tiers at both clocks. The other camera pairs had the expected changes.
- All 25 browser smoke checks passed, including post-expiry **Inferred** MARTA. The local HTTP smoke and the included production verifier each matched 484 assets. The verifier used a fixture MARTA response locally.

The coordinator can run `python3 smoke/verify-production.py` from the extracted release root after deploy. The Galaxy A16 was offline during validation. `A16.md` marks the physical gate to run after deploy with release 43 as rollback.
