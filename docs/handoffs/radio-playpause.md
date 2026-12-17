# Radio play/pause in the dock (2026-12-17)

- The player popover's play/pause moved into the dock: station art · play/pause · skip. It is the
  only radio play/pause. The art button still only opens and closes the player, never starts sound.
- The player focuses the current station preset when it opens (Tab off its end lands on play/pause),
  and dock play/skip no longer close it.
- Open for Sam: 40 px-wide buttons under 390 px (current) vs 44 px with skip only in the player.
- Fit: under 390 px dock buttons are 40 px wide (44 px tall); under 360 px skip leaves the dock (it
  was 350 px) and stays in the player. At 601-621 px the search field shrinks.
- Checked in headless Chrome at 320-760 px and 1440 px: no overflow, no track request before a tap,
  Tab goes art → play/pause, Space and Enter each toggle once. Not tried on a real phone.
- Release: web-only change; needs a `web/dist` rebuild and redeploy (no data or worker code change).
- Stills: `docs/log/radio-playpause/` (the city behind differs between shots; the opening view and
  track are random).
