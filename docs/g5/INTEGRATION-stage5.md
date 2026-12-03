# G5 Stage 5 — A3 integration (after A2 Stage 2, B1 owns logic)
No changes to existing sound recipes or main.ts/hud.ts/shared/server. Add the new `a3-*` files and update `voices.ts` (only widens the name type; same voice limit/cooldown/priority). If VoicePool changed after A2 review, merge only `import type { A3SoundId } from './a3-defs';`, `export type VoiceName=SoundName|A3SoundId;` and change the types of Voice.name, last Map key, reserve and stopName from SoundName to VoiceName. Do not replace later bug fixes.

## Existing Audio Lab hook
In A2 reviewed `client/src/audio/lab.ts`, after `document.body.append(root);` (inside `mountAudioLab`), add:
```ts
void Promise.all([import('./a3-lab'), import('./a3-player')]).then(([lab, {a3Player}]) => lab.mountA3Lab(root, async () => {
  await unlock();
  const p = profile();
  a3Player.setPolicy({family: !hardcore || !p.allowed, adult: p.adult, hardcoreUnlocked: p.allowed, battery: false, muted: false});
}));
```
In the A2 lab mode-switch handler after mode.textContent is updated, refresh the same A3 policy (especially when returning to Family):
```ts
void import('./a3-player').then(({a3Player}) => { const p = profile(); a3Player.setPolicy({family: !hardcore || !p.allowed, adult: p.adult, hardcoreUnlocked: p.allowed, battery: false, muted: false}); });
```
This references the actual A2 review `profile`, `unlock`, `hardcore` locals; merge carefully if the integrator changed names. Do not force adult permissions. Lab unlock uses A2 quiet master cap.

## B1 attach only when story encounter system activates
```ts
const { a3Player, bindA3Visibility } = await import('./audio/a3-player');
const { BossMusic } = await import('./audio/a3-music');
const bossMusic = new BossMusic();
const unbindA3 = bindA3Visibility();
```
The following are exact API calls, but variables are B1-owned inputs (not assumed to already exist). Call `setPolicy` before any A3 calls and on parental/battery/mute changes:
```ts
a3Player.setPolicy({family: state.familyMode, adult: state.parental.profile === 'adult', hardcoreUnlocked: state.parental.hardcoreUnlocked, battery: state.batterySaver, muted: state.audio.muted});
void a3Player.prepare(soundId, 0, worldSeed);
a3Player.play(soundId, {position: socketWorldPosition, seed: worldSeed, occlusion: wallOrDoor, doppler: radialDoppler});
void a3Player.prepare('attack_telegraph', 0, worldSeed, authoritativeSeconds);
a3Player.play('attack_telegraph', {position: socketWorldPosition, duration: authoritativeSeconds, seed: worldSeed, variant: 0});
void a3Player.setSpace(spaceSoundId); // null when leaving dungeon
void bossMusic.sync(bossId, phase, worldSeed);
```
Prewarm all four variants before encounter start; do not await from a frame loop. Telegraph duration uses the authoritative B1 timer (supported .6–8 s, Family at least 1.2). Cold buffers queue and skip rather than freeze gameplay. For exact music synchronization B1 must pause regular MusicDirector while boss score active, and restore it after `bossMusic.stop()`. B1 owns menu/dialog duck state and geometry ray queries; A3 only consumes occlusion and Doppler parameters. If pool evicts a music stem, integration should retry at musical phrase boundaries; this version has no automatic re-reservation after eviction. Space reverb is for A3 cues, not every old ambience layer.

On encounter removal/scene teardown: `bossMusic.stop(); a3Player.dispose(); unbindA3();`.

## Manifests
Stage 5 supplies updated `data/art-manifest/mobs.json`, `bosses.json` (soundIds and musicIds filled). If B1 has updated geometry/attack fields in those manifests, merge only these sound fields using `sounds.json.bindings` rather than overwriting. No damage or AI logic.

## Credits
Append `docs/g5/CREDITS-stage5.md` to existing `docs/CREDITS.md`. No external recording or melody.
