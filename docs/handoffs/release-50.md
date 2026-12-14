# Release 50 candidate (2026-12-14)

Package: `~/Developer/releases/sim-atlanta-release-1198beb2/` and its `.tar.gz`
(sha256 `25b4ed8fcee46563d4537ef2aee60af391968dc8007e43e5aac8bee2a9f994bf`). Source `main` `1198beb2b`.
Results, rollback and the A16 commands are in its `RELEASE.md` and `A16.md`. Not deployed by the integrator.

Open for the coordinator or Sam:

- Run the A16 gate before deploying. `smoke/season-switch.mjs` has not been run on a phone.
- Low north's last area swings around the 32.7 s limit on release 49 as well as 50 (six readings in `RELEASE.md`).
- High night board draw calls read 490 against a ceiling of 495.
- Amtrak trip ids hold the pattern index, so a `?train=` link to an Amtrak train breaks when the feed changes.
