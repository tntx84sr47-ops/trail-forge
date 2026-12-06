/**
 * G171: named mix presets for Master/Music/World(SFX buses live in AudioMix).
 * World = ambience · SFX = effects.
 */
import type { AudioMix } from './mix.ts';
import { DEFAULT_MIX, clampVolume } from './mix.ts';

export type MixPresetId = 'balanced' | 'story' | 'explore' | 'combat';

export interface MixPreset {
  id: MixPresetId;
  en: string;
  ru: string;
  mix: AudioMix;
}

export const MIX_PRESETS: readonly MixPreset[] = [
  { id: 'balanced', en: 'Balanced', ru: 'Баланс', mix: { ...DEFAULT_MIX } },
  { id: 'story', en: 'Story', ru: 'Сюжет', mix: { effects: 0.55, music: 1, ambience: 0.7 } },
  { id: 'explore', en: 'Explore', ru: 'Мир', mix: { effects: 0.75, music: 0.7, ambience: 1 } },
  { id: 'combat', en: 'Action', ru: 'Бой', mix: { effects: 1, music: 0.85, ambience: 0.55 } },
];

export function mixPreset(id: MixPresetId): AudioMix {
  const p = MIX_PRESETS.find((x) => x.id === id);
  return p ? { ...p.mix } : { ...DEFAULT_MIX };
}

export function normalizeMix(m: Partial<AudioMix> | null | undefined): AudioMix {
  return {
    effects: clampVolume(m?.effects, DEFAULT_MIX.effects),
    music: clampVolume(m?.music, DEFAULT_MIX.music),
    ambience: clampVolume(m?.ambience, DEFAULT_MIX.ambience),
  };
}

/** Match a mix to a preset within epsilon, or null. */
export function matchMixPreset(m: AudioMix, eps = 0.03): MixPresetId | null {
  for (const p of MIX_PRESETS) {
    if (
      Math.abs(m.effects - p.mix.effects) <= eps &&
      Math.abs(m.music - p.mix.music) <= eps &&
      Math.abs(m.ambience - p.mix.ambience) <= eps
    ) {
      return p.id;
    }
  }
  return null;
}
