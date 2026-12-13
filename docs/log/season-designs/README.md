# Season designs: pick before anything ships

Design round, 13 December. Nothing here is applied, and no PR is open. Every scene picture is a real City frame
from the branch `design/season-looks`, at High, 14:00, from the same pose, clock and warm-up.
**main** is what `origin/main` draws on the same date.

![Index of every sheet](index.jpg)

## How to open a variant

Run `pnpm dev` on this branch, then open:

```
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=<DATE>&cam=<CAM>&seasonlook=<LOOK>
```

| Camera | `cam=` | Source |
|---|---|---|
| Brookwood Hills | `127,-5452,176,48,640` | `share-cameras.json` "Brookwood Hills" |
| Brookwood, close (tree sheet only) | `127,-5452,176,48,230` | same spot, nearer |
| Piedmont meadow | `1880,-3285,-70,48,400` plus `&east=1` | new pose |
| Downtown | `150,-300,-25,54,900` | `share-cameras.json` "Downtown" |

| Season | `t=` (date rendered) |
|---|---|
| Winter | `2027-01-15T14:00:00-05:00` |
| Spring | `2027-04-03T14:00:00-04:00` |
| Summer | `2027-07-14T14:00:00-04:00` |
| Autumn | `2026-11-08T14:00:00-05:00` |

- **The park view needs three steps.** It is behind `?east=1`, not on the public board yet, and its rows
  load only when the camera visits them. Open the park URL, then run these in the browser console, waiting a
  few seconds after each: `__setView(-70,50,400,1880,-3210)`, `__setView(-70,50,400,1880,-3390)`,
  `__setView(-70,48,400,1880,-3285)`.
- Without `seasonlook=` this branch draws what main draws: every change is behind one of its keys. With
  film grain off, 0.15% to 0.47% of pixels differed from main by more than 8 levels (Brookwood Hills and
  Downtown, winter and summer), against 0.14% to 0.44% between two runs of main.
- Production builds ignore the parameter. The built bundle does not contain the word `seasonlook`. The
  unused variant constants are still in it, and the pick would replace them.
- A few things in the park frames are on main too and are not part of this: the dotted seam across the
  meadow and the painted tree dots near the lower left.

## Winter

### 1. Lawns

![Lawn variants](winter-lawn.jpg)

| | One line | `seasonlook=` |
|---|---|---|
| A | Muted: a little greyer and drier than summer | `lawn.a` |
| B | Straw: tan-olive (the `winter/dormant-lawns` work) | `lawn.b` |
| C | Deep tan: the strongest contrast with summer | `lawn.c` |

**Cost, all three:** no extra triangles or shader programs (measured: 96 programs High, 81 Low, same as
main). Shipping needs `pnpm data:bake` and a rebuild, because the terrain module changes. Low can afford it.

The Meadow, pitches, golf and the Active Oval fields only mute in every variant, so in the park frame the
difference is mostly around the meadow. A few landmark lawns built as their own geometry stay green. C is
loud for a ground that should stay calm and low-contrast. I would pick B.

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
A
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.a
B
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b
C
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.c
```

### 2. Bare trees

![Bare tree variants](winter-trees.jpg)

All three have thicker, lighter grey-brown limbs with a warm brown outline. The usual black ink swallowed
the thin limbs, which is why a colour change alone did nothing. These sheets use lawn B.

| | One line | `seasonlook=` | Triangles, High / Low | Programs, High / Low |
|---|---|---|---|---|
| main | Thin dark limbs | none | 4.12M / 1.98M | 96 / 81 |
| A | Bolder limbs only | `lawn.b,trees.a` | +0 / +0 | +1 / +1 |
| B | Limbs plus three pale twig clumps | `lawn.b,trees.b` | +0.29M / +0.11M | +1 / +1 |
| C | Limbs plus a see-through crown | `lawn.b,trees.c` | +0.14M / +0.06M | +2 / +2 |

All measured at Brookwood Hills. No bake. JS heap and buffers on Low matched main for B and C
(112 MB and 242 MB at this pose).

- **All three add a pass:** the brown outline turns on the ink's foliage mask, which draws the limbs a
  second time (the +1 program, and five more draw calls). Triangle totals include it. Frame time was not
  measured on either tier.
- **Low:** A is the cheapest. B's heap matched main here. C reaches 83 of the 86-program budget (98 of 100 on High).
- B reads as boulders close up. C keeps the winter silhouette best at middle distance.

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
A
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,trees.a
B
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,trees.b
C
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,trees.c
```

