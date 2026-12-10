# Freedom Parkway ramp landing

Integration owner `freedom-ramp`. Parapet follow-up `934238a51`; initial landing `d978632d1` on base `570723138`. [PR #944](https://github.com/samsolomon/sim-atlanta/pull/944) is a release 45 candidate awaiting the coordinator's merge decision.

## Diagnosis

The elevated North Highland exit, way 9236399 (`highway=trunk_link`), and the eastbound John Lewis Freedom Parkway deck, way 29094065 (`highway=trunk`), both have `bridge=yes` and `layer=1`. Both start on OSM node 69532991 at scene (2917.97, −1142.46). Way 525617222, the shared west approach, has `covered=yes` and no `bridge` or `layer` tag. The east ends meet 156165762 (exit) and 156324722 (mainline), both without a bridge or layer tag. These tags come from the pinned [East S8 snapshot](../../pipeline/prototypes/square-board/source-east/east-s8.json.gz). [Exit deck](https://www.openstreetmap.org/way/9236399) · [Mainline deck](https://www.openstreetmap.org/way/29094065) · [Receiving approach](https://www.openstreetmap.org/way/525617222)

The generic deck solver sees another unprofiled bridge at the common end and treats it as an unsupported in-air joint. It uses the far bank as both end heights. At the fork the level is 7.9 m above ground for the exit and 7.3 m for the mainline on High. The common approach instead receives both slabs on a transverse row sampled from the drawn ground. Both branches follow the same estimated 10% grade over the estimated 40 m overlap, with an estimated 12 m vertical curve at the ground end and a 32 m transition into the separate profiles. The link underlaps the main deck using the road kit's merge rule. Drape follows the actual ground triangles at both landings. Elevated portions reuse the existing pier, bent and parapet batches.

The surrounding crossing carries the Stone Mountain Trail deck (44851092) and the other Parkway decks (156324725, 156324719 and 29094070), all `bridge=yes`, `layer=1`. Their ground connectors 156324717 and 156324722 have no bridge or layer tags. The overview and centerline probes found no second elevated fork meeting a ground road. The 0.5 m site audit found 26 hits at two locations on the unchanged northeast deck around (3042, −1288), worst 10.3 cm in both tiers. On the two repaired decks, the same audit found zero hits after draping the far toe. The audit captured 29 instanced support pieces around the interchange, including supports beneath both repaired branches. The previously documented S7/S8 seam on 29094070 still cuts through the interior of a tagged bridge. Probes lost centerline tread just before the z = −1300 boundary on both tiers. [Existing seam still](../log/east-far/freedom-parkway-seam.jpg)

## Sonnet review

Sonnet reviewed `7efef3bd5` before the rebase. The two implementation files were unchanged by the rebase. The suspected steep handover was confirmed by 2 m tread samples and fixed by extending the grade transition. The largest 2 m grades from 30–64 m now read 13.3% on the exit and 10.8% on the mainline in the worse tier. The trail clearance concern was checked at the mapped crossing points. Deck tops stand 5.54 m and at least 6.46 m above the BeltLine respectively, above the 3.5 m target. A fixture test holds these bounds in High and Low.

## Parapet follow-up

The parapets and fascia now use the two rendered tread outlines at the fork. The clip also removes the Stone Mountain Trail and westbound edge faces where they reached onto the split. The exterior barriers remain and the gore barriers begin where the roads separate. The High and Low fixture samples the drawn concrete faces across the fork and checks that they stay clear of both pavements.

The dotted ink line exaggerated a real gap between pavement bands. Continuous transverse bands close that seam. The pale end is the mapped Stone Mountain Trail bridge's connection to the ground path. The trail continues alongside the exit.

## Stills

The supplied camera opens on Inman Park on current main. The site overview restores the northeast-looking view of the marked interchange with the same tilt and distance. Captures use clear weather and a pinned clock on November 21, 2026 at 10:00 and 22:00 ET. The close and overview pairs show the original main on the left and the parapet follow-up on the right.

- [Sam's supplied camera](../log/freedom-parkway/sam-camera.jpg) · [Site overview](../log/freedom-parkway/interchange.jpg)
- [High day](../log/freedom-parkway/close-high-day.jpg) · [High night](../log/freedom-parkway/close-high-night.jpg) · [Low day](../log/freedom-parkway/close-low-day.jpg) · [Low night](../log/freedom-parkway/close-low-night.jpg)
- Overview camera `2955,-1175,38.4,69.1,615`. Close camera `2918,-1140,-145,64,150`.
- Zoomed inspection shows the pavement texture changing at the landing row and a thin ink line along the westbound deck edge. The dotted line across the fork is gone in both tiers.

## Performance and CI

| Studio run | Base `570723138` | Head `d978632d1` | Ceiling |
| --- | ---: | ---: | ---: |
| Low east walk peak heap | 349 MiB | 349 MiB | 351 MiB |
| Low east walk peak geometry | 174.0 MiB | 174.0 MiB | <190 MiB |
| High night board draws | — | 478 | 478 |
| High night board programs | — | 93 | 93 |

Both Low walks started on the full board, mounted S1/S2/S3, unmounted R16/S1/S2 and finished with S3 as the only detailed east row. The base and head used separate freshly baked builds with identical staged source packets and the same 384 × 692 viewport. High night loaded 12 areas. The wide reference case and close site views were also recaptured from this pair. [Implementation CI](https://github.com/samsolomon/sim-atlanta/actions/runs/48562731508)

## Release

No map packet changes or restaging required for this fix. Re-run `pnpm data:grade` and `pnpm data:bake` before building a release because the terrain source fingerprint changed. No textures added.
