# Station night lighting

Refs #1534, #1228 and #1309. The station lighting pass uses the existing per-vertex night gains for the final strip road pin. Release packaging needs a web rebuild and the usual local transport bake to refresh its app fingerprint. The terrain, white-row and strip road inputs carry over.

At Lenox the plaza lamps were already mounted. The bright vertices had to fade to zero across each existing plaza triangle, which made the pool diagonals stand out. The wider falloff raises the gain between lamp posts, and the warm colour response carries into both entrance vaults, including the far forms. The underground platform still uses the station outline. At Lindbergh the shared rail batch already lit the exposed platforms. The concourse paving above the tracks and the entrance glazing now carry more warm light. Buckhead's platform peaks are lower, with broader shoulders and a warmer tint in both forms.

A paired geometry probe matched every index, position, normal and daylight colour byte across the Low and High resident ways and all eight station form and tier combinations.

## Reference photographs

- Buckhead shows the open platform masts and roof bays by day. The night long exposure locates the platform light, while tint and brightness are illustrative. [MARTA platform looking south](https://www.flickr.com/photos/198398620@N04/53027174812/) · [MARTA under the vault](https://www.flickr.com/photos/198398620@N04/53027763021/) · [Steven Steinman at night](https://www.stevesteinmanfineart.com/buckhead-marta-station)
- Lenox shows twin-head plaza lamps and a curved entrance canopy. The MARTA rehabilitation photo shows entrance light during construction. The plaza pools and the night appearance of the opposite entrance are estimates. [Plaza](https://commons.wikimedia.org/wiki/File:Marta_lenox.jpg) · [Street entrance](https://www.flickr.com/photos/nabobswims/16595316244) · [MARTA rehabilitation update, page 9](https://itsmarta.com/uploadedFiles/More/About_MARTA/Station%20Rehabilitation%20-%20RAC%20Program%20Update%20-%20EJL-%20REV4%20-%201-30-25%20%282%29.pdf#page=9)
- Lindbergh shows the open platforms and the folded-roof concourse. The night exterior shows illuminated glazing and reflected light on the open platforms. Light strength and falloff are estimates. [Day platform](https://commons.wikimedia.org/wiki/File:Northbound_MARTA_Gold_Rail_Line_Train_Arrives_at_Lindbergh_Center_Transit_Station.jpg) · [Night exterior](https://commons.wikimedia.org/wiki/File:Lindbergh_Center_at_night.jpg)

## First pass verification

Studio report `stations-1534/index.html` holds 32 matched Low and High pairs with full stills, native-size crops and camera JSON. The controls pin 29 December at 14:01 and 22:01. Lenox’s two hall vaults read warm at night. At the 940 m Lenox swap the far form shows three or five warm fixtures above the coarse plaza top, and the detailed pavement pools drop away. The hall vaults remain lit. The Lindbergh concourse crop shows the warm lower glazing beside the blue and green bands.

The pinned camera builds compared `29809b096` with `ce2342bdd`. All 44 focused City tests, eight station-study tests, the type check and the transport bake passed. The nine staged Brookwood, S1 and R16 ground inputs matched byte for byte. Both West runs measured the same peaks.

| Tier | Programs | Selection triangles | Frame triangles | Draws |
| --- | ---: | ---: | ---: | ---: |
| Low | 83 / 83 | 1,487,149 | 1,414,453 | 208 |
| High | 98 / 98 | 2,533,977 | 2,461,281 | 218 |

Station owner `stations-1534` hands off draft PR #1567 for the coordinator’s R88 integration check. The branch combines cleanly with the R87 main head in a merge-tree check.

## Amber revision

The revised City app is `94f314047`. Studio report `stations-1534/amber-review.html` pairs all six requested night views on Low and High against the prior draft. The gallery includes the full stills. Lenox’s pools use an amber response calibrated against the lamp in the same view, and the northeast vault retains its blue glass. For example, the Low Lenox paving patch changed from RGB 178, 160, 110 to 162, 112, 89 beside the street pool at 217, 154, 101.

Ten dimmer pools now sit beneath Lindbergh’s upper-deck lamps, and its platform pools use the same amber. Deck subdivisions replaced covered mast and support caps inside the existing rail draw. Buckhead’s first Low pass was deliberately subtle after the earlier warm platform pass. Low has coarser longitudinal cuts and constant edge gain. High samples the falloff on each edge segment, and both tiers now use the amber response.

| Tier | Programs | Peak selection triangles | Peak frame triangles | Peak draws |
| --- | ---: | ---: | ---: | ---: |
| Low | 83 / 83 | 1,487,145 | 1,414,449 | 208 |
| High | 98 / 98 | 2,533,977 | 2,461,281 | 218 |

The revised pinned suite passed 44 City tests and eight station-study tests. Type checking, the app build and the transport bake passed.

## Distance swap verification

Studio report `stations-1534/swap-review.html` has six matched before-and-after pairs for Lenox at 400 and 1,100 m and Lindbergh at 200 m. Both Lenox vaults read blue. Lindbergh’s glass reads blue-cyan with a distinct green band, while the concourse pools read warm amber.

At 1,100 m the prior far form lost the amber paving and showed small pale lamp faces. The same three Low or five High faces now draw amber pools over the coarse plaza top. The far pools are more angular than the close pools, and both tiers retain amber across the swap. The far geometry retains its triangle count.

### Distance-swap review follow-up

The packed far-pool RGB assertions fail on both tiers when the negative-gain guard is removed. The Lab station study still shows cool Lenox near pools. City applies the amber paving response when packing the near station, and the Lab study keeps its existing preview response.

Studio reports `stations-1534/far-depth` and `stations-1534/far-depth-framed` hold six frames per tier at the review pose. The stock camera clips Lenox above the viewport. A diagnostic projection shift placed the plaza in frame at the same camera position and depth. The plaza pools are indistinguishable in the distant scene on both tiers, so these frames cannot confirm or rule out z-fighting.
