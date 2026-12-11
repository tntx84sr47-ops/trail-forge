# Family camera material preservation — isolated review

Base: 51d173745130c42940a974d854f64e86194be6f5; main.ts b9791c44d2f9e57f2e31181aa304796446c668a3. Scope claim #375/7605489043. W2-08 #935/7605447672 identified destructive transparency in existing family fade; further source read found the aiming path also uses setBodyOpacity and no explicit hero restoration at aim exit. This is a renderer-correctness fix, not authored family models or proof of the cause of the gallery ghosts. ART-11/NG05 retain model/neck/garments/motion; GROK/LEAD own camera and hot files.

## Files
New companion-camera-fade.ts (ff7c55614dc97f268987bc046a78f8c5abb1b843) and focused replay (e52841ebd6b25b2d4cfe7e68dfd78b04de14d914). No existing file overwritten. One final fade per root/frame; authored opacity is multiplied, alpha test scaled, originals and shared texture references untouched. Per-root temporary variants share by material, restore exact original identities, dispose on unocclusion or direct root removal. Hidden roots and close camera restore; external full material replacements retained.

## HOOKS — LEAD only
Import updateFamilyCameraFade from './render/gfx/companion-camera-fade.ts'. Remove the existing two fadeIfOccluding calls and old function; replace family-only fadeOnRay helper/calls with one call **outside** the aim conditional, after existing camera direction/setAimTunnel logic:
```ts
updateFamilyCameraFade(character.root, adam.root, jacq.root, camRig.camera.position,
  p.aiming || tool === 'dart_rifle' || tool === 'net_gun' ? shotDir : null);
```
Keep existing setAimTunnel behavior, FOV, fauna fadeNearBodies/setBodyOpacity, controls and simulation untouched. Apply only on private review candidate; do not layer old family fades on top. The removed-root event covers current direct scene.remove replacements. If a future parent subtree is destroyed, explicitly clear the actor root first. Revert import and hook together. Owner decides visual default; no new flag/model reset.

## Actual tests
Node22.16.0, real Three r187 classes from existing Pages run48679141480 artifact16472310479 (base b138a2c9, not candidate/current main), downloaded ZIP CRC clean, local SHA256 07504f517f86bd0938ad6b23b1204fb6a18f049239cab53d769e046b57b88c44. Original compiled Three core three.core-C8FRcZiR.js SHA256 f8a18fcc0596816169402c7745fc2e31db02724ff4d30829af590d77154f0e9f. Actual native TS-stripped new module + exact replay: 18/18 pass; 100 active frames same clone, 60 entry/exit cycles restore original and dispose 120 variants, shared-root refcount, removal, opacity, alpha cutoff, array, material replacement, world transform, aim exit. Receipt stdout SHA256 49c3d4ff6f6601d170993b9fcdc519d34c88d0cc8ff196fc5fdeaa24fbcc898a. Fixture meshes are synthetic, no actual hero model rendered. Reproduce with client dependencies installed and Node22:
```sh
node --experimental-strip-types docs/art/hero-family-camera-fade-check.mjs
```
Optional TF_THREE_CORE absolute path only for exact aforementioned compiled chunk (aliases pinned to that artifact).

## Remaining admission gates and suggestions
Full repository DNS blocked here; no semantic tsc, browser/WebGL, real actor render, fps, device or live integration. LEAD run both tsc checks and existing W2-08 gallery, aim enter/exit, occlusion, hero replacement and LITE quality flips; compare isolated father/Jacqueline/Adam full-body and face frames, ensure no mixed/ghost identities and proper hair/eyes/cutout order. Test gear and dynamic appearance changes while faded: arbitrary material property changes or in-place edits to temporary arrays are not synchronized to original, and special custom shader alpha behavior needs review. If unsafe with a rig-specific material, resolve with its existing owner, do not hide defects by changing camera. No claims of photorealism or new model quality. #363 suggestion: single final family fade, restore authored material identity, not permanent material rewrite; visual acceptance on actual family.
