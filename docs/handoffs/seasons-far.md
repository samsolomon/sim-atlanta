# City far crowns · #1306

Codex owns integration on `samsolomon/seasons-far`, code `d0859823d` from `f1fd6dc1e`. Lead pushes. Run the normal release `pnpm data:bake` and web rebuild after R79. The downtown transport fingerprint includes all site sources. No new data format, paid calls, worker changes or strip changes.

- The shared helper takes the mapped crown seed from world coordinates and City's scenery day. Its scale multiplies the source radius. The canvas painter uses the existing managed-green mask so lawn dormancy leaves evergreens green.
- All 12 maps cover 9,829 dominant trees, 117,948 bytes of packed positions and radii, plus 562 ground rail points. Each row admits at most 2,048 crowns, 512 rail points and one 512 KiB PNG. One decoded base at a time, at most 560,000 bytes Low or 2,240,000 High on this board. No refetch. Refused snapshots leave the initial paint in place. A failed decode keeps the previous paint until the next different day.
- The existing east and R16 canvas uploads together cost about 3.96 MB Low or 15.84 MB High before mips. The season pass marks each changed texture once. Auto changes ten times a year. Days 349–70 use 15, 71–86 use 80, 87–101 use 93, 102–127 use 111, 128–159 use 145, 160–273 use 195, 274–300 use 290, 301–318 use 312, 319–332 use 326 and 333–348 use 340. Presets land on their exact City dates.
- Separate weather estimate (1.5–3 hours). Far land and masses lack the near wet darkening. Add a wet setter for east and R16, initialise late meshes and check matched dry and rainy swaps. Out of scope here.
- Proof and logs live in the coordinator's reports/seasons-far directory. Exclusive CDP and Low east-far checks await the integration window. No GO requested.

## Untimed evidence

- The 12 PNGs measured 596,388 bytes Low and 1,517,867 High. The largest was 210,455 bytes. See [January](../log/seasons-far/winter.webp) and [April leaf-out](../log/seasons-far/spring.webp). The winter swap retains dark green crowns in place. Detailed buildings, shadows and the denser High canopy still arrive together.
- The L3 wet-material hypothesis did not reproduce. In dev rain on Low and High with Show full board (13 mounted areas), DowntownWorld had 45 cached entries and 59 vertex-coloured Lambert mesh references. Both sets contained the same 44 distinct materials. Across 80 World instances per tier, including terrain scenery, no material was missing by identity, on the board or after zooming downtown. No late dry material identified. See `after-{low,high}-wet-{rain,close}.json`. This check excludes the independently drawn east far meshes.
- Type check and production app build passed. Full build produced 253 share entries before the final calendar adjustment. All 47 focused tests and 31 worker tests passed. Removing the held refresh in a disposable copy failed the regression test at the first expected decode. The release run passed Rust and pipeline checks, then reported four web failures. Three port collisions passed on dedicated ports. The remaining follow-north test saw one early R16 request instead of zero, also reproduced on unmodified main with the same staged data. See `release.log`, `browser.log`, `main-follow.log`, `final-tests.log` and `revert.log`.

## Elapsed builder time · 27 December 2026, Atlanta

Original estimate 7–12 hours. Setup, implementation and first tests ran 10:26–10:30. Release checks, calendar refinement and proof preparation ran 10:30–10:37, including the Studio queue. Browser evidence and validation ran 10:37–10:41. The L3 read-only check took 10:38–10:39 within that interval (15 minutes estimated). These are elapsed minutes, rounded. The timing window is separate. See `reports/seasons-far/index.html` for 48 captioned captures and `TIMING.md` for the pending commands.
