# G4 Stage 1 — integration after G2
Base main eb3b36a57934bfe5742e4fde8537bf6f19b1df4f. G2 not yet merged at the time of reading; rebase and recheck before applying. No remote modifications. Copy only client/src/fx/*.ts from this archive. Existing SpriteStrips is preserved as a complementary 40-sprite pool; point pool reserves that capacity. No second camera shake, A1 ScreenFeel owns it.

Two required main.ts call-site edits (not included as replacement file; apply after G2, verify exact anchors):
- `actionFx.handle(ev);` → `actionFx.handle(ev, game);`
- `actionFx.update(dt);` → `actionFx.update(dt, game, character.poser, renderer.info.render.calls);`
Remove the two timer-driven visual strip spawns immediately following `ambience.footstep(surface);` (water_splash and footstep_dust); keep audio call. This avoids duplicate visual steps. If G2 changes the timer block, only remove the duplicate visual spawns. No other main modifications. The fallback for models without phase is distance-based, not exact animation contact. Stage 1 does not replace SpriteStrips.

Shader particles use one analytical Points draw call, initial attributes uploaded only on emission, uniform clock drives motion. CPU counts active slots; no object allocations in the pool update. Alpha sprites are radial/analytic in stage 1. Ring is billboard (not horizontal world-plane). Lab is English only. Existing UI floaters use DOM only on events. No global draw-call or frame-time guarantee without actual scene benchmark. Tests and render validation: see verification.txt.
