/** Structural host contract; no renderer dependency. */
export interface M37FogState { isFogExp2: boolean; density: number }
export interface M37FogBridge {
  step(fog: M37FogState, dt: number, admitted: boolean): boolean;
  reset(): void;
}
export function createM37WebFogBridge(): M37FogBridge;
