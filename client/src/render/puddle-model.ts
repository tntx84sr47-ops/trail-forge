/** Terrain anchored puddle candidates. Flat ground alone is not a basin. */
export interface PuddleSite { x:number; y:number; z:number; radius:number; depth:number }
export type HeightProbe=(x:number,z:number)=>number;
export function puddleSite(x:number,z:number,height:HeightProbe,waterLevel:number):PuddleSite|null{
  const y=height(x,z);
  if(!Number.isFinite(y)||y<waterLevel+.3)return null;
  let rim=Infinity,high=-Infinity;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,v=height(x+Math.cos(a)*.8,z+Math.sin(a)*.8);
    if(!Number.isFinite(v))return null;
    rim=Math.min(rim,v);high=Math.max(high,v);
  }
  const depth=rim-y;
  if(depth<.035||high-y>.28)return null;
  return {x,z,y:y+Math.min(.07,depth*.65),radius:.8,depth:Math.min(.18,depth)};
}
export function puddleWater(current:number,rain:number,day:number,dt:number):number{
  const r=Math.max(0,Math.min(1,rain)),d=Math.max(0,Math.min(1,day));
  const rate=.024*r+.002+.005*d,target=.024*r/rate;
  return Math.max(0,Math.min(1,target+(current-target)*Math.exp(-Math.max(0,dt)*rate)));
}
