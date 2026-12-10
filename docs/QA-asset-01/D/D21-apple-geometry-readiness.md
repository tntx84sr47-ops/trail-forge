# QA-D D21 — Apple-first geometry integration readiness
Pin main 1d03ed1301988f1d044de52d96afc51be8ea8c7b. Parent #874/#879, existing Apple-first #844, M3.8 #851, WORLD #873/#868. This is a QA-D handoff/checklist, NOT a new acceptance framework, engine decision, merge approval or independent device result. LEAD owns registry/merge; WORLD/LEAD owns WD-4.

## Current gate
#868 closed interim report (owner Safari run, build 2bfe28b, 120s &dyn=1): camp49/forest45/village49 FPS, 1% low33–34, JS ~8 of ~21ms, dynamic res1.4 of3, 25–30% FPS fall over 2min, GPU memory ~200MB. These are historical reported device results, not QA-D measurements and not a native/Web comparison. Interim verdict optimize GPU workload and remeasure, MacBook pending. #851 currently open, explicitly says native transition not authorized; reported M3.8 static water audit 18,711 triangles/11,164 vertices and terrain support checks, no native render/validator/device parity. Do not confuse its static source-width water with D16 web ribbon. #873 closed scene contract, not native production approval. Godot GOLDEN-SCENE.md blob 0879cd27e3095306609ae4d9b207732c2be1818e, test_golden_load.gd f026ba561e2060677551906e134459d51f0b1a0d. Committed loader test checks three benchmark ground samples within 1cm, names/stable; not executed by QA-D and not full collision/geometry acceptance.

| Lane / gate | Current evidence | QA-D disposition |
|---|---|---|
| Source numeric geometry | D1–D19 scoped scans, some exact functions, some analytical and mock checks | PARTIAL PASS for tested finite/area/index checks; open witnesses per D20 |
| Asset LOD / resources | convex support + aggregate estimates | REVIEW; no approved screen-space gate inferred |
| QA-A #876 export/validator | separate owner | NOT ASSESSED by D |
| QA-B #877 animation/contact | separate owner | NOT ASSESSED by D |
| QA-C #878 PBR/light | separate owner | NOT ASSESSED by D |
| QA-E #880 Godot isolated import | separate owner | NOT ASSESSED by D; D has not run importer |
| QA-F #881 matched evidence | gated intake | NOT ASSESSED by D; no new screenshots |
| WD-4 device comparison | interim #868; #851 native transition not authorized | BLOCKED for QA-D signoff; no matched hardware evidence in D |

## Existing Golden contract, no new scene invented
Seed42 moontrail v2, window x -82..418/z -302..198, 251² heights, 2m cells. Camp, river (ford249.7,-39), market; day .45 clear, night .95 clear, rain .55 rain. Use exported scene, not live village regrowth. Existing web mode ?golden=1&cp=camp|river|market&preset=day|night|rain; bench ?bench=1&golden=1&secs=120&tier=high; Godot --golden --bench=1 optional existing contract. QA-D does not run or modify these. WD-2/3 original v1 camp/village/forest remains main device run; Golden optional matched scene. Include exact build/asset hashes, device, OS, backend, quality, actual viewport/render scale, warmup, duration, frame-time distribution, 1% low, thermals, draw/triangle counters per main/shadow pass, texture/geometry memory if available. Compare before/after at same camera and visible actors, not hypothetical asset additions. Hardware gate thresholds and renderer selection remain LEAD/WORLD decisions.

## Proposed closure order
1. Existing P0 A/B/E work continues independently, F when prerequisites available. D does not claim their packages.
2. Owner fixes of isolated source logic (D18/21/25/27/28/32/33), then QA-D exact-pin retest. Do not assign by name or change central queue; LEAD route through #363.
3. Actor/marine/gear asset issues and aggregate budgets, preserve high-quality close view; compare source delta, import and rendered silhouettes. D07 static PASS only, no duplicate shoulder fix.
4. Golden scene matched asset drop-in, actual geometry/shadows/transparent counters and device evidence. Existing WD4 gate remains in force. No production migration, main merge, CI, deployment or source fix by QA-D.
5. Separate optional optimizations (compact indices, indexing NPC, retention caps) behind measurable benefit; no blind quality reduction.

No new P0 corrupt asset confirmed by QA-D. Reported 28 numeric/source witnesses include conditional or diagnostic cases; 21 risks/optimization hypotheses and one limited static PASS. 49 entries not closed, not 49 demonstrated live defects. Use D20 exact close conditions. Suggested route: LEAD prioritize reproducible high-value fixes rather than expanding risk registry indefinitely; retain original gate and all ownership.
