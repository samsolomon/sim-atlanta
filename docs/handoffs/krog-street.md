# Krog Street Market and tunnel

The Krog Street worker owns the model and validation. The City coordinator owns integration. The model and its review cameras are pushed on `krog-street` at `1467f4ebf`. The next action is the queued Studio capture comparing this revision with `62c9e660f`.

Both landmarks use the prepared S9 packet. The market follows OSM relation 5413435. The tunnel follows the 117.1 m straight segment beneath Hulsey Yard. It lies south of the Irwin Street rail junction, so the walls and pier lines follow the actual underpass. [Photographic references, estimates and four matched cameras](../landmarks/krog-street.md)

The entire local test command passed, including Rust, pipeline, web and Worker tests. The web suite passed 2,288 tests. Its unstaged-data placeholder was skipped because the data was present and its staged-data counterpart ran. The release build generated 253 share entries. A new integration test mounts S9 at both tiers and checks each traffic lane from portal to portal, samples the approach grades, raycasts the ceiling and checks the market platform against the carved ground.

The first Claude review found the tests bypassed section registration and requested a view of the rail deck. The mount test now uses City's registration. Grok found furniture below the sloping forecourt. The platform now uses a surveyed-grid estimate of −24.05 m in scene coordinates, with a terrain yield and stairs at the low end.

For this checkout the shared Studio data was copied in, the square-board staging script ran in default and Midtown modes, and the local bakes were regenerated. Deployment requires `pnpm data:bake`, rebuilding `web/dist` and redeploying the Worker assets. The existing row inputs suffice.
