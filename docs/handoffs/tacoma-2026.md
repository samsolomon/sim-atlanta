# Tacoma, 2026 shape

Refs #1071. Study, photo links, stills, cost and known differences: [road-tacoma.md](../road-tacoma.md).

- **Modelled:** 2026 Toyota Tacoma TRD Off-Road, Double Cab, 5 ft bed, 4x4, black flares (coordinator's choice).
- **Price:** City adds 0 triangles, draws, programs, textures and heap in every view. Lab geometry: High 2,288 triangles, Low 698, City form 422.
- **Over cap:** City is 422 against 390. The squared, proud fenders and a shell with no slits take it; the tests hold 422 until that is approved. Tried: Low with City's eight-sided wheels and a shallow bed, and fewer City body stations (which opened hairline slits or drew the City fender in under 6 cm). Measured on City: without the headlamp, tail lamp, grille and bumper pieces altogether it is 398, so no plainer set of those reaches 390. Without the mirrors as well it is 382. Low is 698 of 700, so the detail stage has no room there.
- **Headlamps:** not cleanly cut into the fender corners yet; see the study's known differences.
- **Test note:** a 1 mm change to the door width only moves a shared edge off a test's sample point.
- **Paid for:** Low takes City's eight-sided wheels and a shallow bed.
- **Visitors:** the Model Lab's `midsizePickup` entry shows this shape once merged. It should not merge as a bare shape. City, East Portal and the art-map atlas are unchanged.
- **Waiting on:** the coordinator's answer on the shape. No paint work before it.
- **Gap:** no lit night photo, so night lighting is illustrative.
- **Still to do:** paint list, lamp and grille detail, handles, tailgate, night view, the belt-kick sliver, ragged tail lamp tops.

**Checks:** `tsc` clean; vitest for `road-tacoma`, `road-cars` and `src/models/` passed (296 tests); `CHECK_STRIP_OFF=1` build: 37 outputs, 0 leaks.

**Not checked:** the browser tests in `web/tests/`, night, a phone.

**Perf lock:** untimed jobs only, one at a time, each under a minute, -05:00: `tacoma-stills` (about 18:22 and 18:37), `tacoma-checks` (about 18:56 and 19:15), `tacoma-shape` and `tacoma-probe` (repeatedly from about 19:06 until this commit). Earlier `tsc` and vitest runs, up to 18:22, ran outside the lock.
