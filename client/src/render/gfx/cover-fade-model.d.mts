/** Alpha for diagnostic/reference use; shader uses a matching smoothstep. */
export function fadeAlpha(distance: number, start: number, end: number): number;
export function patchVegetationFade(vertex: string, fragment: string, start: number, end: number): {
  vertexShader: string;
  fragmentShader: string;
} | null;
