export type HeroDetailLevel=0|1|2;
export type HeroDeviceProfile='phone'|'desktop';
export interface HeroDetailState{average:number;bad:number;good:number;penalty:number}
export interface HeroDetailPolicy{hairTriangles:number;faceHz:number;normalDetail:boolean;allowCpuDqs:boolean;shadow:boolean}
export function selectHeroDetail(current:HeroDetailLevel,screenHeight:number,dt:number,frameMs:number,profile:HeroDeviceProfile,state:HeroDetailState):HeroDetailLevel;
export function heroDetailPolicy(level:HeroDetailLevel,profile:HeroDeviceProfile):HeroDetailPolicy;
