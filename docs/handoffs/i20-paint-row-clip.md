# I-20 at the row clip · #1143

I-20 worker · `samsolomon/i20-paint-row-clip` · code de4452cbe on f2221b8e8. Draft for coordinator and visual review.

[Day](../log/2026-12-19-i20-row-clip-day.jpg) · [Night](../log/2026-12-19-i20-row-clip-night.jpg) · `1795,1170,-90,53,430`. Inspect the remaining transition from concrete to grass in the median separately. The distant row uses a softer texture.

The frozen I-20 graph and version 5 owners are checked in. Regenerate with `python3 pipeline/prototypes/connector-footprint/add-i20-ways.py` and `pnpm data:owners` if changing inputs. Release with `pnpm data:bake` and `pnpm build`.

71 focused tests, road lint, build and 34 perf entries passed. High east walk peaks 456/452 MiB. Review the 24 unverified joint warnings before hardening the section check. No ceilings changed.
