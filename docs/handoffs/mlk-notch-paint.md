# MLK link ramp notch: ramp paint on approach fill · 2026-12-16

Owner: the wavy-viaducts worker. Branch `samsolomon/mlk-notch-paint`, off main bf8e68277.
Next: the coordinator reads the diff and gives the merge go. Deploy: `pnpm data:bake` and a rebuild. The
ground map is baked (`ground-bake.test.ts` fails as stale until the bake runs), so this is not runtime-only.

Cause: not the zebra crossing. `paintConnector` paints the link ramp's ground strip; the bridge-approaches fill
beside the MLK deck samples the same ground texture, so the ramp's asphalt and lane dashes show on fill that has
no deck tread. Fix: `offStreetDecks` in `web/src/terrain/connector-paint.ts` cuts strip rows whose centre is
within a street deck's half width + 3 m (`DECK_APPROACH_REACH_M`). Test: `connector-paint-decks.test.ts`.

Stills (BEFORE main | AFTER) in `docs/log/mlk-notch-paint/`: notch-high/low (cam 552,600,180,45,60), close-high/low
(552,598,180,55,25), floor-high (552,596,30,60,40). The pale-approach-versus-deck shade difference still exists
but no longer reads as a hole, so fix A (deck tread) is not needed. Minor: the strip now ends 3 m short of the
deck, so a small stretch of ramp asphalt beside the deck is bare ground colour. Lint: both tiers pass, numbers equal
main's; budget unchanged.
