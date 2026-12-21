# Great Lawn orbs by daylight

2026-12-21 · R70 · Refs #1205. Integration owner is the Studio lead.
Baseline is main `9bad94ded` after #1211.

Both fixture shapes use the same frosted grey-white `#c5c8c6` by day,
approximately 0.57 linear luminance before scene lighting. The installed
molds have pale shells, with small cables visible on the grass.
[Daylight fixture reference](https://joeywallacephotography.com/wp-content/uploads/2020/07/Atlanta-Botanical-Garden-wedding-38.jpg)

The Great Lawn still submits 1,520 High or 550 Low triangles in one
deferred draw. The non-emissive day style and the night emitter switch
at the existing 0.5 threshold. The test covers the packed night palette
and enforces a 0.18 linear luminance floor for every daytime vertex.
Run `pnpm data:bake` and rebuild `web/dist` for the release fingerprint.

| Matched still | Tier and clock | Camera |
| --- | --- | --- |
| [Great Lawn and Formal Garden](../log/garden-orbs-day/day.jpg) | High, 2 p.m. | `1628,-3965,-65,39,350` |
| [Great Lawn at normal minimum orbit](../log/garden-orbs-day/orbit.jpg) | High, 2 p.m. | `1590,-3927,-116,55,150` |
| [Orbs and cone molds, close](../log/garden-orbs-day/close.jpg) | High, 10 p.m. | `1590,-3927,-70,64,75` |
| [Great Lawn and Formal Garden](../log/garden-orbs-day/formal.jpg) | High, 10 p.m. | `1628,-3965,-65,39,350` |
| [Great Lawn at normal minimum orbit](../log/garden-orbs-day/low.jpg) | Low, 2 p.m. | `1590,-3927,-116,55,150` |
| [Orbs and cone molds, close](../log/garden-orbs-day/close-day.jpg) | High, 2 p.m. | `1590,-3927,-70,64,75` |

The stills use 24 December 2026 EST with a paused clock. The 75 m
camera uses `&dev&mindist=20`. With post-processing off, both the 75 m
and 350 m night frames changed 0 of 1,296,000 pixels.

The Studio lead owns the final head, CI and merge checks. See the draft
PR for the paired performance readings and review verdict.
