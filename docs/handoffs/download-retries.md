# Pipeline downloads try again (2026-12-26)

CI's "Build map data" step failed nine times on #1277 because `data.transportation.gov` answered 503 (once 500):
seven times on the FRA crossings, twice on the TMAS counts in `vignette_traffic.py`. Each call had one attempt.

- **Rule:** six attempts, 5, 10, 20, 40 and 60 s apart. A longer `Retry-After` in seconds is honoured up to 60 s.
  HTTP 429 and 5xx, failed connections, timeouts and bodies that break off are tried again. Other HTTP errors
  fail at once. The last failure names the URL and the error, and no partial file is saved.
- **Rust:** `pipeline/src/download.rs`, for the MARTA, Amtrak, FRA and NARN downloads.
- **Python:** `pipeline/scripts/fetch_retry.py`, for `vignette_traffic.py`, `arterials.py` and
  `neighborhoods.py`, the scripts in `pnpm data` and `pnpm data:vignette` that use `urllib`.
- **Not changed:** `feed_watch.py`, `fetch_east_osm.py` and `gulch_slab.py` still try once.
  `king_memorial_corridor.py` has its own five attempts. None of them runs in `pnpm data`.
  `extract_overture.py` reads Overture through DuckDB, not `urllib`.

**Limits**
- The waits add up to 135 s, so an outage longer than that still fails the build.
  In a live run on 2026-12-26 the FRA download needed three attempts and the TMAS counts all six, so the
  margin is thin while that server is this busy. CI asks for the TMAS counts twice per build; keeping the
  first answer would halve that risk.
- A Rust download may take 600 s per attempt. A server that accepts the connection and then hangs could use up
  CI's 30 minutes before the sixth attempt.
- `vignette_traffic.py` does not check for an ArcGIS error sent with status 200, as `arterials.py` does. It would
  read that as a board with no HPMS roads. This was so before.
