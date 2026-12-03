# Row 1 seam lines: plan (2026-12-03, no code changed)

**#804 was partly wrong.** `nopass=` is read only under `?perf` (`core/perf.ts`), and my stills and scripts left it off, so "ink off" still had ink on. `docs/road-kit.md` and `studio-road-kit-row1-seams.md` are corrected. Coordinator's call (2026-12-03): do A; C is parked for Sam; the cut-bank re-diagnosis waits.

## What ink keys on (`web/src/vignette/ink.ts`)

Screen-space only: a depth second difference of at least 0.15% of view distance (22 cm at 150 m), and a luminance step, capped at about 0.17 opacity. No normals, no edge or object IDs. A 2 cm step cannot trip the depth term. A red (depth) / green (colour) debug showed the cross-lines firing on colour only.

## Measured (stream=1, High, ink really off with `&perf&nopass=ink`)

Stills: `docs/log/ui/road-kit/ink-seam/`.

- Hill Street North (1134.5, 1128) and Capitol/Pollard: the cross-line is still there with ink off.
- Hill: magenta and cyan planes under the joint and deck do not show through the line. Swapping the "bridge approaches" textured material for flat magenta removes the line and its olive fringe. Most likely the painted ground texture at the approach's last texels; the texels themselves were not read. Capitol's mesh was not checked.
- Approach-side curb dots (north of the joint): there with ink off, and survive both tests. Ink turns each into a small cross. Source not identified.
- **Deck kerb dots (south of the joint): ink only.** The dotted black line down both deck kerbs at 150 m goes with ink off (`hill-st-deck-kerbs-ink-on-off.jpg`: ink on, then off). The debug frame shows both terms firing there. Why the depth term fires on a 15 cm kerb riser is not established. Not checked on a deck that is already live.
- The dark lines along the deck's outer edges are ink (ordinary silhouettes).

## Candidates

Cross-line (not ink):

- **A (recommended).** Carry road and footway paint past the end of the approach, on the ground canvas the approach shares with the board (High: about 0.49 m per texel). Small to medium; the painter and whether it needs `data:bake` are not scoped. Risk: soft painted ground still meets crisp deck colours along a slanted line. No still yet.
- **B.** Draw the last 1–2 m of the approach in the deck's flat colours (`web/src/terrain`, so `data:bake` and rebuild). Loses markings and ground detail on that strip. No still yet.

Deck kerb dots (ink):

- **C.** Despeckle in `ink.ts`: draw a depth line only where it continues into a neighbouring pixel, or find why the riser trips the threshold and raise it there. Small shader change; risk is City-wide, as thin poles and rails could lose lines, so it needs matched pixel compares. The on/off still shows the most it could remove. An ink mask or shared edge IDs would need a new pass or attribute: not worth it for this.

First, either way: identify the approach-side dots (one browser session).

## Cut banks and grade decks

Cut banks (`samsolomon/cut-sites-fix`) did pass `&perf`, so their "specks go with ink off" holds. Their cause does not: it names an ink normal-edge term, and neither main's nor that branch's `ink.ts` reads normals. That is likely why the 35° weld did not clear them. Re-diagnose with the red/green debug. Grade decks: not examined.
