# Plan: the new Lab vehicles in City traffic (Refs #1071)

**2026-12-28: read [opus-cars-city-forms.md](opus-cars-city-forms.md) first.** The City forms are now built for the nine shaped cars, at 356 to 389 triangles, not the 350 assumed below, and opus-cars has priced City traffic with them on a prototype branch. The body counts, averages and byte figures below are older estimates. Work van Low is now 446 triangles, over the 350 ceiling, with no City form yet.

2026-12-27, from main `fd54df201` plus the Low electric work (#1337). No City code changed; it waits for the lead's go.

## Coordinator's decisions (2026-12-27)

These replace the recommendation and the sedan question below; the pricing is still to be done, with a Low and a High Peachtree still, once the plain shapes' PR is ready.

1. A body per layer, **plus a second `suv` and `sedan` body** per layer on Low (at most +2 draws on an arterial layer, +1 on a freeway if that is what fits); the two differ, neighbouring roads get different pairs, electric bodies mix in on top. High: one batch per body on the busiest layers (Connector, Peachtree, Piedmont, North Avenue, Ponce) as far as the draw budget allows. If the Low draws do not fit, come back with numbers; never one body.
2. Low gets the Camry-class sedan (opus-cars); High keeps the current sedan. City forms of about 350 triangles stand.
3. The East Portal vignette loses the boxy SUV too, last, as its own change.
4. The weighted-average triangle test: yes.
5. City code only after the Lab PRs merge; not in R81. The minivan is not approved and moved to opus-cars.

## Today

Low draws three batches a layer: `sedan` (1,176 triangles), `suv` (392) and `box` (536), plus up to two electric batches. High draws seven kinds plus variants. A layer clones each body's geometry for its own instance attributes, so memory is per body per layer.

## New bodies and their City Low targets

The Lab's Low forms are too heavy for City: the shaped cars built so far are 674 and 700 triangles, against 392 for the boxy SUV and 288 to 400 for the electric bodies. **City gets its own, cheaper traffic form. Lab Low stays as it is.**

| Body | Builder | Lab Low now | City Low ceiling |
| --- | --- | ---: | ---: |
| CR-V, Telluride | opus-cars | 674 and 700 | 350 |
| R3, Civic hatch, Tahoe, Wrangler, Ioniq 5 | opus-cars | not all built | 350 |
| Sedan (Camry class), if wanted | opus-cars | not built | 350 |
| Work van, minivan | this branch | 450 | 350 |
| Box truck | this branch | 324 | 350, as it is |
| Step van | this branch | 316 | 350, as it is |

A City form at 350 is about 16 KB (measured: 316 triangles is 11 KB, 450 is 20 KB). The 350 forms are not built.

## Recommendation: the body is chosen per layer, in the three batches that already exist

| Batch (today) | Bodies a layer may get |
| --- | --- |
| `sedan` | generic sedan or the Camry class, Civic hatch, Ioniq 5, R3, minivan |
| `suv` | CR-V, Telluride, Tahoe, Wrangler |
| `box` | box truck, step van, work van |

Each layer picks one of each from a hash of its road name, weighted by share. **No added draws, programs or random draws; slot phase, threshold and paint stay as they are.** The boxy SUV leaves City traffic.

The electric batches (#1337) are not affected: an electric slot leaves the `suv` or `sedan` batch and draws in its own mesh, whatever body the generic batch holds.

## Costs, per layer on Low

Bytes are CPU geometry; each layer clones its bodies. New bodies are taken at the City ceiling.

| Way | Added draws | Geometry bytes | Triangles processed per car |
| --- | ---: | ---: | --- |
| Today | 0 | about 236 KB (125 + 47 + 64) | 392 to 1,176 |
| **A. Body per layer (recommended)** | 0 | about 45 KB, or 155 KB with the generic sedan | its own body |
| A plus a second `sedan` and `suv` body on freeways | +2 on freeway layers | about 32 KB more on those layers | its own body |
| One batch per body, eleven bodies | up to +8 | about 180 KB | its own body |
| One shared buffer, `BatchedMesh` | 0 (one draw) | about 180 KB | its own body; new shader programs, and `braking` and `tripOpacity` need rework |
| One shared buffer, vertex collapse | -2 (one draw) | about 180 KB | all eleven, about 3,800 |

A's cost: every SUV in one layer is the same model, and a freeway layer is long. The second row fixes that on the Connector for two draws.

## Low triangles: what each batch averages

| Batch | Today | With City forms |
| --- | ---: | ---: |
| `sedan` | 1,176 | 350 or less (1,176 if the layer keeps the generic sedan) |
| `suv` | 392 | 350 or less |
| `box` | 536 | 316 to 350 |

Per average vehicle, with a 10% truck share (illustrative): today 838; with a new body in every batch, 350; with the generic sedan kept, 802. Every batch body is at or below the one it replaces, so no layer gets heavier at any truck share.

**Test:** for each layer, compute the weighted average from the real geometries, using that layer's truck share and chosen bodies, and fail above the same layer's figure with today's three bodies. Also hold each City form to its ceiling.

## The sedan

The City forms mean the generic sedan no longer has to go: keeping it passes the test. It is still the heaviest thing in Low traffic, at 55% of vehicles here. **Recommended: build a Camry-class sedan with a City form of 350 or less** (refs in `lab-cars-refs.md`), which takes the average from 802 to 350. **Question for the lead: build it, or keep the generic sedan?**

## Paint

Per-instance tint only, mapped from the slot's existing colour (as electric bodies do): vans and trucks mostly white, cars by the US shares in `lab-cars-refs.md`, illustrative.

## High and the vignette

High can take the same per-layer choice with no new draws; adding bodies there needs its draw budget checked first. The East Portal vignette also draws the boxy SUV (`vignette/traffic.ts`): **open question, through the lead: retire it there too?**

## Tests and gate

Slot identity unchanged with the choice on and off; batch count per layer unchanged; each layer's weighted Low triangles not above today's; dispose frees every template. `test:perf` Low calls, triangles and memory in a lead-scheduled window, then the A16.
