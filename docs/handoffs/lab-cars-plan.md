# Plan: the three electric Lab cars in City traffic (Refs #1071)

**Shipped: Option A merged as #1337 ([lab-cars-low.md](lab-cars-low.md)). Nothing here is left to do; the text below is the plan as written on 2026-12-27.**

Read from main `fd54df201`.

## High is already done

The #1071 comment asking for this plan (2026-12-20 08:33Z) is older than the two merges that carried it out: #1177 (R2-like and robotaxi) and #1196 (Model Y). `city/electric-traffic.ts` and `city/road-traffic.ts` draw all three on High today, with no added draws or programs. Limits of what shipped:

- The extra batches draw only when `drawVariants` can retire or fold a generic batch, so a car is not always visible as itself.
- R2 and Model Y share one mesh, so one layer never shows both in a frame. R2 wins.
- The robotaxi runs on in-zone surface streets only.
- City's Model Y is the `modelYPremium` Lab study (`road-model-y.ts`). The brief names `modelYLike` (`road-electric-crossover.ts`, a 372-triangle proxy).

**Questions:** (1) Keep the Premium body, or switch to `modelYLike`? (2) Is High's occasional visibility enough?

## Low, as planned

Low draws `sedan`, `suv` and `box`, and `road-traffic.ts` gates every variant to High.

| City body (measured, unpacked Float32) | Triangles | KB |
| --- | ---: | ---: |
| generic sedan / suv / box | 1,176 / 392 / 536 | 125 / 47 / 64 |
| R2 proxy / Model Y / robotaxi proxy | 288 / 400 / 376 | 23 / 22 / 33 |

All three existing bodies are already under the 700-triangle Low ceiling, so they are the Low form. Each is lighter than the sedan it can replace. Only the Model Y is heavier than the generic SUV, by 8 triangles.

**Option A, recommended: two small batches.** Arterial layers add 2 draws (robotaxi, and the shared R2/Model Y mesh); freeway layers add 1. No programs: same material. Triangles fall, except +8 per Model Y. About 78 KB of geometry, plus instance buffers. Low skips the High fold logic.

**Option B: zero added draws.** Put the bodies inside the `suv` and `sedan` meshes and collapse the unused ones in the vertex shader. Each Low SUV then processes 1,080 triangles instead of 392, and each sedan 1,552 instead of 1,176. Not recommended: the A16 is triangle-bound. `packFaces` alt cannot do this, because it needs identical faces.

**Far form.** Cars under 1 px are already not drawn. No separate far mesh is proposed for traffic.

**Code (Option A).** `road-traffic.ts`: allow variants on Low and add a Low path past the draw budget. `electric-traffic.ts`: no change. Key/About: drop "High only" for the robotaxi.

**Tests.** Slot phase, threshold, kind and paint identical with variants on and off (the hash draws no random numbers); Low draw count per layer (`arterial-traffic.test.ts` caps generic draws at 3); no freeway or out-of-zone robotaxi; dispose frees the shared geometries; `road-traffic-mix` and `road-traffic-equivalence`. `test:perf` Low calls, triangles and memory in a lead-scheduled window.

**Builder hours.** 0.5–2 h for Option A, 1.5–4 h for Option B, excluding perf windows and review. For scale, the commits for #1177 span 40 minutes and #1196 12 minutes, not counting work before the first commit.
