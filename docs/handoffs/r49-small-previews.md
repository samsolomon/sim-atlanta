# R49 small fixes, PR 1: winter previews, release check, projection test

- **Previews** (`scripts/share-previews.mjs`): clock 2026-12-14 14:00 (Sam approved winter pictures). Fixed the
  missing trees and house: `open=board` leaves R16 out, so the script now clicks Show full board and waits for
  all `areaCount()` areas. Before (live R48) and after, all 29: `docs/log/release49-previews/previews-{1..4}.jpg`.
  The release must render new pictures (`pnpm build`), not copy release 48's.
- **Release check** (`scripts/verify-production.py`): copy this version to the release's `smoke/`. Fails when
  buses are live and none has a `routeId`; zero buses passes and says so; an unreadable bus feed only warns.
  Short or stalled transfers are refetched, and there are at least 3 rounds. Run against production with release
  48's dist on 2026-12-12: 17 trains, 87 of 87 buses routed, 484 assets matched.
- **Projection test**: rebased on MARTA feed f6a02f3b32a1 (ends Fri 2027-04-16, last trip 02:11 on the 17th).
  It is still gated on that end date, so the next feed will skip it again without saying so.
- No app, worker or data change; no redeploy needed for any of this beyond the new pictures.
