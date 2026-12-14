# Ponce City Market: landmark plan

**Step 1, the day model, is built** (`web/src/city/ponce-city-market.ts`; see "As built" at the end). The plan below is unchanged except where marked.

**Plan.** OSM footprint and the National Register nomination
supply the facts; the photographs below supply look and lighting. Row S6 (`east-s6`), behind
`?east=1`. Planned 2026-12-05. No third-party photo is committed; every source is linked.

Today the building is the generic kit extrusion: one box of pale vertex colour, uniform height,
no tower, no wings. It is the largest brick mass on the east side of the diorama and the most
recognisable thing in the row, so it should read as brick, with a tower.

## What the building is

The 1926 Sears, Roebuck & Co. southeast regional store and warehouse, a nine-storey (plus
basement) reinforced-concrete frame with brick veneer. It was added to over 45 years, and the five
parts have different roofs and window patterns. That is what the model must separate.

| Part | Built | What the nomination says | Model decision |
|---|---|---|---|
| Main block ("1926 building") | 1926 | Faces Ponce de Leon on the north. Five blocks; the centre one projects slightly and carries the tower. Five bays east of the tower, seven west. Wide brick pilasters over the structural piers; one tripartite metal window per bay per floor. End blocks project slightly, three bays each (end windows paired), shaped parapet. | The body. Brick with pilaster rhythm and window grid. |
| Tower | 1926 | Italian Renaissance Revival: arched doors with fluted concrete surrounds, concrete belt courses with dentils, multi-light windows on every floor, pyramidal roof with bracketed overhanging eaves, two arched windows per face under the eaves. A neon "Ponce" sign with clock sits on it. Water tank inside. | Own part. Pale concrete trim bands against brick, pyramidal roof, no lettering. |
| Shipping room | 1926 | One storey plus basement on the south (North Avenue) side; concrete and steel with brick veneer; now a basement parking deck under a courtyard. | Low block, brick. Courtyard roof flat. |
| West addition | 1932 | On the Glen Iris Drive side; "basically identical" to 1926. Ponce fronts it. | Same brick and window grid as the main block. Joins it as one volume. |
| Rear addition | 1948 | Directly south of the 1932 addition; four storeys, five more added the next year; same style, some windows varied. | Box behind the west end, nine storeys. |
| East wing | 1966–71 | Long wing south of the 1926 building on the BeltLine side. Nine-storey section plus a three-storey section raised to nine in 1971; floors four up have square concrete columns. A concrete ramp added on the east for parking on floors 2–8. Two small second-floor sections were removed where the BeltLine bridge meets the building. | Long box along the trail. Ramp and bridge gap only if the footprint allows. |

## Sources

Daytime. All linked, none committed.

