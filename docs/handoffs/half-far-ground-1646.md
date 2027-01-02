# High ground camera trial · #1646

The strip owner paused this R100 experiment at 804e8475d for R99 release checks. Only High strip camera builds with `?halfFarGround=1` and sliced loading opt in. Refresh bakes with `pnpm data:bake` before rebuilding and deploying.

TypeScript passed and focused tests passed (681 passed, 14 skipped). An exploratory desktop run at the A16 viewport reached 186.19 MiB across 13 ground maps at R16. The three mounted Midtown maps recovered within 365 ms and Station within 217 ms on return. R16 itself had to remount, so this does not clear the return gate.

Resume the freshly baked desktop comparison against the 454.99 MiB switch-off control. Separate board arrival from resize, check worst pan and upload frames, summer, dusk, night, seams, motion clip and Low. Keep disabled pending review of those results.
