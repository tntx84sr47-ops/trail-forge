import type {HeroFaceMode} from '../render/gfx/hero-facial-performance.ts';
export type HeroLiveAction = {mode: HeroFaceMode; speed: number; grip: {left: number; right: number}};
export function heroLiveAction(anim: string, speed: number, rightProp: boolean, leftProp: boolean): HeroLiveAction;
export function wantsLiveAction(search: string): boolean;
