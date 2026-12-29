# Atlanta Financial Center in the City strip · 28 December 2026 · Refs #1244, #1309

Branch `samsolomon/afc-strip`, on main with the Lenox landmark kit. Strip only, so visitors see no change.

**What it is.** The approved model on the strip: three towers, two bridges, the lid over GA 400 and the Red Line, and its four openings. The building moved from the road lab to `web/src/models/landmarks/financial-center/`. The lab still uses it, with its own rails and test train. City draws the real track.

**Price per view**

| Form | Low triangles | High triangles | Draws | Bytes, CPU and GPU (Low / High) |
|---|---:|---:|---:|---:|
| Near, inside 1,500 m, gone past 1,800 m | 3,193 | 3,743 | 1 | 543 KB / 636 KB |
| Far | 103 | 103 | 1 | 18 KB |

Only one form draws. An earlier far form was priced at 410 triangles.

**Far form.** It leaves out the East Tower's lower shoulders, so the roof is 6 m too high there, and the lid's ends are straight. It opens for both roads and both Red Line tracks at each end, where each lane meets the straight wall. By night the glass keeps its own colour and adds the light the near form's lit panes give off on Low. [Before and after](../log/financial-center-city/far-form.jpg): the glow alone drew the towers solid black.

**Kit change.** `StripForm.glow` gives each lit vertex its own night colour. Models without it keep the shared one, so Lenox Square and Phipps Plaza look the same as before. By day a lit pane has the wall's colour and pattern.

**Needs bake 1** (29 December), which has the five skipped shells, the lid and the level court. On any older strip the old shells draw through the model. The skip list and the baked building count are in this branch.

**Estimated:** see [the model's own notes](../log/afc-tower-detail/README.md). The night brightness (22 times each lamp's own colour) and both distances are new estimates.

**Checked in City on bake 1:** [both tunnel mouths, the west side and the court, day and night](../log/financial-center-city/city.jpg), and the swap at 1,400, 1,700 and 2,000 m, both tiers, as stills. Strip-off scan: 0 leaks.

**Open:** at night the towers have far fewer lit windows than their neighbours, and none beyond 1,800 m. That is the approved model.

**Not checked yet:** the swap in a slow approach, draws and programs in City, and a phone.
