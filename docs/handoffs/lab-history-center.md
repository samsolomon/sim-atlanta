# Lab: Swan House, Atlanta History Center, Governor's Mansion (Refs #1228)

Model Lab only. No City, strip or bake placement. "Lab approved" is not "placed".

- `/models.html?v=swan-house`
- `/models.html?v=governors-mansion`
- `/models.html?v=history-center`

(`/?view=models&v=<id>` needs map data. This worktree has none, so the stills use `/models.html`.)

Code: `web/src/models/landmarks/{swan-house,governors-mansion,history-center}.ts`, shared parts in
`classic-kit.ts` (on top of `tower-kit.ts`), tests in `classic-houses.test.ts`, views in `landmark-scene.ts`.
The three are also listed in the framing test's `RUNS_OFF`: the lawns run off narrow stages, the buildings stay framed.

## Status
All three are built at Low and High with a far box each. Nothing is half-done. Night photo research failed (below).

## Cost (lab's own counter; draws are before shadows)
| Model | Low | High | Draws | Far |
|---|---|---|---|---|
| Swan House | 504 | 2,507 | 2 | 12 |
| Governor's Mansion | 786 | 2,690 | 2 | 12 |
| History Center | 462 | 1,761 | 2 | 12 |

No textures. High walls use library stucco, deep-red brick, limestone and concrete; Low is unpainted.
Night is the shell's standard lit-window glow, with no new shader program in the lab.

## What is in each
- **Swan House:** garden front with nine bays, scrolled gable, door pediment and curved double stair; cascade
  with flanking stairs, five arches, obelisks and hedges; entrance side with the four-column Doric portico;
  side loggias with green awnings.
- **Governor's Mansion:** brick house inside 30 Doric columns, black shutters, pale sloped roof with a flat
  plant well, octagonal motor court with fountain, pool, side terraces and rear walk.
- **History Center:** museum outline, curved glass entrance and canopy, round brick forecourt, Cyclorama drum
  and McElreath Hall.

**Left out:** trees, statues and urns in detail, iron scrollwork, the Swan House north service annex, the
History Center's banners, name sign, Smith Farm, Swan Coach House and the other campus gardens. No logos.

## Stills (`docs/log/lab-history-center/`, 1180 x 795 crop of a 1500 x 900 window)
Cameras are `pos` to `target` (metres), fov, from `landmark-scene.ts`.

| Still | View | Camera |
|---|---|---|
| `swan-day.webp`, `swan-night.webp` | Front | (0,16,100) to (0,9,0), 32 |
| `swan-portico-day.webp` | Rear | (30,24,-72) to (0,11,-6), 36 |
| `mansion-day.webp`, `mansion-night.webp` | ¾ front | (-58,40,84) to (0,3,8), 36 |
| `history-center-day.webp`, `history-center-night.webp` | ¾ front | (-90,130,-270) to (8,0,-5), 36 |

Night adds `&night=1` to the same URL and view button.

## Sources (links only; nothing copied into the repo). Photo dates in brackets.
**Swan House**
- [HABS photo of the cascade](https://commons.wikimedia.org/wiki/File:Swan_House,_Atlanta.jpg) (1980)
- [Garden front from the lower lawn](https://commons.wikimedia.org/wiki/File:Swan_House,_Atlanta_Ga.jpg) (20 Feb 2018)
- [Garden front, winter](https://commons.wikimedia.org/wiki/File:Swann_House.jpg) (7 Mar 2010)
- [Door and curved stair](https://commons.wikimedia.org/wiki/File:Swan_Houae_Atlanta_GA_01.jpg) (25 Jan 2021)
- [HABS entrance front](https://commons.wikimedia.org/wiki/File:GENERAL_VIEW_OF_FRONT_-_Swan_House,_3099_Andrews_Drive,_Northwest,_Atlanta,_Fulton_County,_GA_HABS_GA,61-ATLA,5-1.tif) (HABS, undated)
- [Portico, corner view](https://commons.wikimedia.org/wiki/File:2014-08-30_09_Atlanta_GA.jpg) (30 Aug 2014)
- [HALS garden plan and section](https://commons.wikimedia.org/wiki/File:Location_plan,_garden_plan,_site_section,_details._-_Swan_House_Gardens,_3099_Andrews_Drive,_Northwest,_Atlanta,_Fulton_County,_GA_HALS_GA-2_(sheet_1_of_1).png) (2012)

**Governor's Mansion**
- [Front colonnade](https://commons.wikimedia.org/wiki/File:Ga-governorsmansion-front.jpg) (17 Aug 2007, upload date)
- [Official history](https://gov.georgia.gov/governors-mansion/history): 30 Doric columns, each 24 ft; 18 acres; 1967

**History Center**
- [Entrance, curved glass and canopy](https://commons.wikimedia.org/wiki/File:Atlanta_History_Center,_2026.jpg) (2 Apr 2026)
- [Name wall, stone coursing](https://commons.wikimedia.org/wiki/File:Atlanta_History_Center.jpg) (13 Jul 2018)

**All three:** plan view from
[Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) (look only, capture
date not shown), and OpenStreetMap ways 267926896, 267561239, 267926997 and 267926921.

## Gaps in the research
- **No night exterior photo was found for any of the three.** Commons and Bing image search returned none that
  showed the buildings; DuckDuckGo asked for a human check, which was not attempted. Night is therefore an
  estimate: a fixed random share of windows lit amber, two mansion lamp posts, and **no floodlighting**.
- The mansion has one ground photo plus the aerial. The museum has one ground view of its entrance, a wall
  detail and the aerial. **The Cyclorama drum and McElreath Hall were seen only from above**, so their walls,
  windows and heights are guesses.

## Lighting seen in the photos
Daylight only: overcast winter (garden front, 2010 and 2018), low side sun with deep shade on the portico
(2014), hazy summer day on the mansion, bright midday on the museum entrance.

## Dimensions (estimates unless stated)
- **Swan House:** main block 28 x 14 m, eaves 11.4 m above the terrace, gable top 4.6 m higher, portico
  columns 7.6 m. Terrace 3.6 m, entrance court 3 m above it, cascade 14 m long. The OSM outline is 32 x 43 m with wings.
- **Mansion:** porch 32 x 35 m (OSM); columns 7.3 m (stated 24 ft); 8 across the front and 9 down each side is
  an estimate that adds to the stated 30; parapet 9.3 m. Court, pool and terraces scaled from the aerial.
- **History Center:** museum and hall plans simplified from OSM; drum centre from the OSM curve, radius 23 m,
  height 17 m (guess); museum walls 10 m, hall 7.5 m (guess).

## Placement notes
- Front (+z): Swan House garden front, about west-northwest; mansion colonnade, about south; museum uses east/south axes.
- **Swan House needs real terrain.** The Lab's terrace and grass bank stand in for a hillside and look like a
  block from the entrance side. Placement should drop both and drape the cascade on the ground.
- All garden planes are flat and need draping.

## Build log
Three Buckhead landmarks joined the Model Lab: the 1928 Swan House with its cascade, the thirty-column
Governor's Mansion, and the Atlanta History Center with its Cyclorama drum. Each is two draws; together they
are 1,752 triangles at Low and 6,958 at High. The surprise was the aerial view: the mansion's first draft had
brick chimneys and a straight driveway, but from above it has a pale roof around a well of machinery and an
octagonal motor court with a fountain. Night photos never turned up, so these three are lit by their windows alone.
