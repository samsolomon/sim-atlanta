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

### A. `samsolomon/streaming-4-row1-mount` (head: this commit; base main a03965e4d). The active one, not yet a PR

Road-kit stacks on it for their row 1 stills (samsolomon/i20-row1-decks).

- **Registration.** `sections.ts` gains south rows: `southRows`, `isSouthRow`, and exported
  `neighbors`. summerhill-north is x −1000..1800, z 1100..1500, joined last in south-band's
  neighbour list so the band's existing wall names keep their indices.
- **Loading.** `SquareMosaic(…, south)` loads a south row after the south band when the orbit
  target is within 300 m of it, or a destination or followed vehicle is on it. `countedAreas`
  leaves south rows out, since they stay white on the full board. City passes `south = ?stream=1`.
  The stream driver treats south rows as white-floor. Row 1 has no baked white yet, so it stays
  mounted once loaded: `unmountArea` refuses without a placeholder entry, so a square is never
  left blank.
- **Seam colour.** `joinGroundMaps(north, south, blendPx)` adds an optional blend (16 px, about
  8 m). A south row joins its parent's map at mount and restores both at unmount. R16 keeps
  blend 0. The cause was that the contexts paint the edge differently (base fill against grass).
  Heights, normals, UVs, materials and shadows were all probed and match.
- **Tests.** `south-rows.test.ts` now checks the registration (the "not registered" test is
  gone). `sections.test.ts` (the south band's edge to row 1 is exterior until row 1 mounts) and
  `square-mosaic.test.ts` (the full board excludes south rows) were updated. 73 tests pass; tsc
  is clean.
- **Stills.** `docs/log/streaming/4-row1-mounted-high.jpg` and
  `4-row1-seam-blend-before-after.jpg`.
- **URL.** `/?view=city&dev&stream=1&cam=400,1300,0,55,1200`

**Next, in order:**
1. Check the two plausible #779 items now that row 1 is wired: a roof step and a crown at the
   seam. Look at the z 1100 seam in a browser on both tiers.
2. A Node test that mounts and unmounts row 1, modelled on `square-board/station-hold.test.ts`:
   mount downtown and the south section, `addSection('summerhill-north')`, check the joins are
   open, `disconnect` and dispose, then check the south band's join-2 wall shows again.
3. `pnpm review` with `REVIEW_CODEX_MODEL=gpt-6.2-sol REVIEW_CODEX_EFFORT=medium`, two rounds
   at most, then open the PR. Hand the merge go to merge-batches; never `gh pr merge` yourself.
   Say in the PR: needs `pnpm data` (or `node scripts/stage-square-board.mjs` on a checkout whose
   `web/public/data` predates row 1's staging, #779), a rebuild and a redeploy; nothing changes
   without `?stream=1`.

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
