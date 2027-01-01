# Buckhead station shares and Armour Yard search

Refs #1587 #1588 #1309. Owner is the station search and share worker on
`samsolomon/buckhead-station-links`.

City shares now send a selected passenger stop ID and restore its station card
without changing the shared pose or clock. Older links still open their original
view. Armour Yard has a landmark search result, a City place name at the yard,
and a card identifying the MARTA rail maintenance facility. The facility card
stays open when City search falls back to the Map.

The search and City browser tests cover the new behavior. Before release, the
coordinator can check a frozen Lenox share in a clean browser and search for
Armour Yard in the Buckhead strip build. The draft PR records the release-overlay
evidence and cross-model review.
