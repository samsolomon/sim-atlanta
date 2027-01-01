# Armour Yard · seven through roads · 1 January 2027

Refs #1611. Track owner on `samsolomon/armour-fan-1611`. The remaining decision is the final look. Green-roofed neighbours are separate.

## What changed

The [shop survey and photographs](armour-shop.md) supply the door centres, storage roads and mast positions. The aerial shows the first two east approaches meeting the next turnout. The short chord between local (154.93, 14.48) and (187.57, 14.26) is interpolated. The gravel outline, stops, train positions and lamp spread are estimates. The shunt and stored stock remain illustrative.

Both tiers draw thin rails on ballast and use the existing ground sheet to cover driveway paint in the yard. High adds sleepers on the new roads and uses CQ400 cab ends. Middle cars and all parked Low cars use the lab silhouette. Eight six-car trains leave a separate east road for the moving pair. Follow centres the middle pair. The stock card counts the selected cars. White mast lenses, door lights and roof reflections share the rail lamp update. Pools on the ground retain the sheet’s warm tint. The moving pair shares the parked sets’ roof lighting. The shop roof uses neutral glass with night gain 32 on High and 40 on Low, down from 125 on the brightest panes. Neither doors nor mast lenses changed. The simple cars use CQ400 light panels, dark window bands and dark ends on the same faces.

## Where the tracks go

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright), 1 January 2027, supply the centre lines. The [west aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3778,33.8112,-84.3721,33.8156&bboxSR=4326&imageSR=4326&size=1350,1250&format=jpg&f=image), [east aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3689,33.8129,-84.3664,33.8148&bboxSR=4326&imageSR=4326&size=860,785&format=jpg&f=image) and [north aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3753,33.8143,-84.3708,33.8179&bboxSR=4326&imageSR=4326&size=1000,960&format=jpg&f=image) are Esri World Imagery. The graph test allows exactly 20 ends.

- Sixteen east stops serve 429222734, 429222736 through 429222749, and 429222751, including their mapped extensions. The stop on the 905901895 extension of 429222743 is inferred. The missing link between the first two approaches and road three follows 905901893.
- Two west stops serve 429222750 through the wash to 1431982949 and 429222751 to 1431982948. The stops sit 48 cm inside the run-outs. On the second tail the mapped buffer node is about 9 m short of the end. The chosen position follows the apparent end of track and is inferred.
- The south lead crosses R16 via 429222724, 429222725 and 1484648640. The north lead follows 429222726, bridge 429222727, 429222728 and 1484648641 into NR at node 4283507029 on 697038183. At 4283507028 the return follows 429222729, bridge 429222735 and 1484648642 back to 429222734.
- The wash roof, three tanks and through opening are estimated from above. The wash stays dark because the night reference shows yard lighting but does not establish lighting on this building. Bridge grades and pier positions are inferred. The release shows the parallel NS route but omits the transverse freight track at the crossing. The test uses the alignment of 601780185 and the creek centre at z −6865. No freight vehicle clearance is claimed.

[Overhead](../log/armour-fan/high-above-day.webp) · [South](../log/armour-fan/high-south-day.webp) · [Buffers](../log/armour-fan/high-tails-day.webp) · [Bridge by day](../log/armour-fan/high-side-day.webp) · [Bridge at night](../log/armour-fan/high-side-night.webp) · [Turnout](../log/armour-fan/high-switch-day.webp)

### West grade and bridge checks

The two west tracks originally borrowed the R16 approach grade and ended at 256.60 and 256.93 m NAVD88. The release 1 m elevation raster puts the stops at 249.60 and 249.69 m. At the same northings, terrain beneath the adjacent NR main is 253.25 and 254.78 m and the main bed is about 258.75 m. The stops and wash now follow the shop’s 249.60 m pad with ballast at 249.84 m. Five interior coarse vertices yield to the run-outs. No border vertex moves.

Both northern paths match the main line’s brown bed, 90 mm wide rails and plain surface on both tiers. The bridge test checks pier offsets against the surveyed alignment and the turnout against the NR grade. Clipping all 28 underside triangles against the terrain gave at least 7.51 m detailed and 7.31 m coarse clearance within 5 m of the mapped freight line and at least 15.27 m detailed and 8.57 m coarse within 5 m of z −6865. Those are gaps above terrain. See #1614 for the separate valley work.

The first review build used 4.2 m side walls. The final lead and return use the main line’s 20 m depth. Clipping the 46 lower edges against both ground meshes found at least 12.53 m buried on detailed ground and 12.02 m on coarse ground. At the junction the NR vertex is within 1 cm in plan, and both rails use the same bed height plus 70 mm. The east mast at shop (367, −13.5) stands 2.524 and 2.555 m from the two nearest centrelines. Even allowing a 1.60 m car half-width, 10 cm running margin and the 0.241 m half-diagonal of the square post leaves over 58 cm. Its lamps are above the train envelope.

