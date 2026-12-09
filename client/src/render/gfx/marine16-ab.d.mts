import type { GameState } from '@shared/index.ts';
import type { Group } from 'three';
type Legacy = { group: Group; stats: { boats: number; piers: number }; update(state: GameState,waterY: number,dt: number): void; dispose?(): void };
export function createMarine16BoatView(LegacyBoatView: new()=>Legacy,search: string,readCamera: ()=>{x:number;z:number}): Legacy;
