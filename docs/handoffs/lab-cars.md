# Handoff: work van, box truck and step van for the Model Lab (Refs #1071)

Branch `samsolomon/lab-cars`, rebased onto main `cde117c08`. Lab only: City is unchanged and **0 of the 21,932 free join triangles** are used.

## Cost

| Model | Lab id | High tris / bytes | Low tris / bytes | Draws | Programs added | Doc |
| --- | --- | --- | --- | ---: | ---: | --- |
| Work van | `workVan` | 1,512 / 60,638 | 454 / 20,014 | 1 | 0 | `docs/road-work-van.md` |
| 16 ft box truck | `boxTruck` | 730 / 26,230 | 330 / 12,050 | 1 | 0 | `docs/road-trucks.md` |
| Parcel step van | `stepVan` | 658 / 22,606 | 340 / 12,034 | 1 | 0 | `docs/road-trucks.md` |
| **All three** | | **2,900 / 109,474** | **1,124 / 44,098** | **3** | **0** | |

No textures. These three have no `&form=city` form: the trucks' Low is already under 350 triangles, the work van's is 454.

## Against the photos

High stills were compared beside the linked photos at about the same angle. The composites hold the photos, so they are not committed.

| | Work van | Box truck | Step van |
| --- | --- | --- | --- |
| Outline | Matches. The photo van is the shorter 130 in wheelbase. No black arch cladding. | Matches. The grille is two thin bars, against a deep chrome grille. | Matches. The photo has an older MT45 nose. |
| Roof | Medium roof, as photographed, with a step up behind the cab. | Box roof and corner posts read; the corners are sharper than the photo's. | Rounded roof edge as one chamfer, marker lamps present. |
| Wall colour | White paint and dark lower trim match. | White box with grey frame matches. | Fleet white matches. |
| Night colour | No night photo. | No night photo. | No night photo. |

## Stills

One sheet per model in `docs/log/lab-cars/`, plus `paint.webp` (tint only on paint) and `phone-trucks.webp` (390×844).

## Notes

- **Shared parts:** all three use main's `car-parts.ts` unchanged; the work van uses its mirrors and the station builder in `road-suv.ts`. Truck wheels pass `open: true` so the open frame shows a closed inner face.
- **One change to shared Lab behaviour:** #1348 frames road vehicles whole on a portrait phone when they are 8 m or shorter. The step van is 8.28 m, so this branch raises that cutoff to 9 m; trains and buses are far longer.
- **Dropped:** this branch's compact SUV (main has it) and minivan (not approved; main has opus-cars').
- **Review:** `pnpm review` findings fixed: a slot under the van's windscreen and headlamps that floated ahead of its nose, the van's Side view in a square window, triplicated cab markers, narrow-window cropping of the truck views, and the stale electric plan.
- **Review state:** two `pnpm review` rounds, then the coordinator's review of the rebased branch. It found the box truck's nose ridge cutting through both headlamps (the lamps and grille now fold over it) and the work van's Front view cropping in narrow windows (every van and truck preset now holds its width; checked at 700×1000). A delta review then found the van's Rear view cutting off its roof and the step van's front arches floating beside the hood; the Rear preset aims higher and a fender now carries each arch. A last delta review found the box truck's tow mirrors floating; they now mount on the doors with arms into the cab. **Open:** the step van's mirrors have no arm in its Low form, so they stand off the body there.
- **City:** `lab-cars-city-plan.md`, partly superseded; see its first note.
- **Sources:** several dimension figures were seen only as search summaries; each doc marks them.
- **Gaps:** no night photo for any model; thin photo angles, listed in each doc.
- **Builder hours**, excluding waiting, rough: work van 0.1 to 0.2, box truck and step van 0.05 to 0.1 each.
