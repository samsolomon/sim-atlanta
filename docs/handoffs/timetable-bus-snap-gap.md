# Timetable bus Follow at road gaps

Refs #1309 and #1630. The release coordinator owns review and any release rebuild. This branch starts at R94 main `bd22285bd`.

The January 8 Route 39 trip from Lindbergh toward Doraville at 17:00 ET loses its road snap on the turn from Piedmont onto Sidney Marcus at 17:02:14. The timetable continues to stop 900601, about 71 m from the last drawn pose. R94, R92 (`72fdc49ee`) and the #1580 tip (`10626f18`) give identical one-second results with the same feed. The closest indexed Sidney Marcus carriageway at the stop runs westbound. The indexed eastbound stub is at the other end. Recovery of the underlying road source and any road-index change are follow-up work.

A followed timetable bus holds its last good pose for up to two seconds and only within 30 metres of the timetable pose. If the road sample stays unavailable on a loaded area, Follow ends with “the bus left the mapped bus roads”. The existing hold still applies when the destination road area is loading. Tests cover brief recovery, both hold limits, pending areas and the actual Route 39 fixture.

The baseline one-second road census found 1,205 Friday gaps across 530 trips, 1,169 Saturday gaps across 518 trips, and 1,165 Sunday gaps across 513 trips. Affected intervals required at least two missing seconds and raw movement inside strip coverage. These counts measure missing road matches, irrespective of camera visibility. This change caps the followed pose hold at those gaps. The data, truth tiers and road index are unchanged. The release build regenerates the downtown transport bake because its fingerprint includes application code.
