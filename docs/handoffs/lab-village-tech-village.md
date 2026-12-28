# Lab: Atlanta Tech Village (Refs #1228)

Model Lab only: `/?view=models&v=tech-village`. No City placement.
Code: `web/src/models/landmarks/tech-village.ts`.

## The silver: a new library material, `surfaces.metal()`
The photos show a cool matte panel that catches the sun, which no library material covered. `metal` has no
pattern. After three's lighting it scales the direct sun term where the surface faces halfway between the sun
and the eye (broad, exponent 3, gain 2.4), so the highlight is sun-coloured and shadowed. It is gated on the key light: the boost
fades out as `directionalLights[0]`'s luminance falls from 0.8 to 0.2. The Lab's night key measures 0.14 (it
kept a faint highlight before this gate: 850 pixels up 8 levels at aerial 1, now indistinguishable from film
grain); City's sun is 0 at night, 2.56 at 13:00 and 2.78 at 16:55 on 2026-11-20. Heavy overcast dims City's sun
into the fade. The
silver is `#acb7c6` and sits in the model's ordinary shell, so the separate Phong mesh is gone. With the
highlight on, a half-size still at aerial 1 has 11,800 pixels brighter than with it off (27 levels of 255 on
average, 63 at most); none clips. Four sunlit band patches in the aerial 1 still went from about RGB 193 179 150
(red over blue by 43 to 46: cream) to about 189 190 184 (-1 to 3). Three band patches in aerial 1's photo are
about 143 138 130 (9 to 16). The library shader is shared, so every painted landmark's program now
carries the branch. In the swatch scene only the new metal swatch changed beyond film-grain noise.

**Programs at placement: no new program, measured by runtime injection, not a real placement.** City at High
(Five Points camera, 14:00 on 2026-11-20, one daytime view, not the full performance run) held 96 programs.
Each model was imported into the running page, given the four clipping planes of a painted City shell and added
to the scene. The previous head's model: 96 before adding it, 96 after. This model: 96 before, 96 after. Without
those planes the injected meshes compile unclipped variants (previous +2, this one +1), which a real placement
would not.

**The surface shader source changes for every painted landmark, at both tiers**, with the same program cache
key. City takes `directionalLights[0]` for the sun (its scene has one directional light). The PR carries a City
compare of two other painted landmarks, built from `origin/main`'s shared material files and then from this
branch, same camera and clock: `city-metal-compare-academy.jpg` (stucco, aged copper) and
`city-metal-compare-biltmore.jpg` (brick), each at 13:00, 16:55 and 21:00, High. In the full frames the changed
pixels are the perf readout, the toolbar's weather icon and edge speckle that a repeat run of the same build
also shows. Low was compared for the Biltmore against a same-build control (`origin/main` 407e0c4e4 twice and the branch
at 8085d4cdd once): outside the perf readout, toolbar and map buttons, pixels differing by more than 12 levels
were 206 main against main and 202 and 4 main against branch at 13:00, and 0 for every pair at 16:55 and 21:00
(`city-metal-compare-biltmore-low.jpg`).

**Tech Village in City** (`city-tech-village-injected.jpg`) is injected into the running page in Piedmont Park
with board clipping off, not placed. At 16:55 the sunward silver turns a strong gold; judge that at placement.

At Low there is no sheen: the bands and columns are the same silver colour on the plain matte material.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low | 744 | 2 | 40,176 |
| High | 2,281 | 2 | 177,918 |
| Far (`createTechVillageFar`) | 52 | 1 | 2,808 |

No textures. Library surfaces (brick, metal) on High only. Low grew by 200 triangles for the sign letters.
Running total against the 21,932 Low join budget (worker B): 744 full form, 52 far form;
cumulative 1,844 with the Theatre (882) and the Big Fish (218).

## What is in it
- Silver bands and dark bronze ribbon glass along the whole Lenox Road side, round the curved corner and along
  the wavy front, with the building's name on the top band at both ends. No logo.
