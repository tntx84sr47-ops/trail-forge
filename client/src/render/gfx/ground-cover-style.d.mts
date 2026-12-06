export const COVER_PALETTES: Readonly<Record<string, readonly number[]>>;
export interface CoverMapRegion {
  readonly id: string;
  readonly mapId: string;
  readonly centre?: readonly number[];
  readonly polygon?: readonly number[][];
}
export function groundCoverRegion(regions: readonly CoverMapRegion[],mapId:string,x:number,z:number): string;
export function groundCoverStyle(region:string,cellX:number,cellZ:number,slot:number,seed:number,slope?:number): {
  color:number;width:number;height:number;tiltX:number;tiltZ:number;bloom:boolean;
};
