# The highway re-deal: on hold

Branch `samsolomon/highway-redeal-slices`, for #1638. **On hold.** The next traffic design may not deal cars at all, which would remove this step. Nothing here changes what is drawn.

## What it does

When an area board loads, High's highway layer picks again which of its own cars stay beside the ones that carry on into the strip (`balance` in `web/src/city/tiles/freeway-traffic.ts`). Release 98 weighs every car against every other, so the time grows with the square of the cars.

- Cars on one lane that come out at the same hours weigh the same. Each such group is weighed once.
- City works the deal out before it builds the layer, and ends the frame after each 3 ms of it (`ConnectorTraffic.dealSteps`, `HIGHWAY_DEAL`). The constructor picks the result up. If the cars or lanes differ, it works the deal out again at once.
- `freeway-balance.test.ts` holds it to release 98's cars, in the same order, at today's density, 4x, 10x and 20x (the last three with rush hour), on three sets of boards. `freeway-balance-reference.ts` is release 98's step, for that test only.

## A quirk kept on purpose

On its first round the old step counts any lane it has not looked at yet as worth nothing. When the cars already fit under the cap, that can end the round before any car is weighed. The new step does the same, because the order was "same cars, same order". It may be worth a look if the step stays.

## Not done

- Cost of each slice and the before and after browser profile.
- The draw ledger in both sun states, and the worst frame at a board's load.
- The revert proof, `pnpm review` and `pnpm test:perf`.
