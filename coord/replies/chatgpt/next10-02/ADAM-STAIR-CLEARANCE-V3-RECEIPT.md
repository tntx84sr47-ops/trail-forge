# NG06 checkpoint17 — Adam stair clearance V3, actual Three runtime

Current main 4b19884819d889bf1856834a5c7cb56f0ac2794c; Grounding da4f7d6c72524259917da9e6ca723b6b35ea62cc, Pose27ec97592951d284f80b3da1a0e2b39d169bd6c8, Character d502f04ee02a1cca483de1c3c4c432397f770eca, locomotion95a8fff50ad46d5d372f805d24d0f30ac4e8dc28. Actual historical Pages artifact16559919542, Three r187, compiled Adam factory/Poser plus candidate Grounding injection and .13 authored metadata in harness, default unmodified shoe. Not a full rebuilt client.

## Isolate actual failure
V2 122 swing penetration events >10mm: 42 reach the ankle target within1e-6m,80 IK clamped. Actual default foot mesh bounds x±.0700000003, z[-.0600000024,.1400000006], min y-.1299999952. V2 probes miss extremes; largest event .208374m with zero target residual. Broad-phase 4 corners using padded measured bounds (±.071,[-.061,.141]), refine capsule stance only at discontinuity >.06m, conservatively take sampled high for swing. Broad-only swing events122→41, query requests362880→142722, stance errors416→422. Final V3 additionally samples four conservative lower-bound corners in actual posed foot world coordinates after IK on eligible swing only. If height spread>.06 and deficit>.01, one target-height correction bounded .18m, one extra solve, no root change. No geometry or physics collision change. This bounds sampled events, not continuous collision.

## Matched staircase stress
48 routes, 3 rises .12/.20/.24m x2 treads .30/.55m x4 headings 0/45/135/180 x2 update rates30/60Hz, 3s each. Actual compiled Adam/Poser, synthetic stairs, root follows sampled stair height. Final event audit 38880 measured frames (6480 each for six measured modes),20217600 actual foot vertex observations,6480 exact default A/B parity (max0). Same route and sample counts. 
|Mode|Ascent stance abs>10mm|Descent stance abs>10mm|Ascent swing penetration>10mm|Descent swing penetration>10mm|
|---|---:|---:|---:|---:|
|Original|3264|3216|1330|932|
|Calibrated|882|445|825|360|
|V1|607|391|124|60|
|V2 hybrid|99|317|55|67|
|V3 broad only|99|323|21|20|
|V3 final|99|323|0|3|

Final max swing penetration ascent0, descent.0500544966m (V2 .2006863510/.2083741793m). Three remaining descent events all clamped: 24cm rise/.55m tread frame109 at60Hz,24cm/.30m frame11 at60Hz,20cm/.30m frame11 at60Hz; exact records included. Stance penetration descent171→174, gap146→149, ankle errors>10mm203→209 (REGRESSION vs V2). Ascent stance unchanged. Final query total168450 vs362880 V2 (-53.58%), still ~13x unmodified total12960; no measured CPU/GPU cost. 

## Guard replay
Actual Node guard script3240 default exact comparisons,12960 fallback parity within1e-8 (disabled,missing metadata,occupied/missing socket);22680 measured updates,7891520 vertex checks. Query counts off/fallback/calibrated each6480, enabled53553 vs181440 V2 (-70.48%); flat/slope stance errors>10mm remain zero for calibrated and V3, aggregate not exact pose parity. Stair guard subset calibrated126→41 stance abs>10mm, swing141→0. No actual equipped boots or changing gear/action/LOD tests. Flat/slope queries still increased, broad-phase can miss small isolated bumps or overestimate near ledges. Conservative lower rectangle may cause excessive height or sudden knee bend; actual visual quality HOLD. Residual stance errors and three clamped descent swing events require separate reach/trajectory design, not merely more height.

## Exact artifacts
V3 REPLACES V1/V2 and applies AFTER Adam guarded sole patch only, same flags ?adamsole=1&adamstep=1, default off. Actual local git apply --check/apply/reverse --check/reverse, exact source comparison, preimage6261caa56805abfe0a19ab04b2b01742919a4c8f, candidate6d829780986ba164899259edf998ba9d9c8e1066, patch d4cd315491f3dd0644cdf07826307855c2e41a7c (GitHub readback exact). No main, CI, deploy, tsc, full client build, GPU, pixels or visual approval. 
Owner evidence ZIP 15 entries CRC clean SHA256 9b20e220d1cc8515646473dd7842151092eb96addc6eb3c0d58cc515ca869a14. Includes exact V3/V2/broad/V1/envelope TS and guarded baseline, scripts/results. Executed final events script SHA256 640939b81b6b8d1cc8fb2a1ccf83915d53667da81975e4574569ee1d4cfb434b and JSON2fbaa8c127e5fbc648481035dd395435931e6399747b29076af7c7ac4cf7896a; guard script061d18faa4488ccd5b0c99423006c3940f9017077246c00056b448bb11a416e5 and JSON eb4f6d3805b5bcc75430465b9dad44f42a4b6ab7ccb50b81da0bb79a36d59b6e; V2 failure audit89515e90fd44d8e736e0aa128329f99265c49363c2b3c7369f01bb1633b57b19 JSON1f9d5a3b1b202a4798244caaeb86b2f66c1ce12a9e9945ee6aa25d9f44ee3ea7. Scripts expect previous historical game/assets, restored Three and guarded source at paths used in prior receipt. 
Suggestions: keep default OFF, LEAD/CHAR compare V1/V2/V3 actual private footage and frame timings; next address descent reach/correct phase and support instead of forcing extra height; don't generalize Adam shoe to adult or Jacqueline.