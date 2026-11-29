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

- **Branch:** `samsolomon/ghost-3b`, which is #746 plus gulch-undercroft's tip (2daa51d21). Stack the PR on #744
  and #746, and merge it after both.
- **Scope:** freight only. Buses, cars and Amtrak are out (coordinator), and the streetcar is never hidden.
- **Style:** proxy (+1 call), pending Sam's choice between proxy and real (`?freightghost=real`).
- **Review:** Codex, two rounds, all fixed. Two of round 2's fixes belonged to #746 and went there.
- **Stills:** `docs/log/ghost-3b/`. Perf A/B: see the PR.
