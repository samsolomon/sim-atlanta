# Financial Center hedges follow the season · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/afc-hedges`, on main 01130a896. Strip only, so visitors see no change.

The four hedges over the north tunnel mouths were dark green all year. They now wear the strip's lawn paint and change with the lawns: straw in winter, green in summer, white under snow. [Before and after](../log/afc-hedges/seasons.jpg), and [night, clear and in snow](../log/afc-hedges/night.jpg).

**How.** `dormantColour` in `landscape/dormancy.ts` is the ground shader's lawn rule for vertex colours. `StripLandmark` recolours the marked vertices when the season or snow moves by 1/64. No draw, program or triangle is added. Any other strip landmark can use it by listing its planted vertices in `lawn`.

**Checked:** type check, 242 tests in the strip, landscape and materials folders, strip-off build (0 leaks), City stills on 8 January on Low and High, on Low in snow and on 8 July, and at night on Low and High, clear and in snow.

**Not checked:** a phone, and the Lab, where the hedges now show the summer lawn colour. The far form has no hedges.

**Deploy:** a `web/dist` rebuild. No data change.