## Matched views

Camera-test web build with fresh transport bakes, R90 release data from `9e22357b3` and marked overlay `8b9ecacd`. The control used the original yard with the study option off. The new build uses `35892f41b`. Rebuild the web app. No strip re-pin.

The southeast camera is `1925,-6668,-16,43,780`, 8 January 2027 at 15:01:05 and 23:01:05 EST. Each comparison shows the original above the new yard. The east doors are at `2045,-6680,-74,60,570` and the west approach at `1720,-6680,68,57,540`.

| Tier | Day | Night | Rain | Snow |
| --- | --- | --- | --- | --- |
| High | [Day](../log/armour-fan/high-day.webp) | [Night](../log/armour-fan/high-night.webp) | [Rain](../log/armour-fan/high-rain.webp) | [Snow](../log/armour-fan/high-snow.webp) |
| Low | [Day](../log/armour-fan/low-day.webp) | [Night](../log/armour-fan/low-night.webp) | [Rain](../log/armour-fan/low-rain.webp) | [Snow](../log/armour-fan/low-snow.webp) |

## Yard and door views

| Camera | High day | High night | Low day | Low night |
| --- | --- | --- | --- | --- |
| `2060,-6600,290,70,780` | [Whole](../log/armour-fan/high-whole-day.webp) | [Whole](../log/armour-fan/high-whole-night.webp) | [Whole](../log/armour-fan/low-whole-day.webp) | [Whole](../log/armour-fan/low-whole-night.webp) |
| `2219,-6668,250,70,158` | [Gate](../log/armour-fan/high-gate-day.webp) | [Gate](../log/armour-fan/high-gate-night.webp) | [Gate](../log/armour-fan/low-gate-day.webp) | [Gate](../log/armour-fan/low-gate-night.webp) |
| `2045,-6680,-74,60,570` | [Doors](../log/armour-fan/high-doors-day.webp) | [Doors](../log/armour-fan/high-doors-night.webp) | [Doors](../log/armour-fan/low-doors-day.webp) | [Doors](../log/armour-fan/low-doors-night.webp) |

## High boot check

The packed High boot mesh had 60,196 vertices in all four views, leaving 5,339 under 65,535 with 16-bit indices and no allowance errors. This includes 48 parked cars, the moving pair, full fan, 5,200 reserved sleeper vertices, protected freight, both stations and the strip ledger. The existing protected High test in `north-detail.test.ts` checks the index type and limit. The separately charged detailed approach can use 32-bit indices.

- West at `1720,-6680,68,57,540` · [day](../log/armour-fan/high-west-day.webp) · [night](../log/armour-fan/high-west-night.webp)
- Creek at `1700,-6860,68,60,350` · [day](../log/armour-fan/high-creek-day.webp) · [night](../log/armour-fan/high-creek-night.webp)

## Checks

- The fixture checks the CQ400 envelope at 14 doors and under the control bridge. Rays check both rails just inside and outside each sill and every 25 cm for 12 m on each side of R16. The 1,046 ballast faces cleared the detailed surface by at least 121 mm and the coarse surface by 110 mm.
- Low yard geometry uses 640,944 bytes and 7,794 triangles within the 704,000-byte and 8,100-triangle reservation. High uses 1,316,352 bytes and 14,938 triangles. Both retain 16-bit indices.
- The north connection alone adds 66,576 bytes and 550 triangles per tier, measuring the fan with and without the two northern paths. The reservation covers both bridges. Sharing vertices between existing and added yard roads keeps the Low reservation increase to 48,640 bytes.
- All eight desktop join runs passed. Low West from (1000, −6900) to (1000, −6400) peaked at 102,520,165 bytes, 1,494,853 triangles, 214 draws and 83 programs. That leaves 240,283 bytes of 98 MiB, 5,147 triangles and six draws. High West reached 201,050,468 bytes, 2,533,973 triangles, 218 draws and 98 programs. East reached 91,426,950 bytes, 1,494,814 triangles, 193 draws and 82 programs on Low and 180,432,497 bytes, 1,969,365 triangles, 186 draws and 97 programs on High.
- The general ground audit on the development board timed out at 12 of 13 areas. I stopped the retry to free the machine. The strip check above measured Armour on the actual release packets.
- TypeScript and 153 focused tests passed. The desktop yard browser check on both tiers showed nine sets in day and night views and verified illustrative cards for six parked cars and the two-car shunt. Both High reversals measured 0 m change in camera and target. Follow survived consecutive graphics changes. Searching for Lenox during a rebuild replaced the stock card with the station card and cancelled Follow. The old test waited for a shunt card after station search, so it timed out. No phone run.
