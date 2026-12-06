/**
 * G167: rain soak / dry curves (pure). Terrain reads fx.wet; this owns the target + approach.
 * ChatGPT T-27 mud.wetRoughness = 0.42 → glossy wet ground.
 */
export function rainWetTarget(weather: string): number {
  if (weather === 'storm') return 1;
  if (weather === 'rain') return 0.88;
  if (weather === 'fog') return 0.22; // dew / mist damp
  return 0;
}

/** Soak fast, dry over ~2–3 minutes after the rain stops. */
export function wetApproach(current: number, target: number, dt: number): number {
  const rate = target > current ? 0.2 : 0.008;
  return current + (target - current) * Math.min(1, Math.max(0, dt) * rate);
}

/** Albedo multiply for wet ground (1 dry → ~0.45 soaked). */
export function groundDarken(wet: number): number {
  const w = Math.min(1, Math.max(0, wet));
  return 1 - 0.55 * w;
}

/** Shader roughness mix toward mud.wetRoughness when wet. */
export const WET_ROUGHNESS = 0.42;
