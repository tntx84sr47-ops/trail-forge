# NPC face expression export — LEAD #1251 request

Base e75b91150c041b63a62f116a532a0cfe050bf615; claim #375/7605327700. Existing npc-face-art.ts merged API preserved by default. New explicit npcFaceParts(face, detail) returns root, head, eyes[2], brows[2], mouth. Neutral source primitive calls and materials unchanged; eyes include white/iris/pupil in one centered pivot per side. Mouth geometry pivot local; not true lips/teeth/viseme deformation. Head is independent of neck/collar and local pivot at chin; current actor-performance.ts can consume these bindings. All seven meshes named for mergeStatic exclusion, compatible with existing W10 batching (test authored, not run). No new lab, no new animation clock, no hero changes. Keep original art for fallback.

Receiver LEAD: opt-in review flag e.g. ?npcfaceanim=1 (off/default original until actual visual review); npc-face-live must use same look profile resolution, supply parts.root (Object3D instead of Mesh) and bindings, retain ?npcfaces=0. npc-look attaches root at same absolute chin coordinates with into(headP,...), mergeStatic excludes named root; batchRig after attach. Existing npc-look shadow assignment checks direct parent and will change split child shadow flags: explicitly preserve intended shadow policy under named root before batching. Bind existing ActorPerformance using local parts.head, not existing headP; run after base pose, existing npc-life owns head/body world pose and talk/work. Do not drive a second torso or headP clock; only expression parts, optionally neutral local head rotation if owner chooses. Link talk/listen to existing questSpeaker() and real speaker ID. Validate LITE draw/triangle budget and hidden/dispose/reload, no new per-frame mesh creation. Inspect actual 956x440 before/after face and speaking in existing lead-npc-faces spec, compare near/far in actual client; update existing e2e and capture, then owner approves. No screenshots claimed here. No default switch, runtime hook, main or deployment in this PR.

Tests added: tests/ng-npc-face-parts.test.ts (all profiles near/far neutral vertex multiset, existing actor overlay and reset, actual W10 batch transform). Test execution blocked: git ls-remote DNS exit128; no checkout/dependencies, no real Three/Vitest/tsc/browser test in this session. Static exact-anchor edits only; LEAD run npm ci + client dependencies then npx vitest run tests/ng-npc-face-parts.test.ts and root/client typecheck. Need actual capture. Existing #935/#937 head/hero lane and NG06 job animation ownership unchanged.

Suggestions: separate movable feature pivots rather than a second animation layer, retain existing W10 batch and stationary collar, use real speaker signal, verify visual and lifecycle before promotion.


## Follow-up: actual isolated source execution, not full client or visual acceptance
Source code candidate 59edee618a9ee20a05a35e50df1ca340f81acafa reconstructed from original source map + exact edits; Git blob hash matched #1255. Official Pages [artifact 16471323561](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48680472887/artifacts/16471323561) (main 44cfb4ac) downloaded; ZIP CRC clean, SHA256 b30d7ef74d053a856cbc70a2b177d4fad9f5bac36714a4b54d77ea71064a1639. Extracted original Three r187, BufferGeometryUtils, project source maps. Node22.16 --experimental-strip-types, disposable folder, only relative module import resolution adapted. No Three stubs or synthetic geometry substituted.

Pinned raw source Git blob hashes before import rewrites:
- original npc-face-art.ts c3da030be75940730b2afac63332412dfa3a8763
- candidate 59edee618a9ee20a05a35e50df1ca340f81acafa
- regional-art-builder.ts 4ebd35325b2b553ee30a22f211407239c864b893
- actor-performance.ts 2696c218f41933f04583105bfbedcdc9488a097b
- actor-performance-data.mjs 4884dfe9ea71b236ef284395a6cabbf3dab233b4
- rig-batch.ts 59be334e47712b07101729682e0bd5137d8e4e51
- npc-profiles.ts 415768605827c00480d717899e477e862bae51fb
- hero-look.ts 6f065470ad754e3739c59a82d4d92d476cd483d0
- three.core.js 0ee9b6d588348c3177b91d6093cfe8b167778db8; BufferGeometryUtils.js cc9b14d3f2b1619ef617810a3d36e4e43b69211f (Git-style hashes of library source map text, not repo file IDs).

Actual Node exit 0:
```json
{"revision":"187","profiles":19,"cases":38,"vertices":230691,"triangles":76897,"maxError":9.184598914746545e-10,"frames":9120,"blinkCases":38,"talkCases":38,"batchCases":38}
```
All legacy merged position/normal/color arrays exact vs original, split neutral vertex multiset same to tolerance with maximum numerical error ~9.18e-10; 19 existing profiles x near/far, real existing ActorPerformance step/reset and stationary collar, actual W10 seven-part single material batch and eye transform through actual skeleton update. Counts aggregate across fixtures, not scene budget. Tests in original PR Vitest not run; this is separate standalone execution, not a browser or GPU benchmark, not full semantic tsc or proof of visible lip-sync/face quality.

Reproduce: unzip the official archive then extract artifact.tar; locate matching sourcesContent by filename in game/assets/*.js.map. Save each pinned text locally under listed basename, save original face as npc-face-original.ts and exact #1255 source as npc-face-art.ts. Rewrite only imports: 'three' to './three.core.js', 'three/examples/jsm/utils/BufferGeometryUtils.js' to './BufferGeometryUtils.js', './regional-art-builder' to './regional-art-builder.ts', '../../mobs/npc-profiles' to './npc-profiles.ts', '@shared/hero-look.ts' to './hero-look.ts'. Put package.json {"type":"module"} next to files, copy [executed replay](ng-npc-face-replay.mjs) and run node --experimental-strip-types ng-npc-face-replay.mjs. Actual local replay SHA256 71d94ceb7253c9feff321787141912568b28996cbe2f15f1dfaea1be6c81cbff, Git blob 097926ec4a3d3a3396413b56c491e2b69d77335a.

LEAD can review the existing opt-in source now; real source suite, speaker integration, real 956x440 images, material shadow and live LITE/High budget still required. No main/default/merge/deploy, no new model or hero claims. Owner still rejects current hero visual quality; this mechanical expression export is not the new-generation visual family.
