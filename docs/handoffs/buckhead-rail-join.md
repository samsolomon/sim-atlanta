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

Use the North Line sweep colours. Keep sleepers clear of the cut. The far ribbon has only the ballast top at this join. The station, train and Follow height is `p.head`. Local y already includes the −323.8 m datum shift.

Check values only, in Five Points x and NAVD88 bed metres. Gold west and east are (2875.15896, 284.99) and (2880.26540, 284.99). Red west and east are approximately (2958.61936, 281.94028) and (2964.51705, 281.93613). Generate from the fixture at full precision.
