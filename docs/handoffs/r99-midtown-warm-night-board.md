# R99 · Midtown opening allowance, High night-board draw, warm-up off the shadow frame

Live 1 January 2027 at 23:28 Atlanta time. The release coordinator reported 1,051
matching public assets, 25 live trains, 119 live buses, 60 fps and no exceptions.
Worker `e4d7ca24-172e-45ff-aa61-0766dfee4af4`, rollback R98
`f3ba670d-9289-459f-a298-b9d4d46f32c1`.

**Built from main.** Release head `05a0b0eaef6bd8485391297c5a14a3b0b7b42985` is R98
(`65c389dde`) plus #1664, #1666 and #1668 (and #1661's longer R16 performance sample, in the
perf module). Main CI passed on that commit. `pnpm data:bake` ran before both marked
production builds.

**Candidate verified.** Two marked production builds matched across 1,053 files (62 assets,
1,346 Wrangler entries). Manifest SHA-256
`9424f48c54eed940461d31e1ae87597a4478de581b04fdb90cbb1b63f7217a53`. The worker bundle, the
road pin, the rail and bus timetables and the ground bake ID (`765642cbe36f7e70`) are
unchanged. The transport fingerprint moved from `cf111d0c7d86fc88` to `0fca80ea5b4409ea`
because it hashes site sources; the aligned payloads match R98 in both tiers. Against R98:
20 added, 20 removed, 257 changed. Production modules that changed: `opening-shots.ts`,
`city.ts` and `prewarm.ts` (city chunk), `midtown-skyline-biltmore.ts` (sections chunk) and
`perf.ts`.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| #1664 | `b5d91d6bd` | Low gives the Bank of America Plaza opening 150 ms of extra shader warm-up after colour is ready. Every other start, including a move into Midtown from elsewhere, keeps 420 ms. Ansley Park was tried on two pairs and not kept (Ready slower, first colour longer) (#1645) |
| #1666 | `a9a32650e` | The Biltmore's illuminated lettering draws in one pass instead of two, which takes the High night board from 496 calls back to 495 (#1441) |
| #1668 | `05a0b0eae` | The warm-up waits one frame when the main shadow map is redrawing, then draws at most four a frame, so the 223-draw frame at High West 17:30 (shadow 86, finishing 23, warm-up scene 114) cannot add up (#1638) |

Docs and data code that merged alongside, not shipped in the build: #1663 (R98 record),
#1667 (the "Before a release" list in `docs/perf.md`) and #1671 (a pure function for road
traffic density and speed by hour, used by nothing yet).

## Checks

**Real draws, desktop** (marked camera-test build, 1440 × 900, clear, 30×, 12 January, three
runs, peak real WebGL draws after arrival at R16):

| Tier and state | Real draws, three peaks | Max | Ledger peak |
|---|---|---:|---:|
| High 17:30 sun up | 211, 211, 209 | **211** | 217 |
| High 18:00 sun at zero | 151, 152, 154 | 154 | 217 |
| Low 17:30 sun up | 147, 146, 145 | 147 | 214 |
| Low 18:00 sun at zero | 94, 93, 92 | 94 | 214 |

All 12 runs stayed within 220. The full `pnpm test:perf` passed all 39 rows once, timed, with
no retries and no late compiles; `high-night-board` measured 495 of 495 (5,849,289 triangles,
87 programs).

**Phone** (A16 Low, USB, cache off, nine alternating pairs against frozen R98, pairs started
within 0.3 °C, medians in ms, R98 to R99):

| Opening | Ready | Worst gap | First colour |
|---|---:|---:|---:|
| Downtown | 7699 to 7707 | 477.8 to 366.9 | 366.7 to 355.5 |
| Midtown (Bank of America Plaza) | 7746 to 7339 | 344.5 to 344.4 | 77.8 to 133.4 |
| Brookwood | 6977 to 6948 | 400.0 to 411.1 | n/a |

The wide link ran once on R99: Ready 7241, worst gap 255.7, east S3 at 12.338 s, S2 at
12.918 s, R16 at 16.424 s. Three runs each is a small sample. R98's Downtown Ready ranged
7552 to 9563 and R99's Midtown Ready 7329 to 8704, so the Downtown gap gain is mostly one R98
outlier and is not a result of #1668.

## Known items

- **Midtown first colour is 55.6 ms longer** (77.8 to 133.4 ms median) for the opening that
  got the 150 ms allowance. Its worst gap did not move and Ready is 407 ms sooner.
- **Low West sun-up frames over 1.5 million triangles.** The release check compared the
  planned ledger total (1,494,623), which is inside the cap. Real drawn triangles peak at
  1,506,329 to 1,507,049 in the three R99 runs (R98: up to 1,589,278, R97: up to 1,629,087),
  in a few of about 1,200 frames, 2 to 4.5 s after the camera settles while rows load. Each
  peak frame contains the full sun shadow redraw (about 893,000 triangles against 593,000 for
  the scene). At zero sun the peak is 712,325. No ceiling rose. The fix is in #1654: send only
  the trees inside the shadow box, and skip shadows for placeholders of areas not loaded yet.
- The High night board sits exactly at its 495 ceiling; four more calls are needed for the
  BeltLine rail reserve (#1441).
- High 17:30 has nine draws of headroom under 220.
- Not in this release: #1641 and #1639 (Peachtree and the Lenox bus bay).

## How the release gate changed

R97 and R98 went out with `high-night-board` at 496 against 495 because the staging run
measured draws with its own harness and did not include that row (found while checking
#1666). The release list now lives in `docs/perf.md` under "Before a release".
