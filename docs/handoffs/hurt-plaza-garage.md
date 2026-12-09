# Hurt Plaza Garage · 2026-12-08

Owner and integration contact: stale-skins worker. [PR #665](https://github.com/samsolomon/sim-atlanta/pull/665)

Model head `dd73e4a33` rebases the garage onto `7fdfe9931` and mounts it in the existing sliced downtown landmark batch after the Hurt Building. The original head is saved at `backup/hurt-plaza-garage-a2bd317e3`. Low keeps the garage mass, core and seven deck bands. High also draws the shopfronts, awning and illustrative ceiling fixtures.

The 2019 lidar gives a deck height of 21.9 m and an east core of about 28.3 m above the 316.1 m ground ring. The older map estimate was 30.6 m. The Street View front shows strong pale bands, dark slots, a red awning and white fixtures at the ramp. Edgewood Avenue shows the bands from the other end. The PR lacks a reliable night photo. Lighting, spandrel thickness, awning geometry and the core plan remain estimates. [Hurt Plaza, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.75440,-84.38800&heading=180&pitch=25&fov=100) · [Edgewood Avenue, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.75430,-84.38835&heading=110&pitch=18&fov=100)

The garage geometry tests and downtown batch-list test passed locally. Release CI passed its bake, test suite, type check and build. In the CI bakes, downtown landmark draws stayed at 18 by day and 22 by night. The garage added one merged mesh on Low and two on High. [Base CI](https://github.com/samsolomon/sim-atlanta/actions/runs/48210900491) · [PR CI](https://github.com/samsolomon/sim-atlanta/actions/runs/48224159987) The full local tests, bake and build are waiting for an untimed Studio window. The matched runtime draw and program counts, Low geometry change, and day and full-night stills remain pending.

Run **data:bake + rebuild**, then deploy `web/dist`. The transport bake fingerprint covers the City source. The coordinator owns integration and merge.

Next action is to validate default City at `cam=351,-16,150,55,330` at 11:30 and 23:30. [Historical day and night comparison](../log/ui/hurt-plaza-garage/compare.jpg)