### 3. Evergreen share

![Evergreen share](winter-evergreen.jpg)

Today each generic tree draws a kind from a seed set by its position: 18% pine and 8% magnolia, so
nominally 26% evergreen. That is the rule, not a count of drawn trees. Trees that a named species or a model
replaces shift the real share a little.

| Source | Loblolly and other pines | Southern magnolia |
|---|---|---|
| Sim Atlanta today (nominal) | 18% | 8% |
| USFS i-Tree Eco, Atlanta, July 2016 report | loblolly 18.0% | 2.1% |
| Georgia Tech campus inventory | loblolly 7.4, slash 3.1, Virginia 2.1 | 3.3% |

Figures and how they were read: [tree-species sources](../../tree-species.md#sources). These are the named
species in each source's top list, so smaller evergreens are not counted. No live oak is drawn, and
neither top list includes one. The i-Tree study has 443 plots
([project page](https://urbanforestrysouth.org/resources/library/2014-2015-atlanta-i-tree-eco-project-results),
which dates them 2014 to 2015; `tree-species.md` says 2013). I took its figures from that file and did not
reread the report.

| | One line | `seasonlook=` |
|---|---|---|
| A | As today, nominally 26% evergreen | `lawn.b,trees.a,ever.a` |
| B | Magnolia 3%, nominally 21% evergreen | `lawn.b,trees.a,ever.b` |

**Cost of B:** about +0.04M triangles High and +0.03M Low (measured). No bake, no program.

The pines already match. Magnolia is two to four times the inventories, so B is closer to the sources.
The visible difference is small.

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
A
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,trees.a,ever.a
B
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,trees.a,ever.b
```

### 4. Winter light

![Winter light](winter-light.jpg)

The sun stays where it really is. Only the colour and strength of the light change.

| | One line | `seasonlook=` |
|---|---|---|
| A | As today | `lawn.b,trees.a,light.a` |
| B | A little cooler and flatter | `lawn.b,trees.a,light.b` |
| C | Cooler again | `lawn.b,trees.a,light.c` |

**Cost:** none (light colours only). The dev variant cools any date, so a shipped version would be limited
to December through February.

**References** (links only, no photos are committed):
[Lake Clara Meer, 15 December 2012](https://commons.wikimedia.org/wiki/File:Atlanta_Skyline_-_enilykS_atnaltA.jpg) (bare grey-brown crowns),
[Buckhead, 26 February 2010](https://commons.wikimedia.org/wiki/File:Atlanta_24-27_Feb_2010_(4399677164).jpg) (low winter light),
[UGA Extension, readying warm-season lawns for winter](https://site.extension.uga.edu/forsyth/fall-chores-to-ready-warm-season-lawns-for-winter)
(the lawn dates themselves are estimates).

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
A
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,trees.a,light.a
B
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,trees.a,light.b
C
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-01-15T14:00:00-05:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,trees.a,light.c
```

## Spring

### 5. Bloom density

![Bloom density](spring-bloom.jpg)

| | One line | `seasonlook=` | Extra triangles, High |
|---|---|---|---|
| A | Sparse: about 7% of broadleaves flower | `lawn.b,bloom.a,colour.b` | +0.02M |
| B | Medium: about 18% | `lawn.b,bloom.b,colour.b` | +0.04M |
| C | Full: about 34% | `lawn.b,bloom.c,colour.b` | +0.08M |

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
A
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-04-03T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,bloom.a,colour.b
B
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-04-03T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,bloom.b,colour.b
C
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-04-03T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,bloom.c,colour.b
```

### 6. Bloom colour

![Bloom colour](spring-colour.jpg)

| | One line | `seasonlook=` |
|---|---|---|
| A | White-led, like dogwood | `lawn.b,bloom.b,colour.a` |
| B | Mixed white and pink | `lawn.b,bloom.b,colour.b` |
| C | Pink-led | `lawn.b,bloom.b,colour.c` |

All spring variants also have a fresh light-green canopy, lawns greening and low azalea clumps.

**Cost:** no shader program and no bake. Low takes C with +0.02M triangles (measured), and JS heap and
buffers matched main at this pose (112 MB and 244 MB).

**What is real here:** the canopy data has heights and crown sizes but no species, so which tree flowers,
and in what colour, is **illustrative scatter**. The variants suggest dogwood, pear, cherry and azalea by
colour, and do not claim where any of them grow. Flowering dates are not modelled per species.

**References:**
[Piedmont Park, 6 April 2008](https://commons.wikimedia.org/wiki/File:Piedmont_Park_in_the_Spring.jpg),
[Dogwood Festival, 8 April 2017](https://commons.wikimedia.org/wiki/File:Yo-Yo_swing_tower_at_the_Dogwood_Festival_in_Piedmont_Park,_Atlanta.jpg).

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
A
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-04-03T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,bloom.b,colour.a
B
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-04-03T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,bloom.b,colour.b
C
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-04-03T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=lawn.b,bloom.b,colour.c
```

## Summer

### 7. Canopy depth

![Canopy depth](summer-canopy.jpg)

| | One line | `seasonlook=` |
|---|---|---|
| A | As today | `canopy.a` |
| B | Deeper greens with more light and shade | `canopy.b` |
| C | B with fuller crowns | `canopy.c` |

**Cost, all three:** no extra triangles or programs (measured). No bake. Low can afford them.

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
A
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-07-14T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=canopy.a
B
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-07-14T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=canopy.b
C
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-07-14T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=canopy.c
```

### 8. Haze

![Haze](summer-haze.jpg)

| | One line | `seasonlook=` |
|---|---|---|
| A | Clear | `canopy.b,haze.a` |
| B | Light warm haze | `canopy.b,haze.b` |
| C | Heavy warm haze | `canopy.b,haze.c` |

**Cost, all three:** no extra triangles or programs (measured). No bake. Low can afford them.

**Honesty:** haze only changes the grade (distance fade, sky colour and sun tint). The weather state and
the weather card are untouched. C is close to how the Fog weather looks, so a viewer could take it as a
weather claim. B is the safer pick.

**References:**
[Piedmont Active Oval, 11 June 2017](https://commons.wikimedia.org/wiki/File:Piedmont_Park%27s_Active_Oval_under_a_threatening_summer_sky.jpg),
[Midtown from Piedmont Park, June 2012](https://commons.wikimedia.org/wiki/File:Atlanta_Skyline_-_Piedmont_Park.png).
I found no good Atlanta photo of summer haze, so the haze amounts are my estimate.

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
A
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-07-14T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=canopy.b,haze.a
B
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-07-14T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=canopy.b,haze.b
C
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2027-07-14T14:00:00-04:00&cam=127,-5452,176,48,640&seasonlook=canopy.b,haze.c
```

## Autumn (control)

![Autumn as it is today](autumn-control.jpg)

Today's look, with no variants.
**References:**
[Clara Meer gazebo, 25 November 2019](https://commons.wikimedia.org/wiki/File:Piedmont_Park%27s_Lake_Clara_Meer_gazebo_in_fall_colors.jpg),
[Clara Meer, 20 November 2019](https://commons.wikimedia.org/wiki/File:Lake_Clara_Meer_fall_scene_with_Gazebo_and_Bank_of_America_Plaza.jpg).

Brookwood Hills URLs. For another camera, swap `cam=` from the table above (the park also needs `&east=1` and its three steps).

```
today
http://localhost:5173/?view=city&q=high&clean&dev&speed=0&t=2026-11-08T14:00:00-05:00&cam=127,-5452,176,48,640
```

## A season row under the weather row

These are mocks: the row is injected into the real panel and does nothing yet. No season gets a label on
the scene itself.

![Desktop](toggle-desktop.jpg)

![Phone](toggle-phone.jpg)

| | How it differs |
|---|---|
| A | The same five-button row as Weather. Simplest, and always visible |
| B | A plus a note that a chosen season is a preview and does not move the clock or the trains |
| C | One line that names what Auto is showing, with a menu. Shortest on a phone, one more tap |

I would pick A, with B's note shown only while a season other than Auto is chosen.

## What has not been done

- `pnpm test:perf` budgets and the 29-camera stills wait for the pick.
- Low heap was read at the Brookwood pose only, not on the east walk where release 49 peaked at 351 MB
  against its limit.
- The variants are dev-only sketches. A picked one still needs its date rules, tests and, for the bare-tree
  outline, cleanup when an area unloads.
