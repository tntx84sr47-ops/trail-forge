/**
 * Tiny shared handles so WeatherFx puddles / landwet can sample the FLOW3
 * mirror without importing the full phone-flow module (avoids cycles).
 * Object identity is stable — phone-flow writes into these uniforms.
 */
import * as THREE from 'three';

const fallback = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
fallback.needsUpdate = true;

export const flowShare = {
  on: { value: 0 },
  reflOn: { value: 0 },
  reflectMap: { value: fallback as THREE.Texture },
  viewSize: { value: new THREE.Vector2(1, 1) },
};
