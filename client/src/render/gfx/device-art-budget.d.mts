export type ArtDevice='macbook-m2'|'iphone';
export function deviceArtBudget(device:ArtDevice,width:number,height:number,dpr:number,quality:'low'|'medium'|'high'|'ultra'):{pixelRatio:number;pixels:number;targetPixels:number;frameTargetMs:number;reviewP95Ms:number;sceneDrawCalls:number;interiorDrawCalls:number};
