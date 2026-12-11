import type {HeroFaceMode} from '../render/gfx/hero-facial-performance.ts';
export type HeroLiveAction = {mode: HeroFaceMode; speed: number; grip: {left: number; right: number}};
export function heroLiveAction(anim: string, speed: number, rightProp: boolean, leftProp: boolean): HeroLiveAction;
export function wantsLiveAction(search: string): boolean;

export function hasVisibleHeldMesh(node: import('three').Object3D | undefined): boolean;
