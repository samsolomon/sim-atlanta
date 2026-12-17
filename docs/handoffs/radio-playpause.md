# Radio play/pause in the dock (2026-12-17)

- The player popover's play/pause moved into the dock: station art · play/pause · skip. It is the
  only radio play/pause. The art button still only opens and closes the player, never starts sound.
- The player focuses the current station preset when it opens (Tab off its end lands on play/pause),
  and dock play/skip no longer close it.
- Sam's decision: under 480 px skip is only in the player, and the dock shows art · play/pause.
  From 480 px the dock keeps all three.
- Widths, measured every pixel from 320 to 600 in headless Chrome: dock buttons are 40 × 44 px up
  to 350 px and 44 × 44 px from 351 px. No overflow. The Map and Models labels keep at least
  3.47 px to their pill edge (the minimum, at 320 px).
- Tests: `web/tests/radio-dock.test.ts` (browser; CI skips that folder). Both fail with the hide
  rule removed; the keyboard one fails with the player's Tab handler removed.
- Not tried on a real phone.
- Release: web-only change; needs a `web/dist` rebuild and redeploy (no data or worker code change).
- Stills: `docs/log/radio-playpause/` (before is main). `player-desktop.jpg` is from the first
  round; this round did not change the desktop player.
