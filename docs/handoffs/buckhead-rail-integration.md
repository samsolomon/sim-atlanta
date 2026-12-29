# Buckhead rail integration · 29 December 2026

Refs #1309. Track owner on `samsolomon/buckhead-rail-integration`. The first local join combines main `78e62486a`, Red contract `129b5127c`, Canterbury `49d330e49` and Gold with Norfolk Southern `09e6e74f2` at `4d95ce737`.

The [join test](../../web/src/city/tiles/buckhead-join.test.ts) compares opposite triangle edges after float32 rounding at z −9372. The worst Gold running surface mismatch was 0 m across twelve Low and High endpoints per tier and four far endpoints. Each span occurred once on either side. The [route sweep](../../web/src/city/route-interval.test.ts) advanced six cars at one metre intervals in both directions on staged Gold paths. Every car crossed in sequence within 1 mm of its signed track in x. Both tiers passed the Canterbury envelope sweeps for both routes. All 37 tests in the join, Canterbury, Gold, NS and route interval suites passed, as did the web type check.

Check the transition from vertical formation sides to inset girder webs against bake 2. The join test compares the rails and ballast only. Red still needs its northern mesh. The mounted City replay, matched still and Follow checks await the North Line integration. The staged sweep tests path placement independently of renderer admission.
