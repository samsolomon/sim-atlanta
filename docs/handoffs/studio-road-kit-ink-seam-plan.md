# Row 1 seam lines: plan (2026-12-03, no code changed)

**#804 was wrong.** `nopass=` is read only under `?perf` (`core/perf.ts`), and my stills and scripts left it off, so "ink off" still had ink on. The "Row 1 default-on is blocked by ink on clip seams" section of `docs/road-kit.md` and `studio-road-kit-row1-seams.md` need correcting. The `nopass=grade` in my #800 pixel compare was ignored too.

## What ink keys on (`web/src/vignette/ink.ts`)

Screen-space only: a depth second difference of at least 0.15% of view distance (22 cm at 150 m), and a luminance step, capped at about 0.17 opacity. No normals, no edge or object IDs. A 2 cm step cannot trip the depth term. A red (depth) / green (colour) debug showed the cross-lines firing on colour only.

## Measured (stream=1, High, ink really off with `&perf&nopass=ink`)

Stills: `docs/log/ui/road-kit/ink-seam/`.

- Hill Street North (1134.5, 1128) and Capitol/Pollard: the cross-line is still there with ink off.
- Hill: magenta and cyan planes under the joint and deck do not show through the line. Swapping the "bridge approaches" textured material for flat magenta removes the line and its olive fringe. Most likely the painted ground texture at the approach's last texels; the texels themselves were not read. Capitol's mesh was not checked.
- Curb dots: there with ink off, and survive both tests. Ink turns each into a small cross. Source not identified.
- The dark lines along the deck's outer edges are ink (ordinary silhouettes).

## Candidates

- **A (recommended).** Carry the road and footway paint past the approach's end row, or pull the end-row UVs inward. Small; a `web/src/terrain` edit, so `data:bake` and rebuild. Ink untouched. No still: needs the edit.
- **B.** Draw the last 1–2 m of the approach in the deck's flat colours. Small to medium; loses markings and ground detail on that strip. No still.
- **C (not recommended).** Ink mask, shared IDs or welded normals. The line is there without ink, ink reads no normals or IDs, and weakening the colour term would soften kerb creases City-wide. The on/off stills are the evidence.
- **First, either way.** Identify the curb dots (one browser session).

## Cut banks and grade decks

Cut banks (`samsolomon/cut-sites-fix`) did pass `&perf`, so their "specks go with ink off" holds. Their cause does not: it names an ink normal-edge term, and neither main's nor that branch's `ink.ts` reads normals. That is likely why the 35° weld did not clear them. Re-diagnose with the red/green debug. Grade decks: not examined.
