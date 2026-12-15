# Connector bridges: abutments at cam 407,-1422

Branch `connector-bridges`, rebased onto current main. Source view:
`?view=city&cam=407,-1422,68,56,657`. The coordinator owns the merge. Not a release 50 blocker.

## Scope

The job had three faults. The rail bridge's single pier and thin deck went to another worker.
This branch fixes the triangular wedges under the diagonal overpass (Ted Turner Drive). The
pale ragged edges and the dark shards go to another model; the findings are below.

## Abutments (fixed here)

The wedges were the side walls of the generated approach fill
(`web/src/terrain/bridge-approaches.ts`). A surveyed deck ends where the ground is still near
freeway level, up to 14 m below, and nothing was drawn across that end.

Surveyed street and junction deck ends more than 3 m over the ground now get a concrete face
under the deck with pilasters, pale side walls, and a coping. A lane running under the
approach keeps its opening, and the coping stops where a street joins across the edge (Capitol
Avenue). Correction (December 14): the two openings this left, at MLK near 563,597 and
Piedmont near 887,-870, were wrong. Both ramps arrive on the approach, not under it
([mlk-link-ramp](mlk-link-ramp.md)).

17 ends change: Ted Turner Drive, Peachtree Street, Ralph McGill Boulevard, Piedmont Avenue,
Courtland Street, Baker Street, Decatur Street and Martin Luther King Jr. Drive (two each),
and Capitol Avenue (one, over I-20). Not changed: 17th Street (it has its own end faces),
Jackson Street (under 3 m), inferred landings (Ellis Street), motorway link ramps, and West
Peachtree and Civic Center, which have no generated approach end.

Reference: Street View from the Connector under Ted Turner Drive shows full-height concrete
walls with pilasters under a steel plate girder deck
([southeast of the bridge, looking northwest](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.766654,-84.388062&heading=310&pitch=5&fov=100),
[northwest, looking southeast](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.767363,-84.388398&heading=155&pitch=5&fov=90)).
Those photos are daytime; I found no night photo. Wall tones, pilaster spacing and width, and
the coping size are estimates. The other bridges were not photographed one by one, so their
walls follow this one.

Stills (November 20, 2026 ET): [High](../log/connector-bridges/camera-high.jpg),
[Low](../log/connector-bridges/camera-low.jpg), day and night at the reported camera;
[Ted Turner close](../log/connector-bridges/turner.jpg);
[other ends 1](../log/connector-bridges/sites-1.jpg),
[2](../log/connector-bridges/sites-2.jpg). The "before" frames off the reported camera come
from this code with `ABUTMENT_DROP_M` raised to 999, which draws the old geometry.

The two openings, since closed: [under the deck](../log/connector-bridges/lane-openings.jpg).
City's orbit does not show them, so these use a dev camera. A dark slab hangs through the MLK
opening. It is not in the approach geometry, the only geometry this branch changes: rays down
its length, against all four portal sources on head and main, hit no approach triangle there
(higher up they pass through it to the new face behind). No main-side picture was taken, and
which mesh it belongs to is not established.

Deploy: `pnpm data:bake` and a rebuild. No `pnpm data`.

## Crossing gate (439abf84)

Run December 14 on `c9e953b0e` and on main `b5d697833`. The face exports are byte-identical at
all three sites on both tiers, so this branch changes no result. 17th Street and North
Peachtree pass on both. The 439abf84 checker cannot evaluate Capitol on either, since the
Connector D repair replaced the street deck it reads with a lid; the re-baselined checker
(`samsolomon/crossing-check-lid`, `daaa6bbd`, `--expect repaired`) passes on both.
Two export fixes were needed: the probe's label filter matched "tree" inside "Street" and
"Peachtree", and two colors exported one unit off (`#55565d`, `#d9b256`), snapped back before
checking. The 17th Street and Capitol export bounds and camera poses are mine (the originals
were not found); the Peachtree bounds come from the checker's README. Capitol's result matches
the recorded Connector D result exactly. 17th and Peachtree pass, with lower-road clearance
figures that differ from the November reference on main and head alike.

## For the other model (not fixed)

**Pale ragged edges along the Connector.** The painted ground map is straight in plan (checked
on a crop of the map canvas). The ground under the paint is not flat: along the northbound
outer edge, from (275.6, -1519.6) toward (264, -1556), sampled `terrainAt` goes about -32 m,
up to -28 m and back to -31.6 m. The painted pavement climbs the toe of the bank, so the pale
edge stripe saw-tooths on the 5 m grid. Raycasts on the band hit ground triangles with normal
y 0.56 to 0.84 carrying paint `#aaa8a6` / `#a1a09f`. Not established: which grade or owner
should cover this stretch.

**Shards near the rail bridge's east end.** They render as dark ink ticks, not white, around a
ground bump near (374, -1365): a ray there hits ground at y -23.8 and again at -27.9. It is
the board mesh, not a bridge mesh. Live release 49 shows the same. Not established: whether
the bump is raw DEM or left by a carve.