| Source | View | Light |
|---|---|---|
| [NRHP nomination, NPS NPGallery](https://npgallery.nps.gov/GetAsset/e6ea8468-be89-4793-905c-317118b0e59e), photographs 1–10, 18 | north facade and tower; west face; east wing; ramp | day, clear, bright sun from the front |
| [Commons: viewed from Green's Liquor Store on Ponce](https://commons.wikimedia.org/wiki/File:Ponce_City_Market_viewed_from_Green's_Liquor_Store_on_Ponce.jpg) | north facade, across Ponce | day |
| [Commons: from Historic Fourth Ward Park](https://commons.wikimedia.org/wiki/File:Ponce_City_Market_from_Historic_Fourth_Ward_Park.jpg) | east and south side, from across the park | day |
| [Commons category](https://commons.wikimedia.org/wiki/Category:Ponce_City_Market) | ~26 files; daytime exteriors, no usable exterior night view found | |
| [Architect magazine gallery](https://www.architectmagazine.com/project-gallery/ponce-city-market), [Traditional Building](https://www.traditionalbuilding.com/projects/ponce-city-market) | restoration detail: windows, brick, tower | day |
| [Google Arts & Culture: Sears, Roebuck and Co. Building](https://artsandculture.google.com/asset/sears-roebuck-and-co-building-ponce-city-market/4gFynz7DMudwCg) | historic photograph | day, period |
| USGS NAIP and Esri World Imagery | roof from above | day |

What the daylight photographs agree on (read from the NRHP photographs, 2026-12-05; the Commons and gallery views still need a fresh Orca-tab pass before the model starts):

- **Brick** reads as medium red-brown with a dark, slightly purple cast in shade: close to
  `brick.deepRed` (`#7e3a2f`) or between it and `commonRed` (`#a5553b`), not the pale colour it
  has now. The sun faces show the lighter, more orange value; the shaded east and south faces read
  dark brown.
- **Windows** are dark metal frames in a regular grid of paired and tripartite openings, so the
  face reads as a dark grid on brick, not as glass.
- **Trim** is light grey-cream concrete: tower surrounds, belt courses, the arches and the
  entrance. It is the only pale element.
- **Tower roof** is a pyramid of a darker, weathered tone (copper or slate: photographs disagree;
  decide from the closest view).
- **Storefront level** is darker than the brick above: steel and glass with orange-red metal frames.
  The ground floor reads as a band.

## Night: the gap

**Closed for the south side, 2026-12-07:** see "Step 2" at the end. The text below records the earlier search.

No exterior night photograph of the building was found that I could link with confidence:

- The Commons category has [a night view of the neon sign](https://commons.wikimedia.org/wiki/File:Ponce_City_Market_large_neon_sign_Midtown,_Atlanta,_GA.jpg) only, and
  it does not show the body of the building.
- Tourism and event pages show interiors and rooftop at dusk, not the facade.
- Satellite imagery is daytime.

**So night is illustrative.** Plan: light the window grid in whole, uneven floors (the building is
mostly offices, apartments in the east wing, and retail at the base), a warm lit storefront band, and
no sign. The model would not claim to know which windows are lit. Before anyone builds night, try
once more for a dusk or night street-level view (Street View in an Orca tab, per the
street-view-references practice: cite, never copy). If none exists, record the gap in the build
log and keep night conservative: dark brick, a modest lit band, scattered windows.

## Dimensions

| Dimension | Value | Basis |
|---|---|---|
| Footprint | x 2294…2477, z −2147…−1970 (about 183 × 177 m); 17,683 m² | OSM, one ring. **Measured.** |
| Storeys | 9 + basement | NRHP. **Documented.** |
| OSM height | 50 m (`height` tag), 10 levels | OSM. Against nine floors this is about 5.5 m a floor; **estimate**, check against the roofline. |
| Tower height | about 227 ft (69 m) | NRHP / secondary sources. **Cite and verify** against a daylight photo with a known floor count. |
| Floor-to-floor | about 4.3–5.0 m (warehouse floors) | **Estimate** from the window rows. |
| Window bay | one tripartite window per structural bay; bay width about 6 m | **Estimate** from the north-facade photograph. |
| Wing heights | main and 1932: 9 floors; 1948: 9; 1966–71 east wing: 9 | NRHP. Setbacks and parapets **estimated**. |

Ground: sample the baked terrain around the footprint at 2.5 m (the Midtown landmark method). The
site falls to the east and south; expect several metres of grade change, so the walls need to reach
the lowest sample and the shipping room stays at the low corner. The BeltLine trail runs along the
east side at its own level and crosses by bridge: keep its clearance (see S6's two trail bridges).

## Materials and build

- **Library first.** `surfaces.brick({ colour: 'deepRed', bond: 'running' })` for the body (try
  `commonRed` for sun faces only if the two together read right; do not mix more than two).
  `surfaces.precast({ colour: 'warm' })` or `limestone` for the tower trim bands, the entrance and
  belt courses. `FLAT` for the window quads, as the library says.
- **No new material, no new texture.** The nothing-new test: if brick plus the trim cannot cover a
  face, the face is photographed to decide. Any texture must be declared in
  `web/src/materials/budget.ts`.
- **Shell and wings.** One part per row of the table above, each a prism on the OSM ring segment it
  belongs to, with `landmark-shell.ts`'s skin and the facade grid (`facade.ts`) for the bay rhythm.
  Pilasters as thin relief on the main block's north face only; the east and south faces are plain.
- **Tower** as its own small model: shaft, belt courses, pyramidal roof. About a few hundred
  triangles. No lettering, no clock face, no neon sign (operator marks).
- **Budget.** The generic massing is one extrusion; this adds about 5–7 parts. Estimate: a few
  thousand triangles on High, fewer on Low (parts merged). Measure against the 600 m view over PCM
  (260.5 MB geometry / 399 MB heap on High, with S6 mounted per #841); the plan stays inside the
  190 MB / 340 MB targets the coordinator set. Report geometry before and after at the same camera.
- **Streaming.** S6 is a streamed row, so the model rides the row's mount and unmount. The shell
  must be disposed with the row (see `convocation-center.ts` for the pattern).
- **Truth tier.** Building heights and window lighting are ambient scenery, so no on-screen label
  (AGENTS.md).

## Left out

Neon and lettering ("Ponce", clock, "Sears, Roebuck and Co." etching), tenant signage and logos,
rooftop park and amusements, the concrete ramp's railings, courtyard planting, interiors.

## Verification

Day and full night from a matched camera, High and Low, saved with the screenshots. Orbit stays at or
above the City limit (150 m) except for the close shots, which use `&dev&mindist=20`.

| View | Camera (`/?view=city&east=1&cam=x,z,…`) | Purpose |
|---|---|---|
| North facade from Ponce | `2386,-2150,0,20,260` (starting point) | tower, five blocks, brick colour |
| East wing and BeltLine | `2480,-2050,0,-70,250` (starting point) | the long wing and bridge gap |
| 600 m oblique over the site | the S6 camera in `docs/log/east-s6/cameras.md` | against the pale before |
| Close, tower | `&dev&mindist=20` | trim bands, roof, window grid |

Starting points are untested; fix them on the first render and save them with the screenshots.
Also compare 14:00 and the 11:30 reference in a clear weather state, so the brick does not change
colour between them.

## Plan

1. **Day model.** Parts, tower, brick, trim, grid. Day stills, High and Low. Footprint and probe
   tests in the style of `midtown-landmarks.test.ts`. Measure geometry and heap at the PCM view.
2. **Night.** Lit bands and whole-floor windows; try one more search for night imagery first.
3. **Optional, ask first:** the east wing's ramp, the BeltLine gap and the courtyard, and a
   photographed pass on the tower's roof tone. Each is its own small PR.

Ask before step 3, and before anything that grows the row past the budget.

## As built (step 1, 2026-12-06)

Model: `web/src/city/ponce-city-market.ts`, dispatched from `terrain/model.ts` by OSM `way/184803195`.
It exists only where row S6 mounts, so it is behind `?east=1`. Stills: `docs/log/east-s6-pcm/`.

**The footprint is a rotated rectangle set.** In a frame turned 4.107° off east (the Ponce facade) with
its origin at the tower base (2409, −2142), every one of the ring's 26 vertices lies on a plan line, so
the model is the ring itself: one prism, one roof level, one window grid per edge. The parts in the
table above map onto it as: main block + 1932 addition u −108…62, v 2.5…45 (171 × 43 m); 1948 wing
u −108…−73, v 45…100; east wing u 2…63, v 45…168. The courtyard between the wings is not in the ring,
and neither is the 1926 shipping room, which is a separate mapped building in the courtyard, so both
stay as they were. The ring's 10 × 92 m east strip (u 62.7…72.4, v 64…156) is the concrete parking
ramp: modelled as a lower concrete block with dark open-level slots. Its height is an estimate.

**Tower height against a floor count.** In the NRHP's close photograph of the tower (photo 2), the
window rows left of the tower are about 50 px apart and the tower's cap cornice stands about 5.5 rows
above the main parapet; the pyramid adds about half a row. At 4.6 m a floor that puts the cornice at
about 66 m and the apex at about 69 m, which agrees with the cited 227 ft (69.2 m). The model uses a
42 m parapet (nine floors, 4.6 m, a pale cornice), 53.5 m belt course, 63 m shaft top, 66 m cornice top, apex 69.5 m. All
above the Ponce entrance grade (mean of the facade). The floor height, parapet and the 52.5 m belt
course are photographic estimates.

**Tower roof colour.** From the two closest views (NRHP photo 2 and Commons *Ponce City Market 2.JPG*,
a close daylight shot of the tower under blue sky) the pyramid is a pale green-grey copper over a cream
cornice with brackets. The model uses `agedCopper` muted. The cornice and the belt course are
`limestone` warm.

**Brick, tuned against photographs (2026-12-06).** The first pass read as flat saturated red. Brick-coloured
pixels (r > g ≥ b) in three Commons views of sunlit and overcast brick ([*Ponce City Market, Atlanta*](https://commons.wikimedia.org/wiki/File:Ponce_City_Market,_Atlanta.jpg),
[*Ponce City Market, ATL 4*](https://commons.wikimedia.org/wiki/File:Ponce_City_Market,_ATL_4.jpg),
[*Ponce city market from afar*](https://commons.wikimedia.org/wiki/File:Ponce_city_market_from_afar.jpg))
average hue 21–24°, saturation 0.33–0.47, value 0.37–0.42, about RGB (105, 76, 58). The first render
of a sunlit face read hue 14–15°, saturation 0.86–0.89, value 0.55–0.62: the City grade pushes a
saturated vertex colour hard. Matching needed a much greyer vertex colour, `#867568`, which now renders
sunlit faces at hue 26–27°, saturation 0.48–0.49, value 0.46–0.52 (RGB about (118, 86, 62) to
(132, 96, 67)), and `surfaces.brick({ colour: 'deepRed' })` for the joints. That is still a little
more saturated and a little brighter than the photographs, deliberately: the City's lighting is flatter
than a sunlit photograph. Faces away from the sun now read dark neutral brown instead of maroon. The
comparison pictures put the photograph next to a render, so they are not committed; the numbers above are
the record. The measured crops are sunlit courtyard faces in the oblique camera and the shaded north facade in the north camera. Windows are plain dark panes with a pale
cream line only at the cornice; the real sashes are pale metal and are not drawn.

**Night, as searched 2026-12-06.** A fresh Orca-tab pass over the Commons category (26 files) found one
dusk view, [from Historic Fourth Ward Park](https://commons.wikimedia.org/wiki/File:Ponce_City_Market_from_Historic_Fourth_Ward_Park.jpg),
from above and a long way off: the building reads dark brown with scattered lit windows and a brighter
ground floor. The file *large neon sign* is a daytime picture despite its name, and *Central Food Hall … at night*
is an interior. No street-level night image of the facade was found, so the gap stands: night is
illustrative. The model lights about one window in five, in whole panes, plus a retail band on the ground
floor, and no sign, which matches the ambient-scenery rule.

**Left out:** the rooftop (Skyline Park and its terraces, a later item), the shaped end parapets, pilaster relief, the slight projection of the end blocks and tower bay
details, window sashes, the sign, the BeltLine bridge gap and the courtyard.

## Step 2: the roof, the sign and the courtyard (2026-12-07)

Model: `web/src/city/ponce-city-market-roof.ts`, drawn by the same landmark. Sam asked for the sign;
its lettering is the building's own name, so the no-operator-logo rule allows it.

### Photographs and data

| Source | Shows | Light |
|---|---|---|
| [Commons: large neon sign](https://commons.wikimedia.org/wiki/File:Ponce_City_Market_large_neon_sign_Midtown,_Atlanta,_GA.jpg) | sign, lattice, courtyard front, from the south | day |
| [Pinterest pin: Atlanta's Debut of the Year](https://www.pinterest.com/pin/photos-atlantas-debut-of-the-year-ponce-city-market--186829084520204177/) | the whole south front with the sign lit | dusk |
| [My Global Viewpoint: Atlanta at night](https://www.myglobalviewpoint.com/best-things-to-do-in-atlanta-at-night/) | sign, windows, tower cap | night |
| [Signs of the Times, 2016](https://signsofthetimes.com/henry-inc-airspace-collaborate-deliver-powerful-signs-atlantas-ponce-city-market/amp/) | the roof sign is 123 ft wide, neon | text |
| [Henry Inc.](https://henryinc.com/portfolio/ponce-city-market/) | fabricator; channel neon letters, 16 ft mentioned | text, day |
| [AJC, 2019: the roof](https://www.ajc.com/news/local/come-see-what-the-roof-ponce-city-market/o29Hd5gEG3Kvj9uvLeL1QJ) | Skyline Park, the beer garden at the west end | text |
| Esri World Imagery | the roof and courtyard from above | day |

At night the sign reads warm amber-orange (red-orange paint by day), far brighter than anything else;
the windows are warm and scattered to dense; the tower's cap is lit from below; strings of warm lights
run through the courtyard trees.

### Dimensions

| Dimension | Value | Basis |
|---|---|---|
| Sign width | 37.5 m (123 ft) | Signs of the Times. **Documented.** The aerial gives 37.1 m. |
| Letter height | 4.7 m | **Estimate** from the dusk photograph at the sign's own scale; 16 ft is 4.9 m. |
| Letter base above the parapet | 4.3 m | **Estimate** from the same photograph. |
| Position | u −52.9 to −15.4, v 41 (near the south edge, west of the tower), facing south | Aerial, corrected for lean. |
| Rooftop masses, drop tower (7.6 m) | see the module | Plan positions from the aerial; **heights estimated**. |
| Shipping room height | 10 m | OSM `height`. |
| Parapet | 1 m of brick with a coping | **Estimate.** |
| Courtyard terrace and pergola | deck 4.6 m above the courtyard ground, up to about 10.5 m outside the mapped outlines | Plan from the aerial; **height estimated**. |
| BeltLine footbridge | level deck, held to the bank where the drawn ground meets it | Mapped footway; **level estimated**. |

The aerial leans: a roof at height h appears about 0.25 h east and 0.14 h north of its true place. The
corrected courtyard lawn lands on the mapped shipping room within 3 m, which checks the correction.

### As built, and what is not

- The sign's letters are a second lit mesh with their own amber, drawn by the landmark batch as one
  more glow range of the same draw. From the north you see their dark backs.
- Not drawn: the letters' white edging, the neon strokes, the curbside blade sign, tenant signs and
  murals, the flagpole, the rides' detail, courtyard planting and its string lights.
- Window lighting on the south front was raised in the follow-up below.

### Footprint allowance

The model declares `maxProjection: 11` for the pergola terrace, which stands between the two mapped
buildings (accepted by the coordinator, 2026-12-07). It loosens the footprint test for the whole
building, not only the terrace.

## Follow-up: south-front lighting and two rides (2026-12-07)

- **Night.** The walls facing North Avenue and the two sides of the courtyard light about half their
  upper panes (0.5, from 0.22); the other faces are unchanged. The share is an **estimate** from the
  [dusk](https://www.pinterest.com/pin/photos-atlantas-debut-of-the-year-ponce-city-market--186829084520204177/)
  and [night](https://www.myglobalviewpoint.com/best-things-to-do-in-atlanta-at-night/) photographs.
- **Slide.** A straight three-lane steel slide with a stair, not a spiral
  ([photograph](https://poncecityroof.com/explore), day;
  [AJC](https://www.ajc.com/business/ponce-city-market-unveils-rooftop-amusement-park/IauNU8OHsl4mGgaTyA1lLN)).
  Its place behind the sign is read from the aerial; **length and 7 m height are estimates**.
- **Drop tower.** A white eight-sided column with a striped foot and a red and white cap
  ([operator's photographs](https://poncecityroof.com/explore), day). Height unchanged (**estimate**).
- **No water tower.** The tank is inside the clock tower (the nomination, and the photographs from the
  south show nothing of one on the roof), so none is drawn.
- No night photograph of either ride was found; they are unlit.

## Rework after the release 34 review (2026-12-07)

Sam reviewed release 34: no lights at night, a sign that barely showed, a tower top that read flat,
and not enough of the building itself. Sam shared two photographs (a day view of the south front and a
night view of the tower). They are third-party pictures, so they are neither committed nor linked.
Public views that agree on the tower's form: Commons
[*Ponce City Market 2*](https://commons.wikimedia.org/wiki/File:Ponce_City_Market_2.JPG) (day) and the
[Commons category](https://commons.wikimedia.org/wiki/Category:Ponce_City_Market). **Gap:** I found no
public night photograph of the strings on the tower; their pattern rests on Sam's picture alone. It
looks like a seasonal display, and the model shows it all year.

| What | As built | Basis |
|---|---|---|
| Tower top | belt 52 m, belfry with two cream-trimmed arched windows a face, stepped cornice 62 to 64.5 m, low hipped roof to a small flat cap at 69.5 m | apex documented; the rest **estimated** from the photographs |
| Flagpole and flag | to 87 m, a plain striped flag, lit at night | **estimate**; the flag is illustrative |
| Night, tower | crossed strings on belfry and upper shaft, a soft warm wash on the brick, stone and hip (turned down after Sam's release 36 review, 2026-12-08), lit arches, a tent of strings to the pole | photograph |
| PONCE blade | red, on the middle of the tower's Ponce face (placed from the Commons views), read from east and west, clock under it, 22 to 40 m | photograph; size and place **estimated** |
| Roof at night | strings over Skyline Park, blue strips on deck edges, lit domes by a pitched tent | photograph; positions **estimated** |
| Windows at night | about 0.68 lit on the south, 0.55 elsewhere | photograph; shares **estimated** |
| South front | two raised brick bays, a fire escape, painted teal, orange and cream panels over the terrace | day photograph; sizes **estimated** |
| Entrance | red banner with notched ends and white name, MARKET ENTRANCE on a fascia either side | day photograph; the building's own name |
| Lawn | 18 by 44 m between the mapped footways, strings crossing it just above the grass | day photograph and footways; **estimate** |
| Brick | `#8c6b5c`, warmer than before | day photograph (a sunset, so held back) |
| Wall relief | brick piers on every bay line, a pale sill, two mullions and a transom per window, string courses over the retail floor and under the top storey | Commons [*Ponce City Market 2*](https://commons.wikimedia.org/wiki/File:Ponce_City_Market_2.JPG) and category views; depths **estimated** |
| Tower base | windows on every floor of the Ponce face, twin arched doors | Commons category views |
| Rooftop plant | brick stair heads, two tall dark screens, air units, ducts, cafe umbrellas | day photograph and aerial; sizes and places **estimated** |

- Six light meshes besides the shell's warm white, each its own glow range of the same draw.
- **The ink pass shapes what can be drawn.** It darkens thin shapes that stand free, so the rooftop
  letters are struck three times a hand apart and they and the tent of strings glow past white.
  The lawn's and the roof deck's strings lie just clear of the surface: at head height they drew as a
  black cage. By day the tent reads as thin dark guy wires.
- **Footprint:** `maxProjection: 49` and one declared detached cluster (the lawn), agreed with the
  coordinator; a test holds everything past 11 m from a mapped wall under 0.8 m.
- Not drawn: tenant signs and murals, courtyard trees and furniture, the entrance stair canopy.
- No water tower: none shows in either of Sam's photographs, and the tank is inside the clock tower.

### Review cameras

Both with `?view=city&east=1`, at 14:00 and 21:00 (stills in `docs/log/pcm-review-r34/`):

- South front, matching the day photograph: `cam=2372,-2095,0,74,500`
- Tower from the north-east, matching the night photograph: `cam=2368,-2106,-125,66,440`

The night photograph is taken from the east to north-east: Ponce de Leon is on its right and the
Midtown skyline behind it.

## Far form in the east strip (2026-12-14)

While row S6 isn't built, City draws it from the baked far file (`city/east-far.ts`), where every
landmark mass is an extruded outline in one mean colour. For this building that was one 183 × 177 m
box over the courtyard and a tower block. `web/src/city/ponce-city-market-far.ts` now draws its own
form in place of those 13 masses, from the same footprint, heights, colours and pane hash as the near
model. The white placeholder is unchanged.

- Kept: the open courtyard with the shipping room and terrace, the ramp, the raised Ponce ends, the
  south bays, stair heads, screens, pavilions, the drop tower, and the tower with its belts, cornice,
  hipped roof, pole and flag.
- Flat cells, not relief: brick and pane quads in one plane. No piers, sills, mullions, slide, domes,
  lawns or holiday tent.
- The roof sign is one slab where each letter stands, and the PONCE blade is a plain red plate. No
  lettering. The water tank is inside the tower (NRHP), so there is no separate tank on the roof.
- Night: the same lit windows as the near model, and its lamp, sign, flood, wash and red colours.
  Still illustrative.
- Cost while held: 13.4k vertices, 6.6k triangles, 281 KB of geometry, and five draws while it shows.
  No new shader program or texture.
