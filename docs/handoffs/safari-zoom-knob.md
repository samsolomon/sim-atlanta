# Safari camera slider · #1230

Branch `samsolomon/safari-zoom-knob`, based on `6c65509b1`. The camera tilt range next to the zoom buttons now draws its own 15 px round thumb in Safari and Chrome. It keeps the native vertical input and 44 × 48 px hit area.

[Matched Chrome stills](../log/safari-zoom-knob/README.md) show day and night. Chrome computed `appearance: none` and `writing-mode: vertical-lr`. Arrow Down advanced one degree and a touch at the bottom set 70° in both themes.

The Studio display was locked. Sam saw the round knob in Safari on an iPhone held sideways on 26 December, on release 77 plus this CSS. Desktop Safari and the exact drag feel were not checked.