- Two recessed lower floors behind round silver columns. At the southeast end the ground floor is open: a drive
  runs under the floor above, past a corner column. On the brick side the drive is open up to the underside of the
  lowest silver band (8 m), from the corner back to the first full-height brick pier (16 m), with a soffit, a silver
  edge and the two recessed floors set in under it. Before this the brick hung to 4.2 m there (742 triangles Low,
  2,281 High, 2 draws).
  **Open question for Sam:** the brick-side aerial may disagree. Trees hide most of the lower side wall, but about a
  third of the way back a brick band shows one level below the lowest silver band (read by following the bands
  round the corner, so not certain), within the stretch now opened unless the drive is shorter than modelled. A
  pale post shows there too, running behind the brick bands; it is not clearly a column at the back of the
  opening, so none is added. The opening follows Sam's mark-up.
  The old ceiling wedge out to the brick line at 4.2 m is gone (it showed as a shelf across the opening); past the
  glazed face the drive is now covered by the soffit at 8 m, and the roof test expects that. The new soffit is lit,
  like the front one, which the dusk photo shows lit; no photo shows the underside on the brick side. Night views
  (`village-drive-{front,side,under,underfront}-night-{high,low}.jpg`, before left and after right; the `under`
  pairs look up from near the ground) show it covers none of the recessed face and is hidden from the higher
  cameras. The recessed face on the brick side has no lit panes, so from the ground the soffit is the only light
  in that opening.
- Single-slope metal roofs on the roof houses. Read from the walls' top edges in the two aerials: the tall house
  steps up to the southeast in two sheds, the small one falls to the southeast, the long one to the northwest.
  The heights and pitches are estimates.
- Lettered name signs at both tiers.
- Brown brick bands between dark ribbon windows on the southeast side and the back only.

## Sources (links only, nothing copied)
- [Browder + LeGuizamon project page](https://blaengineers.com/project-items/atlanta-tech-village/), with
  [aerial 1](https://blaengineers.com/wp-content/uploads/2024/05/Atlantatechvillage.jpg) (Lenox side and front) and
  [aerial 2](https://blaengineers.com/wp-content/uploads/2024/05/Atlantatechvillage2-new.jpg) (front and brick side).
- [Metro Atlanta Chamber dusk photo](https://metroatlantachamber.com/wp-content/uploads/2022/11/Atlanta-Tech-Village-Buckhead10-edited-2.jpg),
  from [this page](https://metroatlantachamber.com/built-for-business/).
- Also used for the forecourt and the first model:
  [Atlanta Business Chronicle](https://www.bizjournals.com/atlanta/inno/stories/inno-on-fire/2021/06/04/atlanta-innos-2021-fire-awards.html),
  [Yelp, street](https://www.yelp.com/biz/atlanta-tech-village-atlanta-3),
  [Buckhead.com, forecourt](https://www.buckhead.com/buckheads-david-cummings-atlanta-tech-village/).

## Lighting
Dusk photo: warm interiors in the ribbon glass and lower floors, lit soffit and columns, pale silver bands still
catching the sky, dark name sign. The Lab has no dusk, so the stills use its Night. The earlier cool night glow
on the silver was a guess with no photo behind it and is gone with the separate material: at night the bands and
the name sign are nearly invisible at both tiers, and the columns glow amber with the lamps.

## Dimensions
- From OSM: way 244094458 (footprint, five levels). The front curve is smoothed from that outline and photos.
- Estimated: floors 4 m, roof 21.6 m, roof houses to 27.4 m, 4 m recess, the drive (16 m deep from x = 11.5,
  4.2 m high, open to 8 m on the brick side), column, umbrella and patio positions, name signs 16 m long.
- The roof deck, plant and forecourt are simplified; tenant signs are left off.

## Left for placement
`VILLAGE_FRAME` gives origin and axis. The forecourt and drive are flat and will need draping. The ramp beside
the forecourt, the raised terrace and the hedges are not modelled. The far form has not been drawn on screen.

## Stills
All are renders of the model; no photo is committed. The photos they are compared with are linked under Sources.
`docs/log/lab-village/village-*.jpg`: `village-day-quarter` and `village-night` match aerial 1,
`village-day-front` and `village-night-front` match aerial 2. Builder hours: about 0.9 over both rounds (estimate).
`village-drive-{front,side}-{high,low}.jpg` show the side opening before (left) and after (right): `front` is the
`village-day-front` camera, `side` a lower view from the drive side.
`village-before-after-*.jpg` are the previous head (left) and this one (right) from the same cameras.
