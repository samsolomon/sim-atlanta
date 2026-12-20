# Freeway median · #1173

The median had been tied to Connector compass labels. East of Boulevard, both facing I-20 ways used the same label because their small north–south changes had the same sign. World-space pairing uses the actual directed edges and clips the resulting faces per board.

- Grant Park camera `?view=city&cam=2169,1169,-90,57,440`. Day and night comparisons are in [the build log renders](../log/2026-12-20-freeway-median/).
- Run `pnpm data:bake` and `pnpm build` when packaging. The divider is part of the transport structure bake.
- The independent mesh lint is `medianGapM`. The regression test removes concrete from one side of a synthetic area boundary through the live I-20 source ribbons and checks that the missing interval is reported.
- The Grant Park-area rows read 0 m on both tiers. Sweet Auburn is ratcheted at 4.72 m at two deck approaches, near (1086, 218) and (1165, 84). The other full-board areas ratchet at zero.
