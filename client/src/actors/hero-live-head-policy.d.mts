import type { HeroLook } from '@shared/hero-look.ts';
export function wantsAuthoredLiveHead(search: string, look: Pick<HeroLook, 'gender' | 'hairStyle' | 'beard'>, lite: boolean): boolean;
