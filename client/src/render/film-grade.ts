/** GFX-1: install the film grade (see film-grade-model.ts) into three's tone mapping. Call once, before the first render. */
import * as THREE from 'three';
import { filmGradeOn, gradeBlendCss, gradeBlendMode, gradeGlsl } from './film-grade-model.ts';

let active = false;
/** True once the grade is installed: the old linear-space contrast pass (G170) is then off — it pushed dark channels below 0
 *  one by one (green first in shade → magenta tree shade on the composer path) and the grade's S-curve replaces it. */
export const filmGradeActive = (): boolean => active;

const STOCK = 'vec3 CustomToneMapping( vec3 color ) { return color; }';

/** Returns true when the grade is active. Leaves ACES untouched when off or when three's chunk is not the expected one. */
export function installFilmGrade(renderer: THREE.WebGLRenderer, search: string): boolean {
  if (!filmGradeOn(search)) return false;
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  if (!chunk.includes('TF_FILM_GRADE')) {
    if (!chunk.includes(STOCK)) return false; // a future three changed the chunk: keep plain ACES rather than break shaders
    THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(STOCK, gradeGlsl());
  }
  renderer.toneMapping = THREE.CustomToneMapping;
  active = true;
  installGradeBlend(search);
  return true;
}

/** GFX-2: soft-light blend for the #tf-grade overlay (see gradeBlendMode). One <style> element; the overlay itself stays
 *  atmosphere.ts's (colours, alpha, vignette unchanged). */
function installGradeBlend(search: string): void {
  const css = gradeBlendCss(gradeBlendMode(search));
  if (!css || typeof document === 'undefined' || document.getElementById('tf-grade-blend')) return;
  const el = document.createElement('style');
  el.id = 'tf-grade-blend';
  el.textContent = css;
  document.head.appendChild(el);
}
