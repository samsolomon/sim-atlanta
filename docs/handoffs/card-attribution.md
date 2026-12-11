# Controls card clear of the map credit (release 46)

On phones whose bottom safe-area inset is over 34 px, the controls card (#946) covered the
OpenStreetMap credit for its 4 s: the credit rises with the inset, but the card sat at a fixed
`bottom: 110px`. The card now rides the same inset, 8 px above the credit, and on short screens
clips below the place card. Deploy needs only a `web/dist` rebuild.

![Before and after, 48 px inset](../log/card-attribution/phone.jpg)

## Verified

Headless Chrome, City and 2D Map, day and night, at 390×844, 360×740, 360×520, 360×400 and
1440×900, plus emulated 34 px and 48 px bottom insets.

- Before: no overlap with a 0 or 34 px inset (8 px gap); 6 px overlap at 48 px.
- After: 8 px gap in every phone case; no contact with the dock or place card.
- Rects at 0 and 34 px insets, and on desktop, are identical before and after: only larger insets move.
- Not captured: a selected train's open card. The new limit clips under it, which on a very short
  screen could leave only part of the controls.
- At 360×400 the card loses 2 px of bottom padding to the place-card limit.

No physical phone was used. If the overlap was seen on a device with a small or no inset, this
doesn't explain it: send the device and browser.

`pnpm test` and `pnpm build` pass; `web/src/ui/next/flash-credit.test.ts` guards the spacing.
