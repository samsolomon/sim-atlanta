# Design audit: live R51 UI (2026-12-16)

Findings only, no code changed. Audited https://atlanta.solomon.io in headless Chrome at 1440×900
and 390×844 (touch emulation), plus one 844×390 landscape check, between 8:51 and 9:05 AM EST.
The live bundle matches the release 51 package built from `c7d9b42e`.

**How to read it.** **Measured** means a number, DOM text, computed style or a repeated input gave
the result. **By eye** means my judgement of a screenshot. "Source" notes come from this branch
(main at `7c549ddc2`). `web/src/main.ts` and `web/src/map/` are unchanged there since release 51.
The design-audit skill's CSS probe returned nothing on this app, so spacing, radius and token drift
were **not** measured; contrast, sizes and overflow were measured with my own checks.

## Fix first

### 1. Follow card calls the position both "Live" and "Inferred"
![](../log/design-audit-r51/01-follow-position-live.jpg)

- **Width:** 1440. **Measured** (card text).
- **Get there:** Map, click a live MARTA train, Follow in 3D. Seen on a train in a tunnel; by the
  source, the same "position Live" suffix is added to any followed live train.
- **Seen:** The Position row says "Placed between reports, about 40 s behind" with **Inferred**. The
  line below says "position **Live**".
- **Source:** `web/src/main.ts`, the follow status uses the train's `s.tier`; `web/src/map/card.ts`
  marks the same placed position `inferred`.
- **Direction:** Give the follow line the same tier as the Position row.

### 2. Timetable trains are blank white shapes on the Map
![](../log/design-audit-r51/02-timetable-trains-white.jpg)
![](../log/design-audit-r51/02b-phone-timetable.jpg)

- **Width:** both. **By eye**, confirmed on a 1× crop; likely cause read in source, not tested.
- **Get there:** `/?view=map&t=2026-12-17T14:00:00-05:00#13/33.7600/-84.3880`. At the present, the
  streetcar and Crescent look the same way.
- **Seen:** The intended coloured outline does not show. White trains nearly vanish into white
  streets and carry no service colour.
- **Source (likely cause):** `web/src/map/trains.ts` draws non-live trains `#fff` with an `icon-halo` on a canvas
  image that is not a real distance field.
- **Direction:** Ship separate outline and fill images (or a true SDF) so a ghost train keeps a
  visible service-colour edge.

### 3. The corner says "weather reported" for a modelled reading
![](../log/design-audit-r51/03-weather-reported.jpg)

- **Width:** both. **Measured** (card text).
- **Get there:** Open the site at the present.
- **Seen:** Open-Meteo is a model, and Key defines "Reported" as an operator's reported average.
- **Source:** Fixed on main (`15b73cf8f`), which is not an ancestor of release 51's `c7d9b42e`.
- **Direction:** Release it. No new work.

### 4. Freight, crossing and bus cards leave facts unlabelled
![](../log/design-audit-r51/04-crossing-card.jpg)
![](../log/design-audit-r51/04b-bus-card.jpg)

- **Width:** 1440. **Measured** (DOM).
- **Get there:** Map at zoom 13, click a crossing dot, a freight line or a bus.
- **Seen:** Day · night, Track speed, Railroad, Tracks and the bus's Route have no tier chip.
  About says "every fact on its card carries a label". The one chip reads "reported to FRA" in
  lower case, unlike Live and Scheduled.
- **Direction:** Chip each fact, or chip the whole FRA block once and reword About.

### 5. Search results cannot be picked from the keyboard
![](../log/design-audit-r51/06-search-keyboard.jpg)

- **Width:** 1440. **Measured.**
- **Get there:** ⌘K / Ctrl K, type `peachtree center`, press Enter or ↓.
- **Seen:** Neither does anything. The one result takes nine Tabs, past radio, share and all the
  camera controls. Tabbing to the radio leaves the list open. The typed text also stays in the field
  after it closes.
- **Direction:** Enter picks the first result, arrows move through rows, and results follow the
  field in tab order.

### 6. No keyboard path to a train, bus or crossing
![](../log/design-audit-r51/06-focus-card.jpg)

- **Width:** 1440. **Measured** (tab order) and source (`main.ts`, selection is a map or canvas click).
- **Get there:** Tab through the page on Map or City.
- **Seen:** Every button gets focus, but no vehicle or line can be chosen, so the cards that carry
  the honesty labels are pointer-only.
- **Direction:** Add stations or "trains nearby" rows that open the same cards.

### 7. The Map does not show which item is selected
![](../log/design-audit-r51/05-selected-train.jpg)

- **Width:** both. **By eye.**
- **Get there:** Map, click any train or crossing.
- **Seen:** A card opens for "To Airport" among a dozen identical capsules, with no ring or highlight.
- **Direction:** Draw a ring under the selected vehicle or feature.

### 8. Phone: the app bar shows through the Time & weather sheet
![](../log/design-audit-r51/07-phone-sheet-bleed.jpg)

- **Width:** 390, City, day and night. **By eye**; boxes measured (sheet y 444–836 over bar y 758–810).
- **Get there:** Tap the time in the place card.
- **Seen:** Menu, Map, Models and the radio buttons read through behind "Back to now".
- **Direction:** Hide the app bar while a sheet covers it, or make the sheet's glass opaque there.

## Next

