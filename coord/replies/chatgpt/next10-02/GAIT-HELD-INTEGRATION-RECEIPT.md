# NG06 checkpoint29 — post-FK composition conflict and exclusive admission

Main observed e7e5cee5c61793bb4f5f99c499eee35e69aca59e; Pose27ec97592951d284f80b3da1a0e2b39d169bd6c8, Grounding da4f7d6c72524259917da9e6ca723b6b35ea62cc, CharacterMotion c2b0ef6476bd132c0b59c4076133444ca1628abd, hero-adult a4cfc17b5ec063c9c30627d8cc996e8972e96c33, tool-meshes0bc72d7f489bd83eb23d844d74b81c267435e182 unchanged. Review only, not production merge. Restored historical compiled Pages artifact16559919542 and exact Three r187 from its source maps, Node22.16. Extracted actual GaitChainReview V2 and HeldClearanceReview from pinned previous candidate sources, plus action getter, supportBias and admission expressions. Called after real compiled Poser.update, chain first then held. Does not rebuild the patched production Poser; action state supplied via real compiled fields, cinematic predicate simulated. Tests on flat ground only, not live game, no actual GPU/device.

Four adult looks x8 prop/side configurations (axe,pick,hammer,sickle,wood,water_skin,lantern right,lantern left). Nine routes first 30Hz replay idle/walk/run/stop/strafe/turn/action/both/cinema; 288 cases x90 samples x4 modes (base,chain,held,combined) =103680 updates,16005600 sampled actual prop vertices,77760 lower/root comparisons exact,18188 blocked upper comparisons exact. Found material conflict: wood proxy depth>5mm frames held992 vs combined1174 (wood deliberately excluded from HeldClearance itself). More general admission must include ANY occupied socket, not just held allowlist.

Extended matrix adds actual holdTool/holdOffhand clear at t=0, equip at .75s, clear at1.75s while walking; 320 cases x3s x5 modes. Inline exclusive rule replay at30 and60Hz, then exact extracted policy module replay at30Hz. Selected policy module ng06-gait-held-exclusive.mjs blob8699fbbe8a1eaa6fb55f3d6a7e114f7897984190 verified remote. If either socket missing or occupied, set both chain active and mayFade false, otherwise pass original gait admission unchanged. HeldClearance retains all prior guards. Missing socket branch is conservative code, not separately exercised in this real-rig matrix. Module is offline policy, no runtime flag or production integration patch.

|Final replay|30Hz exact module|60Hz equivalent inline policy|
|---|---:|---:|
|Real rig updates|144000|288000|
|Prop vertex observations|20748000|41496000|
|Lower/root exact comparisons|115200|230400|
|Blocked upper exact comparisons|27912|55200|
|Occupied upper exact versus held-only|26880|53760|
|Both layers active simultaneously under naive stack|15484|31248|
|Both active under exclusive policy|0|0|
|Initially empty before equip exact versus chain-only|704|not checked|

Actual shape proxy counts (frames depth>5mm, not actual mesh intersections; four looks/8 prop-side combos/10 routes, counts repeated over modes):
|60Hz|Base|Chain|Held|Naive stack|Exclusive|
|---|---:|---:|---:|---:|---:|
|All props/routes|10779|11059|3735|4123|3735|
|Wood|2055|2427|2055|2427|2055|
|Strafe all props|1402|1474|457|570|457|
|Walk all props|1294|1338|277|348|277|
|Equip route|433|475|100|145|100|

30Hz corresponding totals5432/5561/1878/2083/1878. Exclusive removes observed additional proxy error caused by naive composition, by disabling trunk correction during ANY held item. It does not improve held-only contact, does not repair wood, two-hand grasp or work poses; it sacrifices the useful chain correction in loaded locomotion. Naive stack sometimes improved individual counts/trajectory vs held-only (run336→319 at60Hz), so do not claim universally worse. Exclusive worst socket frame step across equip/unequip windows at60Hz121.673mm vs held-only78.716mm, includes EMPTY socket transform across state boundary. Adjacent samples where same prop remained mounted max65.577mm both; no new actual same-prop step regression there. 30Hz exact module same-prop max130.479mm both. Hard reset at equip and restart after unequip may visibly snap arm/torso; HOLD visual/authority transition. No continuous grip, no measured hand/cloth collision, no true cinematic events, no full build, tsc, GPU or device. Existing compiled source maps represent historical artifact, not complete current main. All source and outputs in review-only branch or archive. Four retained replays total679680 rig updates (repeated matrix, not independent), no unique vertex claim; final two replays total432000 updates/62244000 vertex observations/345600 lower-root parity/83112 blocked upper comparisons. 

Archive ng06-gait-held-integration-evidence.zip CRC clean SHA256 77a91fcc28cccb46a282075f6c1176732ef3e0d7d8c0f43d842281ca7e7963b6. Exact module SHA256 7b9425c7f7cbdf2e7e69c530c9fbb1c390168c681e357aba7d88197c3564e19b; final30 runner a0a91745631b665b824081c691758a78f19a9f8431a8369d22f46f4ac3b18f83; JSON78d325e1cd0425330ec284c9fc454cf4ce9d25c8fc633920a8bc4ee62e65d4ba; 60 inline JSON15fd3188f7f55a6d371b3aac5737f7939d5e834fdba4641195808713d388d7bc. Archive includes original runners, build scripts, pinned prior candidate files; expects historical ng06-artifact/game/assets and restored ng06-checkout/client/node_modules/three/build. No main/CI/deploy writes.

Suggestions: LEAD/CHAR use explicit mutual exclusion as intake condition, not as default release. Cache socket references and integrate owner-aware equip/unequip transition with actual event owner; verify same-prop and empty-arm transitions in actual closeup footage. Then test grounded footwear with upper-body layers separately; no blind stacking, no conflicting hand/rig art writes.