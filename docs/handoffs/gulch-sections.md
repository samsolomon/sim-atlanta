# Gulch street sections · #1061 · PR 1

Owner is the Gulch district worker on `samsolomon/gulch-sections`. This is a topology audit. Only the Vitest file imports the section register in `web/scripts/gulch-sections.ts`. The register sits outside the site and both bake fingerprints. No change to geometry, slab, budgets or release assets.

The audit locates 15 directed street sections at seven junctions. A walk may appear against two sections where it spans a corner. These are candidates for interval matching, never permission to remove a whole walk. A `via` point joins a mapped bridge and its surface approach. Rerun the audit on a source refresh before accepting changed pins.

- Keep Centennial above Mitchell ([NBI 12103590](https://services.arcgis.com/xOi1kZaI0eWDREZv/ArcGIS/rest/services/NTAD_National_Bridge_Inventory/FeatureServer/0/query?where=STRUCTURE_NUMBER_008%3D%27000000012103590%27&outFields=*&f=pjson)), Elliott and Mangum below the approaches, and all six garage links at their existing levels.
- The [2018 lidar](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) observations come from the 5 m grid in `pipeline/scripts/lost_deck.py`. The arena drive uses the existing slab tie. The [rebuilt Ted Turner junction](https://georgia.apwa.org/wp-content/uploads/sites/17/2023/07/Spring-Street-Bridge-Phase-2-Project-of-The-Year.pdf) uses an inferred 322.4 m from adjacent cells, since the scan predates reopening.
- Hold the [unnamed extension south of Centennial](https://www.openstreetmap.org/way/586620630), [garage landing](https://www.openstreetmap.org/way/1047000858) and [Ted Turner spur](https://www.openstreetmap.org/way/1280097288). Keep the separate Nelson and stadium pedestrian approaches. #1060 stays on its own branch.

Run `pnpm --filter web exec vitest run src/terrain/gulch-sections.test.ts` with staged downtown data. PR 2 needs a separate go, matched day and 22:00 comparisons on both tiers and measured Low heap reported before PR 3.
