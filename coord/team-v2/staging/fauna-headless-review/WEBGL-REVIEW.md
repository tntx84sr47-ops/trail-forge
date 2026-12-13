# FAUNA-02 / FAUNA-04A: real Chromium WebGL review, 2026-12-13

Executed twice; final source is read-only current main snapshot `34ffbc71810ab544dac5df42f705a500cd702493`, Chromium 158.0.8127, actual Three r187. The disposable visual harness imports the game's real FaunaView, stock loader, and seed42 Moontrail V2 `createGame` animal state (existing deer a0/a6). Two deer supply a slot-budget control; only one is shown in each matched render. Local browser-only response replacement serves candidate bytes for the existing `assets/fauna/Deer.glb` route. No in-game spawns, AI, registrations, asset uploads, default changes, new renderer, or gameplay claims.

## Deer

- **Current shipped browser request succeeds but falls back:** stock Deer.glb SHA-256 `b6558249bfb225313c35dd1b6c91d832b2031d064039bb6b3600a624a882a174` responds 200, has 7 mesh primitives, above the existing 3-mesh loader cap. It displays the procedural fallback. No cap increase needed.
- Both prior candidates actually entered the existing one-slot skin pipeline (near 1,108 tris, mid 916 tris; 21 bones, 18 changed between two walk samples), accepted normalized forward direction. Both switched to procedural at 18.1 m, switched back at 17.9 m, respected pressure and only one skin when two deer were present, and culled at 95 m. These are **separate asset trials** replacing the same slot; no near→mid runtime switch was introduced.
- 101 sampled surface-relative bounds per candidate during idle/walk/trot ranged `−0.00718..+0.06887 m`; floor proximity only, not individual 4-hoof planted-contact proof. Posed idle height is `1.623 m` despite the existing normalization target of `1.20 m`; validate world scale before release. Under the same review camera and lighting, the scene drew 24 calls with fallback vs 2 with either skin (including floor, not overall frame or physical phone profile). The mid trial removes 192 triangles (17.3%); same sample image differed in 2,678 of 420,640 pixels. Visually the candidate is antlerless, unlike the current stock procedural silhouette. Standalone review supports existing ART/QA choice of candidate and real-device test, not unconditional replacement of all deer.
- Source files: FAUNA-02 near `1fc8d1d21eefc68cff1247a7677c7c31ac2f067f307bc5eac74e384fc6ca467b`, mid `07b4a99db3bad783ef7d0142503862b9e938224af63a7bc4bf1a4c303dcdc05a`. Existing FAUNA acceptance lane (#874/#880/#942), no new tracker.

## Rabbit

Both previously exported agouti tiers loaded and rendered in actual Three GLTFLoader and AnimationMixer. `hop_to_bound` changed 20 of 23 bones. Seven source clips each; 1,076/884 triangles; color, normal and roughness all decoded at 1024²/512². Rabbit is not in `glb-fauna` species registration; no locomotion clip remap, terrain/contact acceptance, or scene hookup. Existing source near `609580f2eae5ffd2f094d0c78e0b8d1fc1dda432344bcf50db585ac16eb5f46a`, mid `109ca717223bce89eb4573373a04383ebc56c5e772b72d03fa5658d97a74e4d9`.

## Reproduce

Copy files [HTML](qa-fauna-pass3.html) and [entry TS](qa-fauna-pass3.ts) into the disposable checkout's `client/`; copy [browser assertions](w3-fauna-browser.mjs) to the checkout root. Install existing dependencies, start its existing Vite client on loopback, then set `TF_APP`, `TF_TEST_CHROMIUM` and `TF_FAUNA_DATA` (a directory containing `deer-native/` and `rabbit-native/`, from the previous exact exports) and run `node w3-fauna-browser.mjs`. `TF_SHOTS` is optional. The [five machine result records](fauna-webgl-checks.ndjson) are actual outputs. Matched frames and exact input files are packaged privately for review.