### 9. Key, About and the landscape menu clip text mid-line
![](../log/design-audit-r51/08-key-cut.jpg)
![](../log/design-audit-r51/08b-about-cut.jpg)

- **Width:** 1440×900 and 844×390. **Measured.**
- **Get there:** Menu, then Key or About; or open the menu on a landscape phone.
- **Seen:** Panels stop at 690 px with 200 px free below (Key 742 px of content, About 1748 px in
  562). Text is sliced mid-line with no edge fade (`mask-image: none`). I hid scrollbars in my browser, so I did not assess whether one shows. The landscape menu holds 430 px in 318, hiding the credits.
- **Direction:** Let the panel run to the bottom margin and fade the clipped edge.

### 10. Card divider lines are broken between label and value
Screenshot under finding 4. **By eye**, both card families, 1440. A small gap splits every rule at
a different place, so it looks like a rendering fault. Direction: draw the line on the row, not on
`dt` and `dd` separately.

### 11. Models view paints road trucks in the intercity violet
![](../log/design-audit-r51/09-models-violet.jpg)

- **Width:** 1440. **Measured:** the sleeper tractor and pickup swatches are `rgb(123, 63, 228)`,
  the same as `--intercity`.
- **Get there:** Models.
- **Direction:** Give road vehicles a neutral swatch; violet means Amtrak everywhere else.

### 12. Phone: the search field fills less than half its sheet
![](../log/design-audit-r51/10-phone-search.jpg)

- **Width:** 390. **Measured:** field 160 px in a 374 px sheet; "Views" starts 2 px below it.
- **Get there:** Tap the magnifier.
- **Direction:** Make the field fill the row beside Cancel and add 8–12 px below.

### 13. Phone: a shifted clock shows no date
See the second image in finding 2. **Measured:** the date element holds "Thursday, Dec 17" with
`display: none`. A `next.css` comment says the one-line card has no date on purpose, so this is
Sam's call. A frozen share link for another day reads like today. The "Now" link is also only
39×24 px. Direction: show a short date only when it is not today.

### 14. Phone Map: the map credit floats over labels under the place card
![](../log/design-audit-r51/11-phone-credit.jpg)

- **Width:** 390. **By eye**; link height measured at 13 px.
- **Get there:** Map, tap a train.
- **Direction:** Give the line a small glass backing, or keep it just above the sheet.

### 15. Clicking the Map draws a blue box around the whole page
![](../log/design-audit-r51/12-canvas-ring.jpg)

- **Width:** 1440. **Measured:** the canvas matches `:focus-visible` with a 1 px `rgb(0, 95, 204)` outline
  after a mouse click.
- **Direction:** Hide the outline for pointer focus, or inset a deliberate one for keyboard focus.

### 16. City: Tab lands on a "Show full board" button I could not see
![](../log/design-audit-r51/06b-tab-full-board.jpg)

- **Width:** 1440. **Measured:** focus reached "Show full board (12/13 areas loaded)" with its box at
  y=0. Its visibility was not checked further; nothing shows in the screenshot.
- **Get there:** City, Tab past the tilt slider.
- **Source:** `web/src/city/city.ts` still writes the button; `web/index.html` says the new menu
  offers it, but the live menu has no such row.
- **Direction:** Take the hidden button out of tab order, and give the retry a visible home if wanted.

## Polish

### 17. "Consist: 9 × Long-distance passenger train" reads as nine trains
![](../log/design-audit-r51/13-crescent-card.jpg)

**By eye**, 1440, click the Crescent. Direction: "9 cars incl. locomotives".

### 18. "Map" is highlighted in the 3D city, and the tilt slider looks like a thermometer
![](../log/design-audit-r51/14-view-controls.jpg)

**By eye**, 1440, home view. The dock offers only Map and Models, so City reads as Map; the dark
vertical slider under "3D" sits beside a temperature. Direction: label the segment for what it
shows, and give the tilt slider an angle mark or icon.

### 19. Smaller items
- **Tier line contrast** is 4.11:1 at 12 px on the bright City view (**measured**; AA is 4.5).
  Screenshot under finding 3. Direction: use the darker ink for that line.
- **Position wording** ("Placed between reports, about 40 s behind the latest · MARTA · reported
  70 s ago") wraps to three lines (**by eye**; screenshot under finding 7). Direction: "Estimated from a report 70 s ago".
- **Bus, crossing and freight cards** have no service-colour kicker like train cards do
  (**by eye**; screenshot under finding 4). Direction: add "Bus" and "Freight" kickers.
- **Radio** shows a "(Demo)" track title to the public (**by eye**). Direction: rename if intended.
  ![](../log/design-audit-r51/15-radio.jpg)
- **Compass focus ring** is ink while the other buttons' are blue (**measured**). Direction: match them.

## Checked and fine
- A shifted clock reads "Timetable · illustrative sky" with no temperature; a picked sky at the
  present reads "Chosen: Rain".
- Live train cards chip Next arrival, Cars (Illustrative) and Position.
- Buttons showed a 2 px focus outline in computed styles (I looked at two of the shots). Escape closes the search list.
- Sampled text on glass met 4.5:1 apart from the tier line.

## Not covered
City-view freight selection, the feed-down and loading notices, the expired-timetable "Inferred"
state, the phone native share sheet, a real phone or GPU, and hover on anything beyond the dock,
the place card and search rows. So two honesty rules went unchecked: the "Inferred" scene word and
the illustrative label on a simulated freight card.
