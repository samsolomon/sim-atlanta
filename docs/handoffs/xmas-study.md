# Christmas decorations: style study (lab only, no PR)

Branch `samsolomon/xmas-study`. Sheet: `~/Developer/ref/codex-batch/xmas-study/index.html` (stills beside it).
Waiting on Sam to pick a style, density and rule. **Do not merge this branch as is.**

- Lab: dev server + `?xmas=study` (`web/src/city/xmas-study.ts`). URL: `roof=warm|c9|icicle|outline`,
  `yard=wreath,deer,inflatable,tree`, `rule=random|street|res`, `share=0.35`. Tree lights: `window.__xmas.trees(...)`.
- Stills: `node scripts/xmas-study-shots.mjs jobs.json outdir` (port 5420). Sheet:
  `python3 scripts/xmas-study-sheet.py <dir> <shots log> <head>`.
  The job files and log used are in the sheet folder under `jobs/` (`fix.json` overrides `all.json`).
- Shared files the branch touches: `residential.ts` (plan export, window record), `world.ts` (`glowSigns` layer),
  `materials/facade.ts` (style −6, ×2.6), `terrain/model.ts` (dev hook).
- Result: no new program (High 97, Low 82 in these views), house items add no draws, tree lights add one.
  Lights exist only in near house tiles (under about 1 km).
- Suggested: warm roofline, canopy sparkle plus one plaza tree, deer on about 1 house in 10, residential mix at 35%.
- Tree rule (D4): inside a mapped park, garden or plaza, or within 20 m of a planned house, and at least 11 m
  from a road. City has no park/yard class for generic trees.
- Checks: web `tsc` clean; 84 tests (residential, house-lod, vignette world, materials) and `vite build` passed
  before the last lab-only edits. No full `pnpm test`, `test:perf` or `pnpm review`. A release from this code
  would need `pnpm data:bake`.

## Round 2 (2026-12-17)

- Picks applied: one amber-white (`?amber=` tunes it), `roof=mix`, per-item shares `deer=` `snow=` `ytree=` `wreath=`,
  `wsize=`, lights that hug conifer cone tiers, simpler deer, bigger yard tree, `__xmas.farPoints(size)`.
- The far points use a basic material, which adds one shader program. Do not build it that way. Borrowing a
  building material drew nothing at distance; cause not found.
- Stills in the sheet folder under `stills2/`; sheet: `python3 -I scripts/xmas-study-sheet2.py <dir> <head> <notes.json>`
  (needs `round1.html`). Shots: `WEB=<checkout>/web PORT=<n>` renders another checkout without the lab.
- House floors: separate report in `~/Developer/ref/codex-batch/reports/house-sunk/`.
