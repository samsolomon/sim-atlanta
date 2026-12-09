# 725 Ponce trail-level patio

The Ford Factory worker owns `ponce-725-patio`. The measured model is `4482d27cd` against main `8ead53979`. The coordinator owns the visual decision and merge. [Branch PR](https://github.com/samsolomon/sim-atlanta/pulls?q=is%3Apr+head%3Aponce-725-patio) · [Estimates, sources and cameras](../landmarks/725-ponce-patio.md)

The review camera previously showed treads around a fixed plinth. A paved route now connects the eastern trail edge to the colonnade between six seat-wall planters. The lobby lighting and trail lamps remain visible after dark. The parking-side end returns into the lower bank.

[58 m trail-to-lobby route](../log/725-ponce-patio/trail-close.jpg) · [Requested 220 m Ford approach](../log/725-ponce-patio/plaza.jpg) · [220 m trail-side approach](../log/725-ponce-patio/trail-orbit.jpg)

## Budget

| View | Programs, base → head | Draws, base → head | Triangles, base → head | Added triangles | Geometry MB, base → head |
|---|---:|---:|---:|---:|---:|
| High default | 95 → 95 | 193 → 193 | 3,851,804 → 3,851,804 | +0 | 208.8 → 208.8 |
| High night default | 95 → 95 | 222 → 222 | 3,861,581 → 3,861,581 | +0 | 208.8 → 208.8 |
| High board | 93 → 93 | 427 → 427 | 6,630,521 → 6,630,521 | +0 | 208.6 → 208.6 |
| High night board | 93 → 93 | 478 → 478 | 7,032,185 → 7,032,185 | +0 | 208.6 → 208.6 |
| Low S6 close | 80 → 80 | 79 → 79 | 1,298,978 → 1,298,978 | +0 | 157.3 → 157.3 |
| High night S6 close | 95 → 95 | 106 → 106 | 3,152,682 → 3,155,212 | +2,530 | 231.4 → 231.5 |

Low S6 close added +0.0 MB of geometry. Low east-walk peak heap was [350, 351, 351] MB on base and [351, 351, 350] MB on head. The medians were 351 → 351 MB (+0 MB).

The controls and model used matching production builds, staged row packs and camera URLs. The two default High views used 95 programs on this main.

## Checks and release

Review: Claude only (Sonnet); Grok unavailable (spending limit).

Sonnet flagged possible ground showing through the lobby glass and the untracked local Python environment. On the replacement 58 m day and night captures the glass is clear across the bays and the paved route meets the columns. The 220 m parking-side view still shows a faceted grass bank where the apron returns to lower ground. The Python environment is excluded from the commit.

Full local Rust, pipeline, web and Worker tests passed. The production build generated 253 share entries. The ground audit sampled the drawn surface at 0.5 m on both tiers with S6 mounted. S6 had 667 penetrating samples at 49 sites on High and 656 at 47 sites on Low, with a worst sidewalk depth of 27 cm on both. These are section-wide findings. The original High audit timed out during board readiness. The successful retry used the same solver with a longer Chrome readiness timeout and a fixed S6 camera. The plaza-specific test passed all twenty transect points.

This PR builds independently from main. It shares the lobby in ford-factory.ts with #931. If #931 lands first, keep its glazing, columns and miter, fit its parking-side floor to the new grade at the corner and keep the first trail-side lamp clear of the miter. Recheck that junction on the combined head.

Run `pnpm data:bake`, rebuild `web/dist`, and redeploy the static assets. This feature uses the existing S6 data. It requires no upstream `pnpm data` run. The rail changes already on main retain their own data staging requirements.

The 0.6% crossfall, 4–5 m return banks, bed sizes and seat heights are estimates. The mapped wall is 54.8 m long. Across the five transects, the regression checks the drawn ground within 10 cm of its design elevation and a cross-plaza rise under 25 cm. The light levels and planting species are illustrative.
