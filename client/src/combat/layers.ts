/**
 * B1 stage 2b — every scene object the combat lane draws (mob and boss roots, telegraph decals). Exposed to tests as
 * `window.__tfB1.layers()` (and `feel`: shake / reaction counters) so an e2e can count the draw calls combat adds in the very same frame (hide, render, show).
 */
import type * as THREE from 'three';
import { feelStats } from './feel';

export const combatLayers: THREE.Object3D[] = [];

export function registerCombatLayer(o: THREE.Object3D): void {
  combatLayers.push(o);
  if (typeof window !== 'undefined') (window as unknown as { __tfB1?: unknown }).__tfB1 = { layers: () => combatLayers, feel: feelStats };
}
