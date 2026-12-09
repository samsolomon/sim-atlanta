# Krog Street Market and tunnel

The Krog Street worker owns the model and validation. The City coordinator owns integration. The tested model and its review cameras are on `krog-street` at `71fbf81ba`. Four matched 150 m day/night pairs are complete. The production comparison uses main `3a5c552ae` and branch `43c686a25` built on that same base. The four still pairs were captured on `c5cbc727c`. The Krog model and its tests are byte-identical after rebasing.

Both landmarks use the prepared S9 packet. The market follows OSM relation 5413435. The tunnel follows the 117.1 m straight segment beneath Hulsey Yard. It lies south of the Irwin Street rail junction, so the walls and pier lines follow the actual underpass. [Photographic references, estimates and four matched cameras](../landmarks/krog-street.md)

The entire local test command passed on the rebased head, including Rust, pipeline, web and Worker tests. The web suite passed 2,302 tests in 436 files. Its unstaged-data placeholder was skipped because the data was present and its staged-data counterpart ran. The release build generated 253 share entries. A new integration test mounts S9 at both tiers and checks each traffic lane from portal to portal, samples the approach grades, raycasts the ceiling and checks the market platform against the carved ground.

Claude found the original tests bypassed section registration. The mount test now uses City’s registration. Its second review found no blocking defect and requested matched portal views plus a top-down check of the yard. Grok found furniture below the sloping forecourt. The platform now uses a DEM-based estimate of −24.05 m in scene coordinates, with a terrain yield and stairs at the low end. In round two Grok flagged the porch assertion and requested visual verification at DeKalb and the forecourt. Moving the test to the uphill edge made both tiers fail when the cut was removed (−23.924 m Low and −23.986 m High above the −24.05 m landing). Both passed with the cut restored.

For this checkout the shared Studio data was copied in, the square-board staging script ran in default and Midtown modes, and the local bakes were regenerated. Deployment requires `pnpm data:bake`, rebuilding `web/dist` and redeploying the Worker assets. The existing row inputs suffice.

## Review evidence

The 150 m day and full-night pairs show the [market approach](../log/krog-street/market-approach.jpg), [forecourt stairs and pendants](../log/krog-street/market-forecourt.jpg), [north portal and DeKalb approach](../log/krog-street/tunnel-north.jpg) and [south portal from Wylie](../log/krog-street/tunnel-south.jpg). The [before and after](../log/krog-street/before-after.jpg) compares the High night close views. The overhead check shows continuous terrain at the centre of Hulsey Yard at both tiers. The north approach has a continuous dark road surface and the uphill market corner clears the landing. Both reviewers’ requested camera checks are complete. No external photographs are in the repository.

## Production measurements

The default cameras use the four High budget entries at 1440 × 900 DPR 2. Close views use the saved market and north portal cameras, 384 × 692 DPR 1, identical pinned clocks and `bake=0`. Both close runs mounted S9. Measured Low geometry added was 0.0 MB at the market and 0.1 MB at the tunnel to the nearest tenth.

| Camera | Base → head geometry MB | Base → head draws | Base → head programs | Base → head triangles | Added triangles |
| --- | --- | --- | --- | --- | --- |
| High, Centennial | 208.4 → 208.4 | 193 → 193 | 99 → 99 | 3,787,644 → 3,787,644 | +0 |
| High night, Centennial | 208.4 → 208.4 | 222 → 222 | 99 → 99 | 3,797,421 → 3,797,421 | +0 |
| High board | 208.1 → 208.1 | 431 → 430 | 94 → 94 | 6,605,207 → 6,605,207 | +0 |
| High night board | 208.1 → 208.1 | 482 → 482 | 94 → 94 | 7,006,049 → 7,006,049 | +0 |

| Camera | Base → head geometry MB | Base → head draws | Base → head programs | Base → head triangles | Added triangles |
| --- | --- | --- | --- | --- | --- |
| Low day, market | 151.0 → 151.0 | 30 → 30 | 80 → 80 | 399,874 → 400,103 | +229 |
| Low day, tunnel | 149.0 → 149.1 | 28 → 27 | 80 → 80 | 318,392 → 318,445 | +53 |
| High night, market | 231.4 → 231.8 | 53 → 53 | 98 → 98 | 1,427,150 → 1,434,043 | +6,893 |
| High night, tunnel | 233.7 → 234.2 | 51 → 50 | 98 → 98 | 690,606 → 697,499 | +6,893 |

[PR 907](https://github.com/samsolomon/sim-atlanta/pull/907) is open for the City coordinator’s integration review. The full performance suite belongs to the combined batch.
