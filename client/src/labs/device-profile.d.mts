export interface GraphicsDeviceProfile {os:string;browser:string;viewport:string;dpr:number;chip:string}
export function graphicsDeviceProfile(agent:string,platform:string,touchPoints:number,viewportWidth:number,viewportHeight:number,dpr:number):GraphicsDeviceProfile;
