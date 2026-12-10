# Release 43

The release 43 integrator owns branch `release43` and the candidate from `4b2ea0dbcb1687e913d9eb334be0a70779a8a629`. The cut includes #930, #932, #934, #931 and #933. The release coordinator owns the A16 decision and deployment. Release 42 (`8ead53979`, Worker `34e00dcb`) is the control and rollback.

CI, staged data, explicit bake, strict tests and production build passed. All 26 performance entries and both shader sweeps passed in one exclusive 34m 12.088s run with zero retries. High had 95/93 shader programs on default/board and 478 night-board draws. Low east walk peaked at 351 MB heap and 175.2 MB geometry. Low north's last area took 29,744 ms against 30,000 ms, from 29,904 ms on release 42. The strict suite ran all 41 Python checks and all six browser tests.

The pinned Amtrak archive produced 28 trips. MARTA’s public archive matched the pin ending December 11. The freshly fetched FRA snapshot retained 6,041 crossing IDs and changed 13 records, including nine coordinate changes and six street-name changes. The performance log lists the advisory target misses.

All 100 matched pairs and 25 final browser checks passed. Both tiers adopted the street bake and mounted S6 and S7. All 484 public files matched their HTTP response bytes. The December 12 08:00 ET Green Line position and scene status were Inferred. The first Models checks hit the browser driver’s 75-second limit on URL canonicalization. The canonical Models URL passed on both tiers with zero page errors.

Main moved to `31298dae8` with #936 (Wylie Street wall) and then to `82d96fef6` with #935 (Armour MARTA turnout). The candidate stayed on `4b2ea0dbc`.

The frozen serve directory is `~/Developer/releases/sim-atlanta-release-4b2ea0db/`. `RELEASE.md`, `A16.md`, the `smoke/` evidence and the 771-file SHA-256 manifest are in the verified tarball. The 171,495,125-byte archive has SHA-256 `17cdedeff5a28b08ae8de553c009e454763ac56c0c847e3578b6f4845de29324`.

Next action is the coordinator’s physical A16 comparison against release 42 using `A16.md`, followed by the deployment decision.
