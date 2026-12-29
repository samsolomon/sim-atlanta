# Tacoma, 2026 shape

Refs #1071. Study, photo links, stills, cost and known differences: [road-tacoma.md](../road-tacoma.md).

- **Modelled:** 2026 Toyota Tacoma TRD Off-Road, Double Cab, 5 ft bed, 4x4, black flares (coordinator's choice).
- **Price:** City adds 0 triangles, draws, programs, textures and heap in every view. Lab geometry: High 2,382 triangles, Low 698, City form 422.
- **City cap:** 422 for this truck, allowed by the coordinator on 28 December. Low has 2 triangles spare.
- **Paints:** three from Toyota's 2026 range; source in the study.
- **Paid for:** Low takes City's eight-sided wheels and a shallow bed.
- **Visitors:** the Model Lab's `midsizePickup` entry shows this truck once merged. City, East Portal and the art-map atlas are unchanged.
- **Waiting on:** Codex review (run by the lead), then Sam's and the coordinator's word. City traffic placement and pickup share are a later PR.
- **Test note:** a 1 mm change to the door width only moves a shared edge off a test's sample point.
- **Gap:** no lit night photo, so night lighting is illustrative.
- **Still to do:** handles, tailgate and step detail, hex grille, night view, the small dashes above the far bed rail (cause not confirmed, so not touched).

**Checks:** `tsc` clean; vitest for `road-tacoma`, `road-cars` and `src/models/` passed (296 tests); `CHECK_STRIP_OFF=1` build: 36 outputs, 0 leaks (37 before the paint step; the Lab no longer importing the older pickup's paints is the likely cause, not compared).

**Not checked:** the browser tests in `web/tests/`, night, a phone.

**Perf lock:** untimed jobs only, one at a time, each under a minute, -05:00: `tacoma-stills` (about 18:22 and 18:37), `tacoma-checks` (about 18:56 and 19:15), `tacoma-shape`, `tacoma-probe` and `tacoma-sheet` (repeatedly from about 19:06 until this commit). Earlier `tsc` and vitest runs, up to 18:22, ran outside the lock.
