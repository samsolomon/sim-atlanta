# Safari camera slider · #1230

Branch `samsolomon/safari-zoom-knob`, based on `6c65509b1`. The camera tilt range next to the zoom buttons now draws its own 15 px round thumb in Safari and Chrome. It keeps the native vertical input and 44 × 48 px hit area.

[Matched Chrome stills](../log/safari-zoom-knob/README.md) show day and night. Chrome computed `appearance: none` and `writing-mode: vertical-lr`. Arrow Down advanced one degree and a touch at the bottom set 70° in both themes.

The Studio display was locked. Verify the thumb and drag in desktop Safari and on an iPhone at a viewport wider than 600 CSS px, where the tilt slider is shown.
