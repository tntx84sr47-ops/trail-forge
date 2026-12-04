/**
 * One shared G6 one-shot player (village jobs, explorer games): lazy `WorldSfx` on the effects bus, at most 2 voices.
 * Silent when muted, battery saver is on or the AudioContext is not running. Failures never throw.
 */
import { audioEngine } from './audio/engine';
import type { WorldSfx } from './g6/world-sfx';

let sfx: WorldSfx | null = null;
let loading = false;
let voices = 0;
export const g6SfxErrors: string[] = [];

export interface SfxGate {
  audio: { muted: boolean };
  batterySaver?: boolean;
}

export function playG6Sfx(state: SfxGate, id: string, gain: number, pos?: { x: number; y: number; z: number }): void {
  const c = audioEngine.ctx;
  const bus = audioEngine.effects;
  if (!c || !bus || c.state !== 'running' || state.audio.muted || state.batterySaver) return;
  if (!sfx) {
    if (loading) return;
    loading = true;
    void import('./g6/world-sfx')
      .then((m) => {
        sfx = new m.WorldSfx({
          context: c,
          bus,
          asset: (p) => `${import.meta.env.BASE_URL ?? './'}assets/${p}`,
          reserve: (n) => (voices + n <= 2 ? ((voices += n), true) : false),
          release: (n) => {
            voices = Math.max(0, voices - n);
          },
        });
      })
      .catch((e) => {
        loading = false;
        if (g6SfxErrors.length < 8) g6SfxErrors.push(`g6-sfx: ${String(e)}`);
      });
    return;
  }
  void sfx.play(id, gain, pos).catch((e) => {
    if (g6SfxErrors.length < 8) g6SfxErrors.push(`g6-sfx: ${String(e)}`);
  });
}
