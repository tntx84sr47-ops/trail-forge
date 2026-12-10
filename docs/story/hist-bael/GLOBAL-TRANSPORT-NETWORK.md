# HIST-MAP-01 — geographical and transport network review

Parent #1056, REAL-1 #181. Base 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d. Design-only, no runtime import, no competing WORLD, boat, freight, map or clock ownership. Modern country is geographic reference only, not ancient province. Proposed 117–145 profile subject to approval; no reset of existing maps/saves.

## Sources and confidence
- Casa de Velázquez Baelo archive https://archives-baelo.casadevelazquez.org/ explicitly reports Strabo Geography III.1.8, Baelo port of embarkation to Tingis, salted fish. UCA archaeological port research https://produccioncientifica.uca.es/documentos/635b1ffa2a69e15fc7213f93?lang=ca — current port-system knowledge; exact berth and ancient shoreline uncertain.
- ORBIS Stanford https://history.stanford.edu/publications/orbis-stanford-geospatial-network-model-roman-world ; https://isaw.nyu.edu/exhibitions/space/orbis.html — season, time, cost, road/river/sea model approximating c.200 CE, NOT a 117 timetable. Mare ORBIS https://www.tandfonline.com/doi/full/10.1080/09518967.2021.1964015 ; no route queries or dataset imports executed here.
- Pleiades https://pleiades.stoa.org/ and https://pleiades.stoa.org/downloads — gazetteer and data for future verified georeferencing, e.g. Arelate https://pleiades.stoa.org/places/148217 and Athenae https://pleiades.stoa.org/places/579885. Verify individual records, valid dates, location uncertainty and license/attribution before reuse. Do not treat modern coordinates as 117 coastline, civic extent or political borders.

## Candidate network
{
  "nodes": [
    {
      "id": "baelo",
      "name": "Baelo Claudia",
      "modernCountry": "Spain",
      "status": "anchor"
    },
    {
      "id": "tingis",
      "name": "Tingis",
      "modernCountry": "Morocco",
      "status": "anchor"
    },
    {
      "id": "gades",
      "name": "Gades",
      "modernCountry": "Spain",
      "status": "candidate"
    },
    {
      "id": "tarraco",
      "name": "Tarraco",
      "modernCountry": "Spain",
      "status": "candidate"
    },
    {
      "id": "arelate",
      "name": "Arelate",
      "modernCountry": "France",
      "status": "candidate"
    },
    {
      "id": "florentia",
      "name": "Florentia",
      "modernCountry": "Italy",
      "status": "candidate"
    },
    {
      "id": "roma",
      "name": "Roma",
      "modernCountry": "Italy",
      "status": "candidate"
    },
    {
      "id": "ostia",
      "name": "Ostia",
      "modernCountry": "Italy",
      "status": "candidate"
    },
    {
      "id": "londinium",
      "name": "Londinium",
      "modernCountry": "United Kingdom",
      "status": "candidate"
    },
    {
      "id": "vindolanda",
      "name": "Vindolanda",
      "modernCountry": "United Kingdom",
      "status": "candidate"
    },
    {
      "id": "athenae",
      "name": "Athenae",
      "modernCountry": "Greece",
      "status": "candidate"
    },
    {
      "id": "sparta",
      "name": "Sparta",
      "modernCountry": "Greece",
      "status": "candidate"
    },
    {
      "id": "mediolanum",
      "name": "Mediolanum",
      "modernCountry": "Italy",
      "status": "candidate"
    },
    {
      "id": "altinum",
      "name": "Altinum",
      "modernCountry": "Italy",
      "status": "candidate"
    },
    {
      "id": "halaesa",
      "name": "Halaesa",
      "modernCountry": "Italy",
      "status": "candidate"
    }
  ],
  "edges": [
    {
      "id": "HM-E01",
      "from": "baelo",
      "to": "tingis",
      "mode": "sea",
      "evidence": "documented connection, no exact sailing track",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E02",
      "from": "baelo",
      "to": "gades",
      "mode": "coastal/land",
      "evidence": "candidate corridor",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E03",
      "from": "gades",
      "to": "tarraco",
      "mode": "sea",
      "evidence": "candidate corridor via intermediate ports",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E04",
      "from": "tarraco",
      "to": "arelate",
      "mode": "land/sea",
      "evidence": "candidate corridor",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E05",
      "from": "arelate",
      "to": "ostia",
      "mode": "sea",
      "evidence": "candidate corridor via coastal ports",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E06",
      "from": "ostia",
      "to": "roma",
      "mode": "river/land",
      "evidence": "candidate corridor",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E07",
      "from": "roma",
      "to": "florentia",
      "mode": "land",
      "evidence": "candidate corridor",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E08",
      "from": "florentia",
      "to": "mediolanum",
      "mode": "land",
      "evidence": "candidate corridor",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E09",
      "from": "mediolanum",
      "to": "altinum",
      "mode": "land",
      "evidence": "candidate corridor",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E10",
      "from": "arelate",
      "to": "londinium",
      "mode": "land/sea",
      "evidence": "candidate corridor via Gallic roads and Channel ports, not direct edge",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E11",
      "from": "londinium",
      "to": "vindolanda",
      "mode": "land",
      "evidence": "candidate corridor via intermediate towns",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E12",
      "from": "ostia",
      "to": "halaesa",
      "mode": "sea",
      "evidence": "candidate corridor",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E13",
      "from": "halaesa",
      "to": "athenae",
      "mode": "sea",
      "evidence": "candidate corridor via intermediate ports",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    },
    {
      "id": "HM-E14",
      "from": "athenae",
      "to": "sparta",
      "mode": "land",
      "evidence": "candidate corridor",
      "availability": "unimplemented",
      "distanceKm": null,
      "travelTime": null
    }
  ]
}
Only Baelo–Tingis connection specifically attested by source in this review, not exact vessel/path/date/fare. Other corridors are design hypotheses, not claimed direct ancient scheduled services. Intermediate ports/roads, chronology, routes, political boundaries, province status, distances and seasonal times need validation. Arelate–Londinium is deliberately multimodal via intermediates, not a direct ship or instant hop. No invented ETAs. 15 nodes, 14 candidate corridors; graph connectivity is conceptual only.
Actual JS graph checks {"uniqueNodes":true,"validEdges":true,"allConnected":true,"uniqueEdges":true,"documentedOnlyOne":true}: 5/5 pass, not game tests or historical validation.

