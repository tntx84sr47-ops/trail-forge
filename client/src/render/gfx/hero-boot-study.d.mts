import type {Surface} from './anatomy-surface.ts';
export const BOOT_LIMITS: Readonly<{floor:number;heel:number;toe:number;shaft:number}>;
export function bootProfile(): [number,number,number,number][];
export function soleProfile(): [number,number,number,number][];
export function leatherDetails(x:number,y:number,z:number,a:number): {d:number;tone:number};
export function soleDetail(y:number,a:number): {d:number;tone:number};
export function recessBootCollar(surface:Surface,segments:number): Surface;
