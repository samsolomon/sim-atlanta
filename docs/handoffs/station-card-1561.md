# Station search card

City search opens the existing selection panel for an on-board station. The card
uses the published timetable patterns for platforms with the same search label
within 250 m of the hit. Lines describe scheduled service, with no arrivals or
Follow button. Map-only results keep the existing map behaviour. The City picker
has no station hit, so station meshes do not open the card.

The staged feed gives Five Points four lines, Lenox Gold and Buckhead Red. Typecheck
and 26 card, search and browser tests passed. Inspected the [384 × 692 phone
layout](../log/station-card/phone.jpg) and [1100 × 800 desktop layout](../log/station-card/desktop.jpg)
in Chrome at the same Five Points result from cam 0,0,0,50,450, Low, clear,
14:00 Atlanta time on 29 December 2026. Phone width was emulated. Sam should
review both before release. Rebuild and deploy the web app. No data or pin change.
