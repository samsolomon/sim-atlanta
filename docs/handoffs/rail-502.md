# Live rail 502 (2026-12-12): fixed in a worker-only PR, not yet deployed

## The fix
- `MARTA_RAIL_URL` is the 443 `/mcsmrail/` URL. 8 s fetch timeout; failures are cached 15 s.
- Only `IS_REALTIME` `true`/`"true"`/`"True"` rows reach the live feed, filtered before grouping by train.
- `scripts/verify-production.py` fails loudly when rail is down. Releases copy it to `smoke/` from here.
- Deploy: worker redeploy (`cd worker && pnpm run deploy` rebuilds `web/dist`). No `pnpm data`, no web or types change.

## Client behaviour (`web/src/core/trains.ts`, `ui/status.ts`)
- The client marks every train in this feed live, so non-realtime rows are dropped, not passed as scheduled.
- While any live train is tracked, all MARTA heavy-rail timetable trips are hidden, so a dropped train vanishes.
- With no realtime rows the timetable shows, the word reads "Timetable", and there is no "Live feed unavailable" notice.
- The key check found 196 realtime and 147 non-realtime rows. Non-realtime rows have `TRAIN_ID` "" and no
  position, which the old code already skipped, so the trains shown do not change in practice.

## Assumed formats (match the two sample rows of 2026-12-12)
All values are strings; `EVENT_TIME` is `M/D/YYYY h:mm:ss AM` Atlanta time; `LINE` is RED/GOLD/BLUE/GREEN;
`DIRECTION` is N/S/E/W. A changed time format would give trains no report time; the verifier warns on that.

## Not checked
That the Cloudflare edge keeps a cached 502 (the tests stub the cache). After deploy, run the verifier.

# Diagnosis (before the fix)

## Cause (high confidence)
`worker/src/marta.ts:10` calls `developerservices.itsmarta.com:18096/itsmarta/...`. That listener no longer
accepts connections. MARTA's developer page now documents the rail API on port 443 under
`https://developerservices.itsmarta.com/mcsmrail/itsmarta/railrealtimearrivals/developerservices/traindata`.

## Evidence (07:25-07:40 ET)
- Production: 502 after 19.5 s, body `{"error":"MARTA responded 522"}`. 522 is Cloudflare's "could not connect
  to origin". It comes through the `!r.ok` branch in `worker/src/index.ts`.
- From the Studio, ports 18096 and 18095 never complete a TCP connect (no key needed to see this).
  443 and 80 connect in about 30 ms. A control host on port 18096 connects, so local egress is not blocking it.
- The documented 443 URL answers in 1-3 s: HTTP 400 JSON, `"ErrorDetails":"Invalid API Key"`, both with no key
  and with a dummy key.
- Developer page: https://www.itsmarta.com/app-developer-resources.aspx. Its sample row has the fields
  `MartaRow` reads. I saw no notice there about the old port, but I did not read the terms page.

## Ruled out
- Missing secret: that returns 503 "not configured".
- Parsing: never reached.
- Worker timeout: the worker sets none. The ~20 s is the connect attempt.

## Key check
The coordinator ran it on the new URL: 200, 331 rows, the current key works.

- When the old port stopped is unknown. The build log suggests live rail was in use around 2026-11-23 (inference).
