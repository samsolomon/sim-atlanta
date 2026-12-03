# Studio streaming handoff (2026-11-30)

Owner: the streaming agent on the Mac Studio (worktree `streaming`). It moves to Sonnet at this
point (coordinator, usage). Coordinator: the Air City-view Claude. Plan of record:
`docs/streaming-plan.md`. Order: 1b → 4 → 2 → 3 → 1a.

## Merged

| PR | What |
|---|---|
| #763 | The plan (increment 0), with Sam's decisions D1, D4 and D5 recorded in §9 |
| #773 | 1b: R16 unmounts to white behind `?stream=1` (`city/stream/residency.ts`, `stream-city.ts`; seam snapshot `keep()`; `closeJoin`/`disconnect`/`SquareMosaic.unmount`; North Line `retract`; `unmountNorthFreight`; growth check `low-r16-stay`/`low-r16-visit`, re-timed: −16.9 MB geometry, −44 MB heap) |
| #782 | The white placeholder at night takes the ground's albedo `#b5bd97` with no emissive, instead of glowing blue |

## Increment 4

### Merged: #786, row 1 mounts under `?stream=1`

Registration (`sections.ts` south rows), loading (`SquareMosaic(…, south)`: within 300 m of the
target, a destination or a followed vehicle), the seam ground blend, the seam buildings
(`seamBuildings`), `disconnect` refusing to unmount a row another stands on, and the Node
mount/unmount test. The south band builds its z 1100 join only under `?stream=1` (`addSection`
option `southRows`), so Low's ground without it is today's.

### This PR: `samsolomon/streaming-4-decks`, row 1 draws white and unloads

- **`south.bin.gz`** (12.5 KiB gz): row 1's 442 white masses (286 of 286 footprints over 150 m²
  covered) and 16 white flyover decks, baked after the board's own file, so `board.bin.gz` is
  byte-identical to main's bake (decompressed hash compared, 2026-12-01). City fetches it only
  under `?stream=1`, beside the board's file and never waited for with it. Without `?stream`
  nothing is fetched or drawn.
- **Decks** (`placeholder-deck-bake.ts`, WPH2 sections): each road bridge's drawn tread sampled
  from the row's built `deckAt` (exposed on the area), at most 10 m apart and simplified to 0.1 m,
  one width per stretch probed sideways. **The seam gate** compares the row's deck ends at z 1100
  with the south band's, across the whole width, within 0.1 m; at least one pair must be found,
  and on failure the row gets no decks (the bake prints why, and `placeholder.test.ts` fails).
  2026-12-01: 6 pairs, worst 0.061 m. Ends on an area edge are cut flush with it; bends are mitred.
- **Unload.** `unmountArea` now finds row 1's white, so the stream driver can unload it (budget
  pressure, or `?stream=eager`): in view past 5 km it dissolves first (D5). The driver's `wanted`
  uses the load rule (`SquareMosaic.reaches`), so it never unloads a row it would reload from the
  same view (held 40 s at 200 m north of the seam, 6 km out: no changes). Growth entries:
  `low-row1-stay` and `low-row1-visit` (route `row1visit`).
- **Manifest.** `city/stream/boards.ts` builds `BoardEntry` records from `sections.ts`; City's
  driver reads its boards from it; row 1 is white-floor, parented on the south band.
- **`scene/boards.json`** is its own PR (`samsolomon/streaming-4-boards-json`): the bake writes it, the contract test holds it. Nothing reads it yet (see plan §7).
- **Review.** Codex `gpt-6.2-sol` medium, two rounds: 4 findings in round 1, 2 in round 2 (one
  not a defect: with `board.bin.gz` missing there is no white, so row 1 stays mounted, the
  designed fallback). The round 2 fix (flush deck ends) is unreviewed.
- **Checks and stills** are in the PR. Scripts: the 2026-12-01/02 session's scratchpad `inc4/`
  (`bake.sh`, `window1.sh`, `perf.sh`; poll for the lock every few seconds, check `pbpaste` first).

**After road kit's #793 (row 1 Connector paint) lands:** re-shoot `cam=354,1080,0,55,150`; drop or
narrow the 8 m ground fade if it smears the painted lanes.

