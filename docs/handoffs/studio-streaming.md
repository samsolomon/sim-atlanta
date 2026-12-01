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

## Increment 4: two branches

### A. `samsolomon/streaming-4-row1-mount`: the row 1 PR

Owner since 2026-11-30: the Sonnet streaming session (`d71479b6`). Main is merged in (no rebase,
so road kit's stacked work stays valid).

- **Registration, loading, seam colour.** South rows in `sections.ts`; `SquareMosaic(…, south)`
  loads a row within 300 m of the target, a destination or a followed vehicle, only under
  `?stream=1`. The south band builds its z 1100 join only then (`addSection` option `southRows`),
  so Low's ground without it is today's. Row 1 has no baked white yet, so it stays mounted.
- **Seam buildings** (`seamBuildings`): the row's half takes the south band half's floor, and a
  house's half too small or narrow to roof is left out when the other half can be roofed.
- **Tests.** `south-row-mount.test.ts` (mount, unmount, remount), `north-seam-texture.test.ts`,
  and additions to `disconnect`, `square-mosaic` and `south-rows`.
- **Review.** Codex `gpt-6.2-sol` medium, two rounds, all eight findings fixed. No third round.
- **Checks.** `test:release` and `build` passed on `f4ae1b097`. Merge head `01845f79b` (with #784):
  tsc and 120 focused tests passed locally; CI covers `test:release` and the build.

**Owed before the merge go** (held while release 26 packaging has the perf lock):
1. Re-shoot `cam=1758,1100,0,55,150` on the PR head, both tiers. The sliver stills predate
   `1459702a3`; check for gaps or odd leftovers where halves are dropped. Add a captioned
   before/after sheet (`4-row1-seam-buildings-before-after.jpg`).
2. Browser check with `?stream=eager`: after row 1 mounts, look away and confirm it stays mounted
   (`unmountArea` returns early without a white entry, `city.ts`; no test reaches it).
3. `pnpm build` on the final head. Scripts: scratchpad `seam779/run2.sh` (re-create `.venv` as a
   symlink to `~/Developer/sim-atlanta-pyenv`; never commit it).

**Seen, not fixed:** the Capitol Avenue deck ends at z 1100 until road kit's row 1 visual work; a
faint paint step on I-20 at the seam; seam houses with two roofable halves show two roofs; a jog in
an elevated ramp's deck joint at `cam=41.8,1100,0,60,100`, both tiers (road kit's item from #783).

### B. `samsolomon/streaming-4-manifest` (head ae3bb95f1). Stale base (the old pre-merge 1b branch)

Rebase or cherry-pick onto A after A merges:
- `city/stream/boards.ts` (`BoardEntry` from sections' tables) and its tests; City's driver reads
  boards from it. It must learn south rows: floor white for R16 and south rows.
- The placeholder file version 2 deck section (`placeholder-data.ts`: `deckN`/`deckWD`/`deckP`,
  written as version 1 when no area has decks) and the deck ribbons in `buildArea` (after the
  landmark masses, so the far form's range never draws them). Tests:
  `placeholder-data.test.ts` and `placeholder-decks.test.ts`, which checks outward faces.

**Then the rest of increment 4:**
1. The deck bake in `web/scripts/placeholder.bake.ts`: sample the row's built `decks.deckAt` along
   its motorway and link bridge runs every ~10 m, simplified to 0.1 m. The seam gate: deck runs
   crossing z 1100 must match south-band's `deckAt` within 0.1 m, or row 1's decks stay out of
   the file. Profiles past z 1100 come from road-kit B (i20-row1-decks).
2. Row 1's white masses: bake them from row1-data's staged data, only once the row is wired
   (about 0.2 MB on Low). Then the stream driver can unmount row 1 (D5: in view past 5 km with
   the dissolve).
3. Pipeline-written `scene/boards.json`, with a `types.ts` entry and a contract test. That needs
   `pnpm data`, a rebuild and a redeploy.

## Then increments 2, 3 and 1a (estimates sent to the coordinator)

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
