# HIST-WORLD — spatial atlas, tranche 1
Owner request 2026-12-10. Parent #1056 / #181. Spatial design only; existing HIST-CITY, BAEL-03/04, WORLD, ITEMS, STORY, COMBAT retain implementation. No migration or new runtime. All locations below are proposed regional anchors, not surveyed coordinates. Opening 117 CE, life arc to 145 CE. H1 documented event, H2 documented place/object, H3 reconstruction, H4 fictional quest. Sources below are research pointers inherited from #1056, not newly verified.
## Regional graph and specialization
| ID | Hub | Hinterland and resources | Fauna candidates | Work / quest hooks | Connections |
|---|---|---|---|---|---|
| baelo | Baelo Claudia | shore fish, salt supply, clay supply, pasture, olive groves | tuna seasonal, rabbit, boar, sheep | fish processing, amphora delivery, missing bedding H4 inspired by tablet | tingis, gad es (Gades) |
| tingis | Tingis | coastal fishing, grain and livestock hinterland | fish, goats, sheep | crossing, cargo inspection, merchant contracts | baelo, caesarea |
| gades | Gades | coastal salt and fish, inland agricultural supply | shorebirds, fish | warehouse work, shipping | baelo, hispalis |
| hispalis | Hispalis | river transport, olive oil, grain | cattle, waterbirds | amphora supply, river freight | gades, arelate |
| arelate | Arelate | Rhone freight, grain, timber from upstream | deer, boar, livestock | river transfer, repair yard | hispalis, ostia, lugdunum |
| lugdunum | Lugdunum | river junction, workshops, regional metal supply | deer, boar | caravan contracts, craft training | arelate, londinium, mediolanum |
| ostia | Ostia/Portus | imported grain, oil, wine, storage | fish, pack animals | unload cargo, warehouse accounting | roma, arelate, halaesa, athenae |
| roma | Roma | consumption, services, building material supply | domestic animals | apprenticeship, civic commissions | ostia, florentia |
| florentia | Florentia | Arno valley agriculture, wool, timber supply | sheep, boar | farm leases, cloth, road maintenance | roma, mediolanum |
| mediolanum | Mediolanum | Po plain grain, cattle, northern freight | cattle, deer | provisioning, cart repair | florentia, altinum, lugdunum |
| altinum | Altinum | lagoon fish, wetland reeds, inland trade | waterbirds, fish | boat freight, reed work | mediolanum, athenae |
| halaesa | Halaesa | Sicilian grain, olives, wine | sheep, goats | harvest contracts, export | ostia, athenae |
| athenae | Athens/Piraeus | olives, honey, marble supply | goats, bees | building commissions, education | ostia, halaesa, sparta |
| sparta | Sparta | Eurotas agriculture, grazing | sheep, goats | farm supply, local festivals | athenae |
| londinium | Londinium | Thames freight, regional grain and metal imports | cattle, deer | market freight, workshop | lugdunum, vindolanda |
| vindolanda | Vindolanda | frontier pasture, imported supplies, timber | sheep, cattle | provisioning, letters, frontier work | londinium |
| caesarea | Caesarea Mauretaniae | regional agriculture, coastal trade | sheep, goats | cargo and farm contracts | tingis, ostia |
Edges are gameplay corridors, not attested direct routes; intermediate ports and roads must be researched. No medieval cities or modern species introduced by default. Regional supply does not imply a mine, farm or saltworks inside the named city.
## Baelo spatial placement rules
Local conceptual grid 500x500m, x east, y north, origin southwest; not georeferenced. Zones: shore y0–90, processing y90–150, residential/market y150–260, gardens and approach y260–380, upland transition y380–500. Stream buffers and actual archaeological footprints override all proposed bands. Fish landing connected to processing by cart route, processing to market/storage, housing to water and workplace. Place quarry/woodland outside urban footprint only after evidence and terrain review. No mine invented in the pilot. Salt may be imported until local production evidence is established. No exact jetty geometry claim. Reuse HIST-CITY quarter and house pilot; do not create second layout.
## Resource placement and population rules
Each deposit record: id, region, habitat, evidence class, source/date, season, quantity range, regeneration type, access rights, extraction method, transport destination, depletion behavior. No arbitrary resource clusters on roads, buildings or underwater. Ore finite per deposit; wood regenerates slowly; crops use sow/harvest cycles; fish availability depends on season and weather; salt and clay supply can be imported. Quantities are balancing parameters, not historical facts.
Each fauna record: species, period/range evidence, habitat, food, water, shelter, breeding season, group size, movement corridor, encounter risk, harvest/care rules. Candidate taxa above require range checks. Domestic animals owned by households; never free wild loot. No instant respawn on player proximity. Maintain existing Family/Hardcore rules.
## First 12 optional quests (H4 unless noted)
B01 first paid shore shift; B02 repair net with artisan; B03 deliver salt from merchant; B04 sort fresh vs processing fish; B05 amphora shipment; B06 market price comparison; B07 missing bedding (H2 inspiration only, outcome fictional); B08 escort cart on inland road; B09 help shepherd recover stray animal; B10 drought water delivery; B11 repair storm-damaged storage; B12 Tingis cargo contract (H2 geographic/trade inspiration). Existing opening and quest IDs remain unchanged until STORY approves mapping. Rewards from existing authority; no free duplicated goods. B12 gated on transport and existing profile rules.
## Historical time layers
117 accession of Hadrian; 122 Wall construction begins; 131–132 Athens building/dedication context; 138 Antoninus Pius accession; 142 approximate Antonine Wall construction start. Validate specific dates and local consequences before authoring. Events independent of player; fictional characters not forced into meetings with emperors.
## Acceptance gates
1. Every location has evidence grade and date range; unknowns visible in design ledger.
2. Every resource has habitat, consumer, transport and depletion; no unsupported local mine.
3. Every quest has reachable route, prerequisites, existing reward authority and mode compatibility.
4. Every region has an inbound/outbound route and meaningful economic specialization; no disconnected hub.
5. First private playable route: home → shore → processing → market → home; verify walking, cart access, NPC work, inventory conservation, save/load, RPG/nadir views.
6. Compare actual terrain and dated footprint sources before assigning coordinates. Existing map anchors and saves unchanged.
Sources to verify: https://casadevelazquez.huma-num.fr/ ; https://orbis.stanford.edu/ (model around 200 CE, not exact 117); https://humanidadesdigitales.uc3m.es/s/gens-isiaca-en-hispania/item/1782 ; Andalusian Baelo museum and UCM maritime suburb study linked in #1056.
Suggestions #363: prioritize georeferenced Baelo source ledger and one complete economic route before expanding other hubs; use existing simulation and stable IDs; record imported versus locally extracted goods. Next tranche: source-by-source chronology and spatial anchor validation, then machine-readable catalog. No tests run, no archaeological survey or runtime implementation.
