# Tile spike 0b (scaling plan v3, §6 increment 0b)

Branch `samsolomon/tile-spike` (throwaway; nothing merges), continuing from `ec556112f`. Owner: the
tile-spike agent. Plan: `docs/scaling-plan-v3.md` at `a31ad7e12` on `samsolomon/stream-plan`, §6 0b.
Evidence: `docs/log/tile-spike/0b/`. Increment 0's report is `docs/handoffs/tile-spike.md`.

Status: **in progress.** Item 2 (route bench) is done. Items 1, 3, 4 and 5 are open.

## Sam's decisions (plan §8)

Decided by Sam on 2026-12-08, relayed by the coordinator:

- **Decision 3: yes.** Detail behind the camera may drop to a coarser coloured form.
  *Clarified the same evening (about 22:00):* on a full budget, detail behind the camera softens to a
  coarser coloured form and never disappears or goes white. On desktop, with a larger budget, that should
  be rare. Prefer keeping loaded detail over freeing memory early.
- **Decision 6: yes.** The current budgets stay.
  *Amended the same evening (about 22:00), replacing the morning answer:* Low's budgets stay (the A16 is
  the floor). High's memory budget does not stay. It will be re-set from a desktop headroom measurement
  (a separate agent, desktop-headroom) and scaled by device (`core/device-tier.ts` already reads memory and
  cores). High's draw and program ceilings are unchanged for now. This report treats High's tile budget
  and cache size as a parameter, not as the fixed 300 MB geometry and 460 MB heap, and reports looks and
  costs at 1×, 2× and 4× today's High budget where that is cheap to add.

Waiting on this report's stills and numbers: decisions 2, 5 and 7, and the re-pack threshold.
Safari (item 5): Sam runs the iPhone check later. The one-page list is kept ready and doesn't
block the other items.

## 2. The level 0 route, on the A16: go (route A)

**Go: route A gives the first tile in 0.14–0.64 s and all five in 0.48–0.86 s on the A16. Both
gates are 3 s and 10 s.** Route B builds a whole row in 1.6–2.0 s in a Worker. Its first row
arrives at 3.03–3.13 s, just past 3 s, and both rows arrive by 4.9–5.2 s.

The bench is one page, `/spike-bench.html?suite` (commit `76f4606d7`, build `serve-0b1`). It
loads the five sample tiles nearest first from the phone's Five Points opening target: tower,
park, house, landmark, then mixed. It runs every config six times, with a fresh Worker and
cache-busted fetches on each run. "Loaded" means the tile's geometry and maps are on the GPU and
drawn once into a 1×1 target. The page timestamps each tile when it is posted to the Worker,
when the reply arrives (split into fetch-and-inflate and unpack), and when the upload finishes.

The coordinator ran it on the A16 over adb from the Air (`localhost`), so the network cost is
close to zero. The times below are CPU, plus inflating the gzip in the Worker.

| Config (A16, Low) | First tile, ms (6 runs) | All five, ms | Bytes on the wire |
|---|---|---|---|
| A, whole, 1 Worker | 228–504 (median 375) | 479–858 (median 638) | 8.43 MB |
| **A, whole, 2 Workers** | **137–241 (median 222)** | **478–572 (median 490)** | 8.43 MB |
| A, by quarter, 1 Worker | 354–530 (median 404) | 617–706 (median 655) | 10.27 MB |
| A, by quarter, 2 Workers | 474–638 (median 602) | 631–795 (median 679) | 10.27 MB |
| B (east S5, then row 1) | 3,034–3,129 (median 3,072) | 4,875–5,167 (median 4,959) | 1.22 MB |

- **Per tile on the A16 (route A, whole, 2 Workers, run 3):**
  - Fetch and inflate takes 91–320 ms over adb.
  - Unpack takes 15–50 ms.
  - Upload takes 15–52 ms.
  - The landmark tile (3.99 MB gz, 12.4 MB unpacked) is the slowest, at 439 ms to reply and 52 ms to upload.
- **What this means for the spike's 1.4–3.3 s per tile.** Unpacking a pre-merged level 0 pack isn't
  the cost. The spike's figure mixed in coarse tiles that the Worker merged from up to 64 leaves at
  run time, with up to 18 queued behind one Worker.
- **Quarters don't help on the phone.** Four quarter files arrive later than one whole file in
  every config, and they cost 22% more bytes. Each quarter here carries its leaf's whole ground and
  light maps, which overstates a real quarter cut by 25–170 KB per file.
- **Route B is a row builder, not a tile builder.** Today's builders make a whole row: east S5 is 3
  leaves and row 1 (`summerhill-north`) is 4. They ran in a Worker with only one shim,
  `document.createElement('canvas')` backed by an OffscreenCanvas, which the ground map needs. Two
  stand-ins were needed:
  - A stand-in parent board, so `connect()` is skipped. Seam work isn't timed.
  - The near houses built at once (`globalThis.__spikeHouses`), as the level 0 export had them.

  Its output matches the page export leaf for leaf: 41,36 has the same building draws, 52,010,
  11,825, 3,770 and 4,535 triangles. The only differences are trees: 1,031 instances against 485 in
  one draw, so Low's tree thinning differs. On the A16, building east S5 takes 1,982 ms plus 660 ms
  to cut. Row 1 takes 1,597 ms plus 421 ms. The page waits for each row in turn.
- **Bytes.** Route A sends 8.43 MB for the five tiles and route B 1.22 MB for the two rows' sources,
  about 7× less per km². On a real phone network that gap, not the CPU, is what separates them.
  That bears on §8 item 7 (how much a phone visitor downloads), which this bench doesn't settle.
- **The Studio can't stand in for the phone here.** CDP's CPU throttle slows only the main thread,
  so route B read the same at 6× as unthrottled: 0.29–0.44 s per row. Route A on the Studio at 6×
  takes 34–142 ms to the first tile and 161–286 ms for all five.

Logs: `0b/bench/a16-suite.txt` (the A16 page text) and `0b/bench/studio-6x-suite.txt`.
