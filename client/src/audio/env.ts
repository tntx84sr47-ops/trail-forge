/** Pure client-only environmental probes. No render scene or shared mutations. */
export type Environment='field'|'forest'|'water'|'inside';
export type Position={x:number;y:number;z:number};
export type BuildProbe=Position&{id:string;mat:string;rot?:number;stage?:string};
export type TreeProbe=Pick<Position,'x'|'z'>&{kind:string;hp:number};
export type Surface='grass'|'sand'|'stone'|'wood'|'water'|'mud';
function covered(p:Position,b:BuildProbe):boolean{
  if(b.stage&&b.stage!=='done'&&b.stage!=='roof')return false;
  const w=b.id==='cabin'?2:b.id==='tent'?1.2:b.id==='roof'?1.1:0;
  if(!w)return false;
  const dx=p.x-b.x,dz=p.z-b.z,a=b.rot??0,c=Math.cos(a),s=Math.sin(a);
  if(Math.abs(dx*c+dz*s)>w||Math.abs(-dx*s+dz*c)>w)return false;
  if(b.id==='roof')return b.y>=p.y+.1&&b.y-p.y<=3.6;
  return p.y>=b.y-.5&&p.y<=b.y+(b.id==='cabin'?2.6:1.8);
}
export function environmentAt(p:Position,builds:readonly BuildProbe[],trees:readonly TreeProbe[],nearWater:boolean):Environment{
  for(const b of builds)if(covered(p,b))return 'inside';
  if(nearWater)return 'water';
  let count=0;for(const t of trees)if(t.kind==='tree'&&t.hp>0&&(p.x-t.x)**2+(p.z-t.z)**2<=12**2&&++count>=5)return 'forest';
  return 'field';
}
export interface SurfaceProbe{x:number;z:number;inWater:boolean;height:number;waterLevel:number;slope:number;weather:string;builds:readonly Pick<BuildProbe,'id'|'mat'|'x'|'z'>[]}
export function clientSurface(p:SurfaceProbe):Surface{
  if(p.inWater)return 'water';
  for(const b of p.builds)if((b.id==='foundation'||b.id==='stairs')&&Math.abs(b.x-p.x)<=1.1&&Math.abs(b.z-p.z)<=1.1)return b.mat==='wood'?'wood':'stone';
  if(p.height<p.waterLevel+1.3)return p.weather==='rain'||p.weather==='storm'?'mud':'sand';
  if(p.slope>.55)return 'stone';
  return p.weather==='storm'&&p.height<p.waterLevel+3?'mud':'grass';
}
export function environmentMix(env:Environment,battery:boolean):{windCutoff:number;rainCutoff:number;reverb:number;echo:number}{
  return {windCutoff:env==='inside'?220:520,rainCutoff:env==='inside'?700:7000,reverb:env==='inside'&&!battery?.18:0,echo:env==='forest'&&!battery?.10:0};
}
