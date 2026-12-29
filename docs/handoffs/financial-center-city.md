# Atlanta Financial Center in the City strip · 28 December 2026 · Refs #1244, #1309

Branch `samsolomon/afc-city`, on top of `samsolomon/lenox-square-city` because it uses that branch's landmark kit. Strip only, so visitors see no change.

**What it is.** The approved model on the strip: three towers, two bridges, the lid over GA 400 and the Red Line, and its four openings. The building moved from the road lab to `web/src/models/landmarks/financial-center/`. The lab still uses it, with its own rails and test train. City draws the real track.

**Price per view**

| Form | Low triangles | High triangles | Draws | Bytes, CPU and GPU (Low / High) |
|---|---:|---:|---:|---:|
| Near, inside 1,500 m, gone past 1,800 m | 3,193 | 3,743 | 1 | 543 KB / 636 KB |
| Far | 95 | 95 | 1 | 16 KB |

Only one form draws. An earlier far form was priced at 410 triangles.

**Far form.** It leaves out the East Tower's lower shoulders, so the roof is 6 m too high there, and the lid's ends are straight. By night the glass glows evenly with the light the near form's lit panes give off on Low, so the towers do not go dark at 1,500 m.

**Kit change.** `StripForm.glow` gives each lit vertex its own night colour. Models without it keep the shared one, so Lenox Square and Phipps Plaza look the same as before. By day a lit pane has the wall's colour and pattern.

**Needs, all in the next shared bake**
- Five shells on the skip list under "Atlanta Financial Center". The lead adds them at integration. Until then the old shells draw through the model.
- `samsolomon/ga400-lid`, which keeps the podium garage off the road.
- `samsolomon/afc-court`, which levels the sunken court for the lobby glass.

**Estimated:** see [the model's own notes](../log/afc-tower-detail/README.md). The night brightness (22 times each lamp's own colour) and both distances are new estimates.

**Not checked yet:** any City render, the swap in a slow approach, night on either form, draws and programs in City, the strip-off scan, and a phone.
