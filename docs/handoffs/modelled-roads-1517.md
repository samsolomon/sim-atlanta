# Lenox Road trial · 31 December 2026

Refs #1517 · [draft PR 1541](https://github.com/samsolomon/sim-atlanta/pull/1541) · owner Codex, branch `samsolomon/modelled-roads-1517`. Initial study `cb5ea809e` on `ae73249d7`. Keep outside the Buckhead candidate. The opening builds and bake fingerprints stay unchanged.

For a marked strip pack, set `CITY_STRIP_ROOT` to the input directory and `CITY_STRIP_ROAD=1`. Use a fresh external output directory and serve the pack's `strip` there alongside the build. Register builds and renders with the Studio lock.

```sh
pnpm --dir web exec vite build --config scripts/tiles/modelled-roads.config.ts --mode camera-test --outDir "$OUT"
```

Start at `/?view=city&clean&east=1&q=high&weather=clear&t=2026-12-29T14:00:00-05:00&cam=3053,-10193,20,40,150&modelledRoads=1`. Omit the last option for paint. The normal visitor and camera entries never install the trial plugin. Recheck the transform anchors if the approach batch changes.

The Studio reports folder `modelled-roads-1517` contains the comparison viewer, 1:1 crops, camera settings, costs, inventory and estimates. The next decision is whether to fund a small moving detail area after the opening. A production version needs indexed vertex sharing, independent fallback on admission refusal, better night pool matching and a phone test. The experiment refreshes lamp colours in eight dusk steps. The switch at 1,200 m remains visible.

20 focused tests passed. The 676 m study adds 12,852 triangles and 963,900 bytes per buffer copy, with zero additional draws, textures, programs or data requests. [Junction stills](../log/modelled-roads-1517.webp). Full comparisons are in the Studio report's `proof.html`, with additional orbit views in `lighting-shots`. No release or phone run requested.
