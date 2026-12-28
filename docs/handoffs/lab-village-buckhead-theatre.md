# Lab: Buckhead Theatre and Charlie Loudermilk Park (Refs #1228)

Model Lab only: `/?view=models&v=buckhead-theatre`. No City placement.
Code: `web/src/models/landmarks/buckhead-theatre.ts`.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low | 882 | 2 | 49,236 |
| High | 2,049 | 2 | 147,474 |
| Far (`createBuckheadTheatreFar`) | 31 | 1 | 1,674 |

No textures. StaticLandmarkMaterial for the body (library surfaces on High only); the lit mesh, which now
carries the whole front, reuses the existing `nightWash` hook. No new program is expected; confirm at placement
by diffing `__perf.programs()`. That mesh is outside the static batch, so it keeps its own draw, and the
front has no library stucco.
Running total against the 21,932 Low join budget (worker B): 882 full form, 31 far form; cumulative 882.

## Sources (links only, nothing copied)
Day: [Cinema Treasures front](https://cinematreasures.org/theaters/11420/photos/296608),
[Atlanta Concert Reviews](https://atlantaconcertreviews.com/buckhead-theatre-concert-faq/),
[Daveland](https://davelandweb.com/atlanta/buckhead.html) (angled, overcast).
Night: [the theatre's own dusk image](https://assets.livenationcdn.com/uploads/buckheadtheatre_1024x576.jpeg),
a promotional picture with a logo laid over it. It is the only night exterior found, from one angle.
Park: [Livable Buckhead, sculpture](https://livablebuckhead.com/developments/aspiration-sculpture/),
[Buckhead CID](https://www.buckheadcid.com/projects/charlie-loudermilk-park-2/),
[Portman Architects](https://portmanarchitects.com/insight/behind-the-portman-sculpture/),
[Buckhead.com](https://www.buckhead.com/charlie-loudermilk-buckheads-iconic-business-and-civic-leader-dies-at-95/) (clock tower and statue).

## Change from the issue list
The Storyteller left the park for the Buckhead Library in 2017. The park now holds John Portman's
12 ft steel piece ([Rough Draft](https://roughdraftatlanta.com/2017/05/09/bcid-unveils-sculpture-loudermilk-park/)),
so that is what is modelled (coordinator's ruling). No night photo of the park was found.

## Lighting seen
Dusk: amber wall light over the whole cream front, bright sign faces and canopy, lit shopfronts, dark upper windows.
Night now matches that dusk picture in these ways: a warm wash over the tan front, dark upper windows and
shopfronts except one upstairs window and the bay right of the entrance, a lit entrance, and lit sign bars,
name and canopy edge. It differs in that the wash is flat (no pools from separate fittings) and more orange,
the sign faces show plain lit bars, and the gables above the cornice stay dark.

## Dimensions
- From OSM: theatre footprint (way 887735886; frontage 30.5 m), park outline (way 96433200), sculpture point.
- Estimated by photo scale against doors and cars: parapet 10.1 m, gable finials 13.7 m, sign 5.4–11.6 m,
  canopy 3.55–5 m and 10 m wide, windows 5.55–7.4 m, bay spacing about 1.55 m.
- Estimated: one height for the whole block (rear auditorium height unseen), sculpture plinth 5.4 m,
  clock tower 4.2 m square and 16 m, and the tower, statue, tree and lamp positions.
- The sculpture is an impression from four ribbons, not a survey of its shape.
- Sign faces carry plain panels, not show posters or the venue's crest.

## Left for placement
`THEATRE_FRAME` gives origin and axis relative to the theatre way's centroid; the park is at its true offset
across Roswell Road (road not drawn). The park's flat ground will need draping. Build-log entry left to the lead.

Before placing: front layers sit 1–2 cm apart (other landmarks use about 7 cm) and may z-fight at City
camera distances; Low has only been seen in close Lab views; the far form has not been drawn on screen;
OSM has a second artwork node near (−29, 25) in this frame, which may be the statue's real position.

## Stills
`docs/log/lab-village/theatre-*.jpg`. Builder hours: about 0.6.