## Existing source boundaries (pinned blobs)
| Path | Blob | Observed |
|---|---|---|
| data/world-map.json | 566090decf33fca3904b9d5405588c851125fda9 | local x east/z south, metres, ±1000m design bounds, preserve legacy map ids/site coords |
| shared/types.ts | 64a29293c7ff7aebdd427381bc69c55c15ac7aa1 | MapId moontrail/florida, CameraMode first/third, boat/travel commands |
| shared/world/route-length.ts | 20c634289af8f4270bca5a0673a96a2c76690bc1 | local trail-graph road lengths; not continental router |
| shared/world/boats.ts | c3c49d8736ecac2acc3106208e5168d41284b1d9 | lake/river rowing craft and movement/launch/board/sanitize; no ocean ship proof |
| shared/world/travellers.ts | c230aee71ac55fa0463cb6bb4446f23d3290a167 | v2 road travellers, nearby dialogue and rumours |
| shared/create-game.ts | cb6322515b3e1e87460d89fe5955268b3de8d762 | current discovered-signpost travel relocates player/companions instantly; not time-costed historical voyage |
| shared/freight.ts | 38a3d6809fad8ad90c700bd31577716938eb7bf3 | real player carries cargo, routeLength in v2, sim time delivery deadline |
| shared/trade-route.ts | 87e5b169062dc71f49a3b076e1491d8b68521f35 | existing cart reach/capacity/regional multipliers |
| shared/world/spaces.ts | e039e5cb0c11c1438ba4ac08979de0de5b1261a3 | local spaces keyed by seed/mapId, not approved global streaming |
Do not replace legacy fast travel. Separate historical journey semantics through existing authority after LEAD approval; no new runtime here.

## Three spatial scales and journey semantics
Local scene 500x500m first slice; regional streaming proposal (not proven memory savings); global historical chart with dated polity overlays, route availability, known destinations, costs/duration ranges and uncertainty. BIRD-EYE is vertical local 3D view, not global map. World geographical coordinates (reference WGS84, not simulation metres) and regional projection/local metres must have explicit transform; no global map click teleports hero, no 1:1 entire empire render, no second simulation. Time compression TBD; never silently use wall clock. Player can choose on-foot/mounted/local boat and later passenger merchant voyage, subject to actual route, funds, weather, cargo, permissions. Actual travel progression via existing sim; departure and arrival same journey ID, reserve fare/cargo, no duplicate or unpaid arrival, interruptions/recovery. Remote simulation use existing authoritative time and transaction events; no fabricated proof of unseen worlds or parallel economy. Weather and route closure not guaranteed profit. News delayed along available routes. No military/government privilege assumed for common traveller. 
First path: QD12 Across the Strait, Baelo→Tingis after historical terrain/port/cargo/ship acceptance; show unavailable route gracefully before then. Start generic proof on existing private lake/road using current movement and freight, explicitly NOT historical maritime proof. No automatic map switch. Land, sea, cross-province and NPC freight extensions need owner coordination; existing boat/art lanes remain untouched. 
Acceptance proposals: M01 unique site IDs; M02 historical date range; M03 verified source/rights; M04 transform control points; M05 local route length vs global route distance separation; M06 legal departure; M07 insufficient funds/no mutation; M08 invalid weather/closed route; M09 save/rejoin mid-journey; M10 replay idempotence; M11 actual cargo follows player; M12 no duplicate delivery; M13 local boat boarding/exit; M14 map view doesn't move hero; M15 name mode stable place IDs; M16 legacy signpost unchanged; M17 shared time/remote state; M18 private iPhone/M2 performance; not run. 
Suggestions #363: only prove first crossing after one local route; use historical gazetteer with attribution, independent distance/season research; keep one map authority and existing freight transaction. Next exact step: WORLD/LEAD identify map and travel owner, approve historical profile/time scaling, collect individual Pleiades/ORBIS evidence and legal DEM. No runtime code, asset, build, actual travel or device test, merge/deploy.