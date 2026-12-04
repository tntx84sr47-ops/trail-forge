/**
 * P1 asset pipeline rules (client/scripts/build-assets.mjs reads this after `vite build`).
 *
 * Sources stay JPG/PNG in client/public/. The build writes next to each one, in dist/:
 *   - `ktx2` rules  → <name>.ktx2 (Basis: ETC1S for colour/UI, UASTC for normal maps, with mips) for textures
 *                     that go to WebGL; plus <name>.webp (≤ 512 px) as the fallback when KTX2 cannot be used
 *                     (no WebAssembly, transcoder failed to load).
 *   - `web` rules   → <name>.webp (+ <name>.avif when it is ≥ 15 % smaller) at the size it is shown at; the
 *                     JPG/PNG itself is re-encoded at that size too and stays as the last fallback.
 *   - `png` rules   → the PNG is only re-compressed (PWA icons: the manifest wants PNG).
 *   - `glb` rules   → the model is re-written in place: meshopt compression (EXT_meshopt_compression), normals and
 *                     skin weights quantized; positions and UVs stay float (see runGlb in build-assets.mjs). The
 *                     client brings the meshopt decoder lazily (src/assets/gltf.ts).
 *   - `exclude`     → not shipped (kept in the repo; nothing in the code references them).
 *   - `copy`        → shipped byte for byte (lookup tables, palettes: lossy re-encoding would change the data).
 * First matching rule wins; paths are relative to client/public, with forward slashes.
 * A new picture needs nothing here if it lands in a folder a rule already covers.
 */

/** Pixel size of the longest side for UI art: CSS size × 3 (iPhone DPR), rounded up a little. */
export default {
  /** Bump to throw away every cached encode (e.g. after changing encoder settings below). */
  version: 1,

  /**
   * UI pictures (`web` rules) ship as ONE file under their original name holding WebP data (or the re-compressed
   * original if that is smaller) — no separate .webp / .avif copies. Owner decision 2026-12-03 (build ≤ 20 MB).
   * Set false to go back to AVIF + WebP + original.
   */
  webInPlace: true,

  exclude: [
    // procedural loops from before A1: the game synthesises its sounds (audio/bank.ts); no code loads these
    /^assets\/audio\/.+\.wav$/,
    // never referenced by the game (checked with grep over client/, shared/, server/, legacy/ on 2026-12-03)
    /^assets\/painted\/[^/]+\.jpg$/,
    /^assets\/painted\/sprites2?\//,
    /^assets\/ground\/(grass_diff|grass_nor|sand_nor)\.jpg$/,
    /^assets\/sky\/water_(dark|light)\.jpg$/,
    /^assets\/ui2\/.*_disabled\.png$/,
    /^assets\/ui2\/(back_button|back_button_pressed|chat_bubble_frame|checkmark_green|checkmark_green_pressed|cross_red|cross_red_pressed|joystick_knob_pressed|lock_icon|lock_icon_pressed|pin_icon|pin_icon_pressed|slider_knob_pressed|slot_empty_pressed|slot_locked_pressed|slot_selected_pressed|tab_active_pressed|tab_inactive_pressed|toggle_off_pressed|toggle_on_pressed)\.png$/,
  ],

  copy: [
    // G5 dungeon palette (16×16 colour lookup)
    /^assets\/painted\/set9\/dungeons\//,
    /(^|\/)(palette|lut)[^/]*\.png$/,
  ],

  /**
   * Originals kept next to their KTX2 because code that cannot be changed in P1 still loads them by name with
   * THREE.TextureLoader: render/models.ts (rock_diff/rock_nor, G3 painted/materials) and world/builds.ts
   * (painted/crops). Drop these once those files use TextureLoaderAdapter from assets/loader.ts (docs/LOAD.md).
   */
  keepOriginal: [],

  ktx2: [
    // terrain / rock normal maps: UASTC (+RDO, zstd) keeps the detail ETC1S smears. 512 px: at 1024 UASTC is
    // 0.9-1.4 MB a map (more than the JPG); 512 is ~0.3 MB on the wire and 0.35 MB on the GPU (was 5.3 MB).
    { match: /^assets\/ground\/.+_nor\.jpg$/, mode: 'uastc', normal: true, maxPx: 512 },
    // terrain colour
    { match: /^assets\/ground\/.+\.jpg$/, mode: 'etc1s', quality: 200 },
    // painted sky panoramas and cloud billboards
    { match: /^assets\/sky\/.+\.(jpg|png)$/, mode: 'etc1s', quality: 200 },
    // companion portraits and clothing
    { match: /^assets\/characters\/[^/]+\.(jpg|png)$/, mode: 'etc1s', quality: 220 },
    // G3 village materials: height maps are bump maps (linear data), colour maps sRGB; crop sprites (alpha)
    { match: /^assets\/painted\/materials\/.+_height\.png$/, mode: 'uastc', data: true, maxPx: 512 },
    { match: /^assets\/painted\/(materials|crops)\/.+\.(jpg|png)$/, mode: 'etc1s', quality: 200 },
    // G4 particle flipbooks (fx/gpu-particles.ts): soft alpha → UASTC; no mips (frames would bleed into each other)
    { match: /^assets\/fx\/g4_.+\.png$/, mode: 'uastc', mips: false },
    // anything new dropped into these folders is a WebGL texture too
    { match: /^assets\/(textures|terrain)\/.+\.(jpg|png)$/, mode: 'etc1s', quality: 200 },
  ],

  web: [
    // item / HUD icons: shown at ≤ 44 CSS px
    { match: /^icons\/.+\.png$/, maxPx: 132 },
    // painted building cards: ≤ 96 CSS px
    { match: /^assets\/painted\/buildings\/.+\.png$/, maxPx: 288 },
    // 9-slice skin pieces: kept at their size (stretched by CSS), just re-encoded
    { match: /^assets\/ui2?\/.+\.png$/ },
    // effect ribbons: drawn into a 128 px-per-frame atlas (fx/strips.ts) → 6 × 128 = 768 wide
    { match: /^assets\/fx\/.+\.png$/, maxPx: 768 },
    // loading / title / menu backgrounds: full screen
    { match: /^assets\/screens\/.+\.jpg$/, maxPx: 1920, quality: 72 },
    // default for any other picture
    { match: /^assets\/.+\.(jpg|png)$/ },
  ],

  png: [{ match: /^icon-(maskable-)?\d+\.png$/ }],

  glb: [{ match: /\.glb$/ }],
};
