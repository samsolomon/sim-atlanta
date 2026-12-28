# King Memorial and Atlanta Streetcar endpoints

Refs #1354. The public Map and City now keep the same timetable vehicle through the gaps at King Memorial and Centennial Olympic Park. Dobbs Plaza has a same-second seam and needs no waiting interval. King Historic District has late arrivals and no matching departures. In the model, those cars clear the last stop on the mapped Auburn yard lead under the Connector.

## Matched High daylight clips

Each pair uses the same camera and January 9, 2027 EST timetable. The left panel is before and the right panel is after. The King Historic District clip uses daytime lighting on the late service.

| Endpoint | Reference clock | Before and after |
| --- | --- | --- |
| King Memorial | 14:10–14:14 | [Green train and crossover](../log/endpoints-1354/king-memorial.mp4) |
| Centennial Olympic Park | 14:14–14:18 | [Streetcar at the platform](../log/endpoints-1354/centennial.mp4) |
| Dobbs Plaza | 14:02 | [Same-second handoff](../log/endpoints-1354/dobbs-plaza.mp4) |
| King Historic District | 23:00 | [Exit to the yard](../log/endpoints-1354/king-historic.mp4) |

## Service and track

- King Memorial uses the existing directional berths and the facing crossover. The inferred path stays clear of the scheduled Blue and through Green windows in the same direction, including space for the end cars. All 59 eligible January 9 Green pairs passed the admission check. The sampled arrival and departure retained six drawn cars with maximum car-centre shifts of 5.1 cm at either seam. [Mapped crossover](https://www.openstreetmap.org/way/78090745)
- Centennial's held tram uses the same track pose for City and road traffic. The browser sampled three articulated sections throughout the gap and at both seams. Dobbs uses the scheduled departure at the shared second to avoid duplicating the tram. The largest sampled section-centre shift there was 13.3 cm.
- King Historic District's inferred roll out lasts up to 95 seconds. The car leaves the passenger track and reaches the mapped yard lead before it is retired under the Connector. This is an estimated empty movement. [Auburn yard turnout](https://www.openstreetmap.org/way/544517790) · [Yard lead](https://www.openstreetmap.org/way/1426305099)

City and Map mark the estimated movement or exit **Inferred**. Frozen links keep a published ID and reopen the inferred card. Working live rail reports still take precedence for heavy rail. The streetcar stays timetable-based at the present clock. The production switch-off scan and a frozen Map link verified that the public providers do not activate Lindbergh.

The reference car meshes total 14,024 triangles for a six-car Green consist and 2,112 for an S70. The estimated maximum simultaneous addition is 18,248 stock triangles and 12 base vehicle draws. The stock pools share the existing geometry, programs and textures.

## Timed 3D checks

The matched Studio window ran for 13 minutes 41 seconds. Both arms passed all four rows and both shader sweeps with no retries or late programs. Values below go from merge-base `01800ad1f` to tested code `ac6ec66a3`.

| Row | Triangles | Draws | Programs | Geometry MB | Heap after GC MB | Peak heap MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 1,241,106 → 1,243,218 | 163 → 166 | 82 → 82 | 141.7 → 141.7 | 287 → 287 | — |
| High | 2,844,525 → 2,846,849 | 215 → 218 | 97 → 97 | 214.3 → 214.3 | 356 → 357 | — |
| Low east walk | 1,289,458 → 1,289,458 | 67 → 67 | 82 → 82 | 186.4 → 186.4 | 336 → 337 | 342 → 346 |
| High east walk | 3,149,033 → 3,149,033 | 85 → 85 | 97 → 97 | 280.9 → 280.9 | 425 → 426 | 436 → 440 |
