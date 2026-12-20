# F-150 Model Lab handoff

The remodel is in `samsolomon/f150-remodel` for Sam’s Lab review. The front, side and rear comparisons and measurements are in [the pickup study](../road-pickup.md). The XLT SuperCrew and XL Regular Cab both fit the 1,178-triangle City pickup target and use the existing shader.

After Lab sign-off, the traffic integration owner can draw the standalone Regular Cab in a second instance batch for roughly one quarter of pickup slots. Use `roadPickupLength(trim)` for per-body spacing and headlight origin. The existing `alt` mode carries two colourways on the original SuperCrew shell in `road-pickup-legacy.ts`. The traffic swap and City budget runs belong to that follow-up.
