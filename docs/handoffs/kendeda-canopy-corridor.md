# Kendeda Canopy Walk · #1122

The dispatch owner is `kendeda-canopy` on `samsolomon/kendeda-canopy-corridor`.
The two rows share the surveyed alignment for crown, trunk and lamp clearance.
The Garden notes include the photo sources, model dimensions and four matched
before and after stills. [Landmark notes](../landmarks/atlanta-botanical-garden.md#kendeda-canopy-walk-and-storza-woods)

The corridor regression runs on High and Low with rendered trees and lamps in
summer and winter. The two rows' vegetation and lamp triangle counts were
counted directly from the scene instances, before and after.

| Tier | In leaf | January |
| --- | ---: | ---: |
| High | 506,400 → 505,876 | 524,844 → 524,324 |
| Low | 139,776 → 139,516 | 221,836 → 221,620 |

All six sampled seasonal dates had fewer triangles at both tiers. Available
instance capacity also drops with the removed trees. A timed run was unnecessary.
Review and CI are the merge gates. Release packaging regenerates the downtown
street bake for the new source fingerprint.
