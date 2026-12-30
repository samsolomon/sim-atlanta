# Canterbury rail join · 29 December 2026

Refs #1309. All four tracks meet on **z = −9372 m**. The bores owner on `samsolomon/buckhead-bores` draws the common line and both branches south of the cut. North of it, `samsolomon/buckhead-red` draws Red and `samsolomon/buckhead-gold` draws Gold. Both sides emit the same boundary vertices. No end caps, duplicate spans or overlapping faces. Red continues the 1.45 m Canterbury girder across the cut.

Use [sweepRails](../../web/src/city/rail-sweep.ts) with gauge 1.435 m. For **both** ends of each join use `p` from `railSection(route, -9372)`, left west and right east. Insert the cut explicitly on Red. Override the sweep’s clipped endpoint tangent with the fixture tangent. Before rounding to GPU precision, every boundary vertex in local metres is

```ts
[p.x + offset / Math.abs(p.dz), p.bed + lift, -9372]
```

| Surface | Signed lateral offsets in metres | Lift above bed |
| --- | --- | --- |
| Ballast, near and far | −1.60, +1.60 | 0 |
| Near rail edges | −0.7625, −0.6725, +0.6725, +0.7625 | 0.07 |

At the cut, use the same offset rule for the Red decks. West runs from −3.00 to +2.85 m and east from −2.85 to +3.00 m, leaving 0.195 m between the inside edges. Parapets are 1.50 m high outside and 0.60 m west and 0.50 m east inside. The bores approach tapers the inside widths from 3.00 to 2.85 m between z −9290 and −9340. Taper them further north of the cut as the tracks converge. Holding 2.85 m would overlap by 0.112 m at z −9477.

Use the North Line sweep colours. Keep sleepers clear of the cut. The far ribbon has only the ballast top at this join. The station, train and Follow height is `p.head`. Local y already includes the −323.8 m datum shift.

Check values only, in Five Points x and NAVD88 bed metres. Gold west and east are (2875.15896, 284.99) and (2880.26540, 284.99). Red west and east are approximately (2958.61936, 281.94028) and (2964.51705, 281.93613). Generate from the fixture at full precision.