**Still open, not mine:** the Capitol Avenue deck ending at z 1100 and the ramp deck jog at
`cam=41.8,1100,0,60,100` were road kit's (#789 took them up); check them with row 1 loaded.

## Increment 2: the scheduler (PR from `samsolomon/streaming-2-scheduler`)

- `city/stream/scheduler.ts`: `BuildTurns` (one build at a time, ranked when a turn is handed out:
  needed, then nearest, then speculative) and `ahead()` (the pan 1 s on, capped at 600 m).
- `SquareMosaic` only under `south` (`?stream=1`): `addSection` takes `turn`, awaited between fetch
  and build (R16's ramp study too). A south row or R16 the camera is heading for loads early and is
  held for 3 s; a speculative build nobody heads for by its turn is dropped; a failed one shows no
  notice. Nothing is prefetched during the opening hold.
- Demotions are not sliced: at 6x CPU (A16 viewport, dev server) an unmount shows one 88 ms task
  (row 1) or 88 + 128 ms (R16).
- Gates (2026-12-03, against main 32f9dac5 in one window): default entries identical; low-north
  195/195, low-r16 348/341, low-zoomout 0/0, low-dolly-stream 222/230 ms; dolly heap Low 317/318,
  High 412/412 MB. New entries `low-dolly-stream`, `high-dolly-stream` require row 1 to mount while
  they sample (`mounts`). The job script is the session's scratchpad `sched/job.sh`.
- Review: Codex `gpt-6.2-sol` medium, two rounds, seven findings fixed; round 2's fixes unreviewed.
  Untested by unit tests: the follow-up when a parent mounts, dropping a stale prefetch, and a
  failed prefetch.

## Increment 3: carried items done, the rest waits (2026-12-03)

- **Carried items** (`samsolomon/streaming-3-carried`): the unmount's long task was the Connector
  traffic rebuild (99 ms row 1, 79 ms R16 at 6x; disposing is 3-5 ms). Its cars and headlight pools
  are clipped at once and the rebuild waits for a still camera (at most 15 s). It is deferred, not
  sliced: about 100 ms (R16 also 128 ms) still runs in idle time. Tests for the three prefetch paths
  (`square-mosaic.prefetch.test.ts`); a failed prefetch waits 30 s.
- **Default-on is blocked** by the paint hand-over at the bridge approaches at row 1 (road kit's
  correction to #804, 2026-12-03: not ink). Road kit is fixing it. No flip PR until then.
- **Blink check built** (`scripts/stream-blink.mjs`): 36 of 36 views matched on `0f79e299`
  (2026-12-03; Low at night needed one automatic recapture of a half-built stream-off frame);
  `--no-mask` flags board, dolly-6000 and dolly-2000. `dolly-900` on High reads up to 0.05% (flag
  line) from Connector cars re-seated by row 1's mount. Settled frames only.
- **Next, when unblocked** (coordinator's OK on the 5-line plan): flip white-floor boards on by
  default (`?stream=0` off); the blink harness (may be built before); `test:perf` vs main with row 1's
  white and south-join cost against Low's 1.5 MB headroom; the A16 run on frozen builds.

- **Flip branch** `samsolomon/streaming-3-flip` (not merged): streaming on unless `?stream=0`
  (`city/stream/mode.ts`); `low-r16-stay` pins `stream=0`. With main's #811 (2026-12-03): blink
  36 of 36 match, seam gate 6 pairs worst 0.085 m, stills in
  `docs/log/streaming/3-flip-row1-sites.jpg`.
- **Item 4 (done, accepted):** `test:perf` flip against main d687607f5 passed. Low default geometry is
  165.1 MB against streaming's 165 MB Low session budget; note it in the flip PR.
- **Item 5, first A16 run (75853f69, 2026-12-03):** openers and the still mount match `stream=0`; the
  traffic rebuild broke the 100 ms rule at row 1's mount and unmount. Sliced in PR #813, merged
  into this branch; a second A16 run is owed (`dollystream`, `row1visit` default, eager and
  `stream=0`, `r16visit` default and `stream=0`).
- **Default-on gate (coordinator):** streaming's own per-frame work under 100 ms on the phone, never
  stacked with a near-house build in one task, and no route's long task over the `stream=0`
  control's worst in the same phase.
- **Second A16 run (ed8b79b4):** the slice holds (nothing over 0 ms within 1.5 s of an unload; row 1
  mount 136-152 ms, near-house). #813 merged (`7cb5f873`). `dollystream` was invalid in both passes:
  the zoom prefetch requested R16 after a stalled frame. Fixed in PR #814, merged into this branch,
  with R16's two mount rail steps split. Return-phase tasks are the same near-house builds with
  streaming on or off at 6x.
- **Flip branch Codex round 1 (131974bd):** the perf gate could count a remounted row twice (fixed);
  open, plausible: watch the z 1100 seam during row 1's dissolve at night on `route:dollystream`.
- **#814 merged** (`fce15737`). **Third A16 run (9fbad0ef, 2026-12-03): the flip passes the gate.**
  `dollystream` mounted `summerhill-north` 3 of 3. Five alternating `row1visit` pairs with one tab,
  return-window worst task: streaming 576, 210, 485, 212, 247 ms; `stream=0` 670, 673, 230, 374,
  363 ms. The stalls over 450 ms are in both arms (`docs/next-steps.md` 3c).
- **Now:** PR #816, rebased onto `fce15737` (tree identical to 9fbad0ef) and again onto `9a26bb81`
  (#815; only the build log conflicted). Coordinator's conditions for the go:
  full CI green, `?stream=0` kept, send the head; the coordinator checks the merged tree.
- **Codex round 2 (675318ef):** the gate let R16 fill in for a missing area, and
  `board-exterior.test.ts` did not expect row 1's white in the full board view. Both fixed; the
  fixes are unreviewed.
- **After the merge, watch:** the z 1100 seam while row 1 dissolves at night on `route:dollystream`.

## Then increment 1a (estimates sent to the coordinator)

- **2. Scheduler** (8–12 h plus about 1 h of lock): priorities, prefetch, sliced demotion, a
  `low-dolly-stream` entry, and a 6× A/B against r24.
- **3. Default-on** for the white-floor path (6–10 h): the blink harness (openers, wide, board,
  dolly; both tiers; 14:00 and 22:00), `test:perf` on both tiers, then the coordinator's A16 gate.
- **1a. Free detail** on today's 12 areas: last; plan §8.

## Decisions (Sam, 2026-11-29; plan §9)

- **D5 yes.** In-view unmount of a white-floor board that is unwanted, more than 5 km away and
  over budget, with the 1 s dissolve. It's on by default in the stream path.
- **D1.** Not by default: areas behind the camera aren't demoted.
- **D4.** Refilling from far after a zoom-out is accepted as "far first, detail streams in".
- **Open, for the east strip and beyond:** D2 and D3 (a closer far switch and a coloured far form).
  Not needed for row 1.

## Gotchas

- **Messaging.** `orca orchestration send --on air` fails (stale pairing). Use
  `orca orchestration reply --id <the coordinator's latest msg id> --from orca_session_id:$ORCA_AGENT_SESSION_ID`.
  Double-check every hash you send; I once sent a wrong head and had to correct it.
- **Perf lock.** Timed runs take `~/Developer/perf.lock` (a mkdir lock with an owner file). The
  lock-guarded script pattern is in this session's scratchpad (`b1/growth.sh`): bash with
  `trap … EXIT INT TERM`. `PERF_ONLY=a,b node scripts/perf-budget.mjs` runs only those entries.
  Don't start a lock waiter when merge-batches has announced a window; it could grab the lock
  first.
- **Browsers.** Launch your own Chrome via `scripts/chrome-cdp.mjs` `launchChrome`, and your own
  vite on a fixed port with `--strictPort` (I used 5417). Kill only the PIDs you recorded.
- **Session heap.** The trigger reads geometry only. Heap isn't a fixed multiple of geometry
  (R16: 29 MB of geometry against 16 MB of heap), and there's no in-session heap reading on
  Safari. The heap drift seen before #771 was train-car pools plus JIT warm-up, not a leak.
- **Images.** There's no PIL or ImageMagick on the Studio. Compose before/after sheets as HTML in
  your own headless Chrome (pattern in the scratchpad `night/sheet.mjs`).
- **Data.** `web/public/data` in this worktree was rsynced from road-kit-bridges, and
  `node scripts/stage-square-board.mjs` staged summerhill-north.
- **Console.** The `THREE.Color: Unknown color #000NaN` warning is on main too, not ours.
