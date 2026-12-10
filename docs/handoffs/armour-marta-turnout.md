# Armour Yard MARTA turnout

Open [Sam’s camera](https://atlanta.solomon.io/?view=city&q=high&speed=0&t=2026-11-20T14:00:00-05:00&cam=1190,-6160,13,58,250) and the [switch view](https://atlanta.solomon.io/?view=city&q=high&speed=0&t=2026-11-20T14:00:00-05:00&cam=1394,-6422,13,58,185). The second camera frames the portion of the tracks in Sam’s screenshot. For Low use `q=low`, and for full night pin the clock at 22:00 local.

The right-hand branch is the 750 V MARTA Armour Yard Lead, OSM way 429222724. It joins the eastern MARTA North Line main 144485852 at switch node 4283507014. The western main is 319512646. The archive already classifies the lead as city rail. The generic row renderer gave it freight-style ballast and ties, while the old terrain cuts stopped short of the buried eastern main. The fitted line now draws the lead as part of the same batch, on the archived axis, with a single ballast surface where the tracks diverge. The lead height away from the switch and the ground cuts are inferred. The rail axes and switch are mapped. [OSM lead](https://www.openstreetmap.org/way/429222724) · [Switch](https://www.openstreetmap.org/node/4283507014) · [Esri aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3783,33.8104,-84.3755,33.8127&bboxSR=4326&imageSR=4326&size=1120,920&format=png32&f=image)

The NS mains 874902949 and 144485854 carry freight and the Amtrak Crescent in the fitted Norcross model. The NS yard ways 874902967, 874902978, 874902979, 874902980, 874902981, 874902982, 886365920 and 144485857 keep their row-pack models. The nearest NS way stays 14.8 m from the lead. Across 22 staged rows with 140 track clips and 22 dated OSM archives, two mixed-service approaches required inspection. The [R16 plan crossing](https://atlanta.solomon.io/?view=city&q=high&cam=1289,-6206,13,58,250) is an NS yard track below a MARTA bridge. The [East S10 approach](https://atlanta.solomon.io/?view=city&q=high&east=1&cam=1844,305,70,58,250) is a CSX ground main next to elevated MARTA track.

## Deploy

Run `pnpm data:bake`, rebuild `web/dist` with `pnpm build`, then redeploy. The R16 carve runs at mount; its source, ground input and staged row pack keep the same hashes. The downtown transport bake fingerprints all site code, so refresh its Low and High files for the release.

## Both fitted mains

The linked camera also exposed ground contact farther south on both fitted mains. The existing formation cut now locates the affected spans from the drawn terrain across both tracks. At the Brookwood Station join the footprint follows the ground grid, preserving the shared rim vertices and both fitted grades. The first production capture found that an oblique cut had split the runtime rim, so the regression now checks the seam’s vertex list as well as its height. The updated sweep covers the full R16 length at 0.25 m intervals, including the rail edges and sleeper ends.

The updated comparison below shows both cleared mains from Sam’s linked camera. The full-width sweep and the rendered seam both pass.

## Review and checks

Claude Sonnet reviewed the geometry implementation at `b60b21041`. Its one plausible finding was that the original clay skirt might cut across the rail where the new formation reaches the outer rim. Both tiers now check the original rim across the width of each rail, the full NR tread to the edge, and the lead railheads. They pass with at least 1 cm clearance. The first turnout pass’s north-facing and south-facing renders show all the railheads clear of the skirt in both tiers. [Rim views](../log/armour-marta-turnout/north-rim.jpg). The later code commit `ae42a9e52` separates the rail mesh packing and support work into distinct build steps. The geometry and ownership regressions fail when their fixes are reverted.

The first turnout pass passed the release-baked build, full local tests and both tiers of the board-wide ground audit. The full-length regression also checks the exact shared seam vertices, both rails and both sleeper ends. The PR tracks the fresh full-suite and ground-audit results. The deepest generic track contacts on R16 were on the west CSX corridor, 3.4 cm on High and 6.6 cm on Low. The fitted MARTA layers have their own clearance regression.

## Matched stills

- [High day](../log/armour-marta-turnout/high-day.jpg)
- [High full night](../log/armour-marta-turnout/high-night.jpg)
- [Low day](../log/armour-marta-turnout/low-day.jpg)
- [Low full night](../log/armour-marta-turnout/low-night.jpg)

## Measurements

| View | Draws | Triangles | Programs | Geometry MiB |
| --- | ---: | ---: | ---: | ---: |
| Sam’s camera high day | 97 → 97 | 2,749,230 → 2,773,012 | 96 → 96 | 264.8 → 265.9 |
| Sam’s camera high night | 110 → 110 | 2,748,903 → 2,772,685 | 96 → 96 | 264.9 → 266.1 |
| Sam’s camera low day | 78 → 78 | 1,183,605 → 1,178,587 | 81 → 81 | 169.8 → 169.2 |
| Sam’s camera low night | 78 → 78 | 1,183,605 → 1,178,587 | 81 → 81 | 170 → 169.4 |
| Switch high day | 57 → 57 | 2,157,006 → 2,180,788 | 96 → 96 | 264.2 → 265.3 |
| Switch high night | 71 → 71 | 2,158,085 → 2,181,867 | 96 → 96 | 264.3 → 265.4 |
| Switch low day | 43 → 43 | 946,165 → 941,147 | 81 → 81 | 169.4 → 168.8 |
| Switch low night | 43 → 43 | 947,229 → 942,211 | 81 → 81 | 169.6 → 169 |

| Low east walk | Peak heap MiB | Post-GC heap MiB | Geometry MiB |
| --- | ---: | ---: | ---: |
| Main 1 | 350 | 324 | 173.6 |
| Full-length cut 1 | 350 | 324 | 173.6 |
| Full-length cut 2 | 349 | 324 | 173.6 |
| Full-length cut 3 | 350 | 324 | 173.6 |

All four runs warmed up from the full board and used the same 384 × 692 Low east walk. The last frame held 58 draws and 80 programs. The first full-length cut peaked at 354 MiB with frequent short cuts and two side slopes per tread. The measured version joins the cuts on straight reaches and keeps the Low footprint to the ballast. Draws and programs match main in all eight stills. The code avoids the square-board sections and terrain modules. [PR #935 checks](https://github.com/samsolomon/sim-atlanta/pull/935/checks)
