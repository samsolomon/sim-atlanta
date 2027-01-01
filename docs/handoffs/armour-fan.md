# Armour Yard · seven through roads · 1 January 2027

Refs #1611. Track owner on `samsolomon/armour-fan-1611`. The remaining decision is the final look. Green-roofed neighbours are separate.

## What changed

The [shop survey and photographs](armour-shop.md) supply the door centres, storage roads and mast positions. The aerial shows the first two east approaches meeting the next turnout. The short chord between local (154.93, 14.48) and (187.57, 14.26) is interpolated. The gravel outline, stops, train positions and lamp spread are estimates. The shunt and stored stock remain illustrative.

Both tiers draw thin rails on ballast and use the existing ground sheet to cover driveway paint in the yard. High adds sleepers on the new roads and uses CQ400 cab ends. Middle cars and all parked Low cars use the lab silhouette. The eight six-car trains leave the ninth east road for the moving pair. Follow centres the middle pair. The stock card counts the selected cars. White mast lenses, door lights and roof reflections share the rail lamp update. Pools on the ground retain the sheet’s warm tint.

## Matched views

Camera-test web build with fresh transport bakes, R90 release data from `9e22357b3` and marked overlay `8b9ecacd`. The control used the original yard with the study option off. The new build uses `64197dee8`. Rebuild the web app. No strip re-pin.

The southeast camera is `1925,-6668,-16,43,780`, 8 January 2027 at 15:01:05 and 23:01:05 EST. Each comparison shows the original above the new yard. The east doors are at `2045,-6680,-74,60,570` and the west approach at `1720,-6680,68,57,540`.

| Tier | Day | Night | Rain | Snow |
| --- | --- | --- | --- | --- |
| High | [Day](../log/armour-fan/high-day.webp) | [Night](../log/armour-fan/high-night.webp) | [Rain](../log/armour-fan/high-rain.webp) | [Snow](../log/armour-fan/high-snow.webp) |
| Low | [Day](../log/armour-fan/low-day.webp) | [Night](../log/armour-fan/low-night.webp) | [Rain](../log/armour-fan/low-rain.webp) | [Snow](../log/armour-fan/low-snow.webp) |

## Checks

- The fixture checks the CQ400 envelope at 14 doors and under the control bridge. Rays check both rails just inside and outside each sill and every 25 cm for 12 m on each side of R16. The 810 ballast faces cleared the detailed surface by at least 121 mm and the coarse surface by 110 mm.
- Low yard geometry uses 638,994 bytes and 6,676 triangles within the 735,000-byte and 7,000-triangle reservation. High uses 1,246,398 bytes and 13,088 triangles. Both retain 16-bit indices.
- Low West from (1000, −6900) to (1000, −6400) peaked at 102,551,165 of 102,760,448 bytes in daylight and at night. That leaves 209,283 bytes. The peak was 1,494,135 triangles, 214 draws and 83 programs. The reservation grew by 79,640 bytes from the control. Reusing the lab silhouette kept the longer sets below the initial ribbon study’s cost.
- All eight day and night join-budget runs passed. High West peaked at 201,050,468 bytes, 2,533,973 triangles, 218 draws and 98 programs. East peaked at 91,457,950 bytes, 1,494,896 triangles, 193 draws and 82 programs on Low and 180,432,497 bytes, 1,969,365 triangles, 186 draws and 97 programs on High.
- TypeScript and 146 focused tests passed. The desktop yard browser check on both tiers showed nine sets in day and night views and verified illustrative cards for six parked cars and the two-car shunt. Both High reversals measured 0 m change in camera and target. Follow survived consecutive graphics changes. Searching for Lenox during a rebuild replaced the stock card with the station card and cancelled Follow. The old test waited for a shunt card after station search, so it timed out. No phone run.
