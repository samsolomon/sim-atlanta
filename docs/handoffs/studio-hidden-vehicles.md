# Studio hidden-vehicles handoff (2026-11-28)

Owner: the hidden-vehicles agent on the Mac Studio (worktree `hidden-vehicles`, branch
`samsolomon/hidden-vehicles`). Coordinator: the Air City-view Claude. PR for release 21, not for
merge until the coordinator's go.

## Done

- Ghost tunnels and the selected-vehicle x-ray, as Sam approved on 2026-11-27 (approaches 1 and 2,
  with his track-window change replacing the dashed tunnel line). Design and rules:
  `docs/ghost-vehicles.md`.
- 0 new programs: ghosts ride the bus's instanced program, and the ink pass draws fill and line.
  Calls: +3 at most with nothing selected, +0 in the budget views (static views at the default
  camera, beyond ink's fade). Numbers: the PR body.
- Tests: `web/src/city/ghosts.test.ts` (underground classification, portal hand-off, track window,
  x-ray target hand-off through a follow tier handoff, and GL state restore).
- Stills: `docs/log/ghost-vehicles/`.
- Review: Codex (gpt-6.2-sol, medium), two rounds; all confirmed findings fixed.

## Next

1. Sam: look. Open questions are in the PR: ghosts also cover `covered` and `roofed` spans (so they
   never blink at a deck), and ghosts show through buildings in front as well as through the ground.
2. North Line (Midtown) and Brookwood tunnel ghosts: not in this PR (x-ray only while drawn).

## State

Head: the latest commit on the PR. There are no shared services. My dev servers (:5391, :5392 with
`/api` proxied to production for live buses) and headless Chromes are stopped, and the perf lock
is released. Data in this worktree came from `merge-batches`' staged data at the same base
(81db0d05e).

## Ghost platforms, PR A (2026-11-28)

Branch `samsolomon/ghost-stations`: Five Points (both levels), Peachtree Center, SEC District. The cutaway
(#740) is closed per Sam; its branch is kept. Next: PR B (North Line tunnel ghosts plus Civic Center,
North Avenue, Midtown and Arts Center), then step 3b (freight, Amtrak, streetcar and bus road windows;
coordinate covered spans with the gulch-undercroft agent).

## Ghost platforms PR B: North Line tunnel ghosts (2026-11-28)

Branch `samsolomon/north-line-ghosts` (on main after #741). Stills: `docs/log/north-line-ghosts/`. Open item:
Codex's "halves meet at the Brookwood portal" check is unverified (no train crossed the mouth in the
sampled minute). Next: step 3b (memory: ghost-3b-covered-spans; covered-span data from gulch-undercroft,
PR #744).

### PR B update: whole underground routes, Brookwood seam (2026-11-28, evening)

Sam asked for a ghosted line's whole underground route instead of a window around the train (via the coordinator).
On #746: route dashes on both tracks of every hidden span of the line's alignments (learned from GTFS shapes),
fading with distance from the camera, the selected train's route a step stronger. The Brookwood seam is fixed:
the ghost tunnel now ends on the North Line drawer's mouth (measured drawn-vs-ghost: 3.6 m vertical / 3 m lateral
before; under 0.03 m vertical and 0.25 m lateral after, one 0-10 m straddle bucket at 1.2 m). Stills:
`docs/log/north-line-ghosts/route-*.jpg`. Open: Sam's production report of MARTA cars pitching ~45 deg at
x 377, z -1279 (Civic Center cut) is not reproduced: no drawn cars there, the downtown profile is smooth
(within 3.4 deg), and City ignores the 2D map hash, so the exact camera is needed.

## Sidewalk decks, narrow release (2026-11-29)

Branch `samsolomon/sidewalk-decks`, head after c139ff04c, on main 8b17aee3d. Owner: hidden-vehicles.
A `footway=sidewalk` bridge lying on one road deck, or within 1.5 m of its edge, along its whole length now
draws as part of that deck, not as its own 2.5 m deck (`terrain/sidewalk-decks.ts`, the deck loop in
`transport.ts`). No bands, no tails, nothing that ends within 10 m of an outer deck end. Merged: north-band 1 (OSM 636114863,
Spring Techwood west sidewalk, 141 m) and downtown 2. lint:roads passes on both tiers, with stacked walk down 14 m² and 2 sites. Stills:
`docs/log/sidewalk-decks/`. Codex reviewed two rounds before the rebase.

Open: Sam's screenshot marks the east sidewalk (OSM 1047515161). It runs beside the one-lane motorway link, which is a
Connector ribbon (way 9236719) drawn by the corridor code, so the rule never sees it. The coordinator chose to open the narrow PR now,
then do a follow-up whose acceptance is Sam's camera. Coordinator (msg_5b811256894b): road-kit adds a sidewalk edge to Connector
ribbons after the carve rollout; then this rule drops the separate deck. Don't touch ribbon code. Idle until #744 merges (unblocks #749). pnpm test and build are still to run under the perf lock, after the release 24 window.

## Step 3b: freight ghosts (2026-11-28)

## Step 3b: freight ghosts, PR #749 (handoff to the next session, 2026-12-01)

**Owner:** the next hidden-vehicles session (Sonnet). The Opus session stopped here to save usage. **State:** draft
PR #749, remote branch `samsolomon/ghost-3b` (local `samsolomon/ghost-3b-v4`), head a13cee299, stacked on #744's old head
d8d75a291. #746 and #751 are merged. #744 (gulch-undercroft, lost-deck plaza) is merging now; that's what unblocks this.

### Sam's rules (all decided; don't reopen)
- Ghosts show **only while a train is selected** (or followed). Nothing ghosts for unselected trains (#751, supersedes the fade).
- For the selected train, show its **whole route and the whole covered track, portal to portal**, from the moment it enters, not a
  window around the train.
- Freight style is **proxy boxes, final**: `?freightghost=proxy` (default; `real` and `off` are dev and `?perf` only).
  Alternate cars use alternate codes (24/25) so the ink draws every car break; 28 is freight's track dashes.
- Freight is **rust** (`#c2410c`, service colour, not agency) and stays **`illustrative`** on its card, including
  while it's wholly under a cover (city.ts returns `hidden: 'covered'`, tier `illustrative`).
- Scope is **freight only**. No buses, cars or Amtrak; the streetcar is never hidden.

### What #749 changes
- `city/freight.ts`: `setCovered(runs)` takes the covered CSX runs with their `freightS` chainage; ghost cars are placed
  along each span's polyline, linear in s between the mouths. `leadAt()` keeps follow/card working under a cover.
  `PROXY` box (3.1 x 4.2 m, length minus a 1.6 m gap) or the real kinds; one batch, MAX_UNITS cap.
- `city/city.ts`: `coveredRuns(plans, rail)` gives `coveredFreight`; ghosts are live only when `picked.kind === 'freight'`
  and the id starts with `FREIGHT_ID`. `__cityDev.freight` is exposed.
- `city/ghosts.ts` codes 24/25/28, `vignette/ink.ts` rust and violet uniforms (26/27 intercity are reserved, unused).
- `main.ts`: `selected()` includes freight; dev `__selectFreight()`.
- Tests: `city/freight.test.ts` (122 lines). Stills: `docs/log/ghost-3b/`.

### What moved in #744 since d8d75a291 (rebase onto main after it merges)
- **Plaza removed.** `plazaFor`, `plazaYields`, `drawPlazaEdges`, `PLAZA_NAME` and `Plaza` are gone. The lost-deck ground
  (`terrain/lost-deck.ts`: `lostDeckGround`, `lostDeckWalls`, `cutGround` and others) replaces the DEM for the precinct, so the
  whole precinct is raised before anything reads the ground. #749's city.ts import line still lists the plaza functions;
  take #744's import and add `coveredRuns`.
- **NS span (`ns-gwcc-plaza`) has `lid: false`**: no drawn lid, portals only, and the `extend` entries are gone.
  `NS_WING_M` 6.5 headwalls, `portalApronYields` aprons and `nearNsMouth` are new.
- **`coveredRuns` changed.** Under `lid: false` the track gets a 3 m lead point prepended and appended (`MOUTH_LEAD_M`).
  `drawEnds` is now a **per-end array** (`[depthAt(start)+lead, depthAt(end)+lead]`; the CTR's portals differ, 3 m and 8 m)
  instead of one min depth, and there's a new `trimOthers`. `freightS` is unchanged (no freight on NS). Check that
  `setCovered`'s s to polyline mapping still uses the span's own ends, not the lead points.
- **Mouth beds** are read 3 m outside each mouth (`MOUTH_SAMPLE_M`), with NS using the approach's lowest tread 3-12 m out.
  So ghost heights (`bedAt`) near the mouths moved; re-check that ghosts meet the drawn cars at each portal.
- `freight.ts`: `visibleSections` is now exported (a one-line conflict with #749's freight.ts edits is likely).
- city.ts also gained rail cut walls (`deckCutWalls`, `clipAtWalls`) and the streaming white dissolve. They aren't
  #749's concern, but expect textual conflicts around the terrain build.

### Next steps
1. After #744 merges: `git rebase origin/main` (or `--onto origin/main d8d75a291`), resolve as above, then `tsc` and
   `vitest run src/city/freight.test.ts`.
2. Run `pnpm data:bake` (any terrain-module change makes the staged bake stale) and `pnpm test`.
3. Re-shoot `docs/log/ghost-3b/` stills (day, night, freight entering, at the Gulch) with freight selected via
   `__selectFreight()`. Check that the ghost joins the drawn train at each CSX portal and that nothing shows when unselected.
4. Perf: +1 call for the proxy batch, 0 new programs (borrows the ghost program). Measure under `~/Developer/perf.lock`.
5. Codex review (`REVIEW_CODEX_MODEL=gpt-6.2-sol REVIEW_CODEX_EFFORT=medium pnpm review --reviewer codex`), up to 2 rounds;
   then mark ready and send the coordinator the head with stills. Don't merge; merges go via merge-batches.

### Rules of the house (Studio)
Take `~/Developer/perf.lock` for every timed or lint run and check its owner before any browser load. Never pkill by pattern.
Drive only your own Chrome. Never print API keys. Message the coordinator only for decisions, blockers or completion
(`orca orchestration reply --id <their msg id> --from orca_session_id:d40d148c-a9c0-46da-921c-1d44a283188a`).
