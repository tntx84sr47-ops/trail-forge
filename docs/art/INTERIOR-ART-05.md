# ART 05 — inhabited interiors and MacBook M2 review profile

Base a78bddb7ed42de2e7d4ce7cb89ec4d40a4b8b841. Separate candidate, not a release. Files interior-art-data.mjs/.d.mts, interior-prop-art.ts, interior-art-view.ts, device-art-budget.mjs/.d.mts, labs/interior-art.ts. HOOKS: entry.ts opt-in lab route; append-only HANDOFF entries (nine suggestions). No edits to production gameplay, collisions, controls, quality governor or save.

## Rooms
Five layouts: house, tavern, forge, mill, stable. 36 geometry recipes include furniture, workshop equipment, cookware, textiles and small decorative objects. Low includes only main furniture, medium up to two tabletop details per parent, high/ultra all authored tabletop details and extra prop geometry. The full catalogue includes unused recipes for future dressing. A central entrance aisle is validated against declared primary prop bounds, not against actual player capsule or rotated mesh bounds; inter-prop clearance and walkability need visual and collision review. Props merged in one geometry per room, optional preview floor/walls as second mesh. Shadow passes and all other world meshes add calls. Cutaway is a lab view only; no production interior visibility rules changed.

## MacBook M2 8 GB and iPhone
Same game/art, not a new native executable. The lab offers both device profiles; desktop starts high, phone medium. Pixel cap proposed for lab only: 2,304,000 desktop, 950,000 phone; maximum DPR from quality 1/1.5/2; dynamic scale can drop below 1 for large CSS viewports. Main renderer quality.ts stays untouched. Desktop keyboard arrows orbit, touch controls available for both. Night/day and optional cutaway; one actual point light only high/ultra at night (lab). Stats include CSS viewport, actual render buffer pixel count, DPR, p95 frame time, triangles and calls.

Review matrix: physical MacBook M2 8 GB Safari and Chrome, iPhone 12/13-class Safari; desktop CSS 1280x800, 1440x900, 1512x982 and resize/fullscreen; phone 844x390, 956x440 and portrait. Same camera, room and tier for A/B. Proposed target 60 fps, p95 review threshold 22ms desktop and 33.34ms phone, world draw-call cap 150 consistent with quality.ts; not measured performance. Test for five minutes after warmup and record stutter, memory growth, battery/thermal symptoms and actual device/browser. Never use a simulated Mac profile as evidence of physical hardware results.

## Verification
340 numerical layout/identity assertions and 168 device budget assertions executed on the exact authored functions before commit; no errors. 20 room/tier geometry checks authored in verifyInteriorArt(), not executed here. Full TypeScript/WebGL build, screenshots and physical hardware tests not run in this session. Open ?interiorartlab=1&device=macbook or ?interiorartlab=1&device=iphone after building this branch. Read window.__tfInteriorArtLab. Reconcile entry.ts/HANDOFF with other ART drafts; run npm run suggestions after merge. Do not claim live completion before integration and QA.

## Next
Character gesture and facial-expression candidates; story camera blocking and actor/prop placement; extend room dressing with region and occupation-specific materials. Nine ideas recorded in HANDOFF.
