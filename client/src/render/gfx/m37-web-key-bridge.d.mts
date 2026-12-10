/** Structural interface to the current SkyRig, no Three.js dependency. */
export interface M37KeyVector { x: number; y: number; z: number }
export interface M37KeyRig {
  sun: { position: M37KeyVector; color: { r: number; g: number; b: number }; intensity: number };
  sunTarget: { position: M37KeyVector };
}
export interface M37KeyBridge {
  step(rig: M37KeyRig, dt: number, admitted: boolean): boolean;
  reset(): void;
}
export function createM37WebKeyBridge(): M37KeyBridge;
