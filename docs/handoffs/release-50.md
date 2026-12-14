# Release 50 candidate (2026-12-14)

Package: `~/Developer/releases/sim-atlanta-release-1198beb2/` and its `.tar.gz`
(sha256 `e680f795ed6a9f2dc14b5c3784d8e1d90d693e8f56dfdaf00d86608f9528dbf9`). Source `main` `1198beb2b`.
Results, rollback and the A16 commands are in its `RELEASE.md` and `A16.md`. Not deployed by the integrator.

Open for the coordinator or Sam:

- Run the A16 gate before deploying. `smoke/season-switch.mjs` has not been run on a phone; on the
  Studio at 6× CPU the change stalls 200 ms (R49) against 229 ms (R50), median of three.
- Low north's last area swings around the 32.7 s limit on release 49 as well as 50 (six readings in `RELEASE.md`).
- High night board draw calls read 490 against a ceiling of 495.
- Amtrak trip ids hold the pattern index, so a `?train=` link to an Amtrak train breaks when the feed changes.
