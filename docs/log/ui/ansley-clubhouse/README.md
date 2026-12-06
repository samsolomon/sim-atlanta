# Ansley Golf Club clubhouse

Ported 2026-12-06 from the archived `study/ansley-clubhouse` (`b0f69ba1`, Sam approved at `2015dc30` plus the boxwood hedge change) onto main `3e9ff2c65`. The model replaces the mapped `osm:way:269222144` footprint on `brookwood-station`: about 2,005 m², two street gables, an open valet portico, a stone side-entry wing and a downhill veranda. The grounds (lap pool and apron, concrete valet drive from Montgomery Ferry Drive, planted bed with two rows of clipped boxwood and two blue spruces, a flagpole on a round stone base) are vertex-coloured geometry on the existing golf-flag mesh. [Club guest directions](https://ansleygc.org/Guest_Information.aspx)

Ridge about 10.75 m above the portico grade (estimated); the course side exposes about 6 m more below the valet grade. Veranda levels, the roughly 24 × 22 m pool, the hedge rows and the flagpole position are read from the photos and imagery, not surveyed.

## References (linked, not committed)

Checked again 2026-12-06 against the renders (daylight). Third-party photographs are linked only; this folder holds our own City renders.

- **Montgomery Ferry approach, daylight, autumn (the foliage), capture date unknown.** White gabled drive-through canopy, two broad grey random-coursed granite piers with round white columns between them, stone vestibule, stone side-entry wing under its own low hip, west stone chimney on the street gable, flagpole on a low round stone base, clipped boxwood and blue spruces along the island. The model reproduces all of these. Roof dark charcoal, walls white clapboard. [Hodges & Hicks exterior](https://www.hodgesandhicks.com/wp-content/uploads/Ansley-Golf-Club-01-1024x683.jpg)
- **Pool and fairway, daylight, 2017-07-05 by filename.** Multi-level white verandas, dark hip roofs, lap pool beside a clipped hedge. [Pool](https://www.hodgesandhicks.com/wp-content/uploads/20170705_AnsleyGolfClubEXT_022-RET-1024x682.jpg) · [Fairway](https://www.hodgesandhicks.com/wp-content/uploads/slider/cache/29fd819cdc14b49153e602548b383409/20170705_AnsleyGolfClubEXT_111_HDR-1.jpg) · [2020 addition](https://www.hodgesandhicks.com/portfolio-items/ansley-golf-club-city-view-addition/)
- **Plan registration.** [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) (capture date not exported).
- **Night: gap, so the lighting is illustrative.** No dated night or dusk exterior photograph was found (club, contractor and Ansleygram searches, 2026-12-06). City gives the clubhouse what other ambient buildings get: about half the course-side and street windows lit, a fully lit vestibule, warm lanterns on the portico piers and a lit porte-cochere soffit, all on the lamps mesh the windows already use (no extra draw; night emissive 0.6). The flag, bed and hedges are unlit scenery. [Club dining](https://www.ansleygc.org/Amenities/Dining.aspx)

Lighting visible in the photos: bright afternoon sun, clear blue sky, hard shadows to the right of the piers (sun from the left of the camera). City's 13:30 render has sun from the south-west; the match is by shape and colour, not by shadow direction.

## Matched renders (before main, after this PR)

Dev build, 1440 × 720, clock pinned (`t=2026-11-25T13:30` and `23:30` −05:00, `speed=0.001`, vehicles hidden). Normal camera `cam=1446,-5166,61,56,345`; entrance `cam=1482,-5157,-107,77,58` with `&dev&mindist=20`. Same cameras and clocks on both builds.

[review.html](review.html) · files `{high,low}-{normal-day,normal-night,entrance-day}.jpg` and `high-entrance-night.jpg`.

Known and unchanged from the study: a little ink speckle along the drive's draped edges in the close view.

## Measurements (production build, base `3e9ff2c65` → this PR)

Headless Chrome on the Studio, clock 2026-11-20 14:00 (22:00 for night). Heap is after a forced GC. Programs are compared by key.

| View | Calls | Programs | Geometry MB | Heap after GC MB |
| --- | ---: | ---: | ---: | ---: |
| Low, Ansley opener (phone) | 117 → 117 | 81 → 81 | 125.0 → 125.3 | 276 → 277 |
| High, Ansley opener | 178 → 178 | 97 → 97 | 231.9 → 232.6 | 368 → 368 |
| Low, full board | 346 → 346 | 80 → 80 | 114.3 → 114.6 | 278 → 278 |
| High, full board | 439 → 439 | 94 → 94 | 206.4 → 207.1 | 342 → 343 |
| High night, full board | 490 → 490 | 94 → 94 | 206.4 → 207.1 | 342 → 343 |
| Low, Brookwood cam (A16) | 67 → 67 | 81 → 81 | 148.8 → 149.1 | 290 → 291 |
| High, Brookwood cam | 93 → 93 | 99 → 99 | 227.4 → 228.1 | 363 → 365 |

The clubhouse's own shell (painted, so it draws alone) and its lamps cost two draws, and a first version of the grounds a third and a new program. The grounds now ride on the golf-flag mesh, and the tee markers moved onto that same mesh (one draw per golf row instead of two), which pays for the shell and lamps on the full-board frames. The merged mesh receives shadows, so the clubhouse's shadow falls across the drive; that adds no program (keys compared on the board frames and Brookwood views).
