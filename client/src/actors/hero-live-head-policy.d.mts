import type { HeroLook } from '@shared/hero-look.ts';
export function wantsAuthoredLiveHead(search: string, look: Pick<HeroLook, 'gender' | 'hairStyle' | 'beard'>, lite: boolean): boolean;
export function wantsTailoredLiveOutfit(search: string, look: Pick<HeroLook, 'gender' | 'build' | 'height' | 'top' | 'bottom' | 'shoes'>, lite: boolean): boolean;
