# Pass 4 — WORLD modal and first-fight coaching banner

Scope: isolated browser review; this receipt and optional CSS candidate are staging artifacts only. Base was the isolated W05 + Journal routing candidate in tf-w05-journal-pass2, from the parent-pinned 7884e75600bdef67529cc89a140fdd0715311891 base plus review patches. Exact Git blob hashes observed in checkout: client/src/style.css 54fbb1e6d8528138dc6f93b2bd53a612391fb92b; client/src/combat/dungeon-banner.ts 3ead98efb8e0ea734eb2f1d8a76e2ffd23ba3ae1; candidate client/src/ui/panels/map-v2.ts a3416e692b7e693601f9092a4b5efe24c6f6bb56.

Reproduction: Chromium 158.0.8127.0, emulated 956×440 touch, private Vite served the real current client, seed 42 WORLD v2 Moontrail. Used the seeded mid-campaign ch3_shrine/enter fixture at (273,-195), then actual journal button: Show on map → WORLD, real current goal (255,-195). Bootstrapping with mid-campaign private fixture does not claim playing chapters 1–3.

Before: natural first-fight controls coaching, emitted by WeaponChip and shown in body-level #b1DungeonBanner, visually covers World map heading and portions of chrome. Not HUD #tutorial. Pointer-events computed none. Actual elementFromPoint 3×3 grid: 9/9 inside #mapZoom and 9/9 inside #mapV2Close, even before CSS. This is a readability/visual stack defect, not an input obstruction.

Candidate: only client/src/style.css
body:has(#mapV2:not([hidden])) #b1DungeonBanner { visibility: hidden; }
World-hide-combat-banner.patch is a one-rule candidate with git apply --check PASS against the isolated checkout. In browser experiment the identical rule was added through Playwright addStyleTag; base files unchanged. After: title and button icons fully readable; both controls again 9/9 topmost points. Actual touchscreen tap on zoom changed data-zoom; actual touchscreen tap close hid #mapV2. data-goal, data-route-to stayed the same in baseline and fixed map. Map routing, layout, pointer hit behavior and save untouched; no real phone claimed.

Expiry caveat: CSS-only does not dismiss or change the live game's tutorial timer. The visibility selector released on map close. The specific first-fight message had already naturally expired/replaced during capture and interaction; a native “No sling? Make one at the workbench: Rope + Leather” next hint was present upon closing. The optional assertion that the exact previous text survived returned exit 1 after successful screenshots/hit/touch because that assumption is false for long opens; report it as a caveat, not a crash or a new defect caused by CSS. Do not merge a combat timer or apply any code beyond the CSS rule for this pass. No automatic or remote updates performed.

Actual evidence:
- before.png (SHA-256 79ee99c1fda3ec28bd12f21bdd6dba3fa5acf9bb3722b738e9425949f7cc6942)
- after.png (SHA-256 5b8e009c859e03d846623d0cdac56d448b890a5b9ec78d6bc6f06e7cf9e8f104)
- The runner and both before/after images are kept with the local evidence. The separate debug interception experiment was abandoned after an injector source mismatch; no clock behavior was changed or validated.
