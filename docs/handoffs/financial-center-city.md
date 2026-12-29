# Atlanta Financial Center in the City strip · 28 December 2026 · Refs #1244, #1309

Branch `samsolomon/afc-strip`, on main with the Lenox landmark kit. Strip only, so visitors see no change.

**What it is.** The approved model on the strip: three towers, two bridges, the lid over GA 400 and the Red Line, and its four openings. The building moved from the road lab to `web/src/models/landmarks/financial-center/`. The lab still uses it, with its own rails and test train. City leaves both out, and its North Line track ends at z −8,040 for now, so no rails run through the openings (z about −10,320) yet.

**Price per view**

| Form | Low triangles | High triangles | Draws | Bytes, CPU and GPU (Low / High) |
|---|---:|---:|---:|---:|
| Near, inside 1,500 m, gone past 1,800 m | 3,193 | 3,743 | 1 | 543 KB / 636 KB |
| Far | 103 | 103 | 1 | 19 KB |

Only one form draws. An earlier far form was priced at 410 triangles.

**Far form.** It leaves out the East Tower's lower shoulders, so the roof is 6 m too high there, and the lid's ends are straight. It opens for both roads and both Red Line tracks at each end, where each lane meets the straight wall. The openings, [before and after](../log/financial-center-city/far-form.jpg); that sheet's night towers are now lit, as below.

**Kit change.** `StripForm.glow` gives each lit vertex its own night colour. Models without it keep the shared one, so Lenox Square and Phipps Plaza look the same as before. By day a lit pane has the wall's colour and pattern.

**Needs bake 1** (29 December), which has the five skipped shells, the lid and the level court. On any older strip the old shells draw through the model. The skip list and the baked building count are in this branch.

**Estimated:** see [the model's own notes](../log/afc-tower-detail/README.md). The night brightness (22 times each lamp's own colour) and both distances are new estimates.

**Checked in City on bake 1:** [both tunnel mouths, the west side and the court, day and night](../log/financial-center-city/city.jpg), and the swap at 1,400, 1,700 and 2,000 m, both tiers, as stills. Strip-off scan: 0 leaks.

**Lit windows (29 December).** The coordinator wanted the towers about as lit as their neighbours. [Before and after, both tiers, near and far](../log/financial-center-city/lit-windows.jpg). [In rain at night](../log/financial-center-city/rain-night.jpg). After dark both forms draw with a second copy of the strip buildings' material. It shares their program, and rain does not darken it, as with City's other landmarks. It lights office windows on the glass in the wall's own colour. By day the towers keep their own material. The panes, lobby and tunnel lamps from the model stay on top.

| Bright share of a wall | Before | After | A neighbour |
|---|---:|---:|---:|
| Low, 420 m | 2% | 12% | 17% |
| High, 420 m | 5% | 15% | 17% |
| Both, 1,900 m from the north | 0% | 12 to 22% | 29% |
| Both, 1,900 m from the west | 0% | 15 to 16% | 19% |

No new draw, program or triangle. Two small attributes add about 38 KB on Low and 45 KB on High to the near form, and 1 KB far, so the reservations rise by 30 KB near and 1 KB far. The mullion pattern leaves the walls when the lights first come on at dusk. Which windows are lit is illustrative.

**Not checked yet:** the swap in a slow approach, draws and programs in City, and a phone.

**Known limit:** City cannot tell a strip baked before the five shells were skipped, and would draw the model over them. A pin does not record which shells were left out. Use bake 1 or later.
