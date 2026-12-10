/** Physically dimensioned, offline seam swatches. UV0 must describe one rectangular panel.
 * Not a drop-in for shared/body UVs. No additional runtime texture maps.
 */
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
export const SEAM_PROFILES=Object.freeze({
 quilt_panel:Object.freeze({material:'linen',width:.12,height:.16,inset:.006,pitch:.004,thread:.00065,depth:.00028,kind:'frame'}),
 leather_binding:Object.freeze({material:'vegetable_leather',width:.045,height:.18,inset:.004,pitch:.0045,thread:.0008,depth:.00038,kind:'rails'}),
 wool_panel:Object.freeze({material:'wool',width:.16,height:.20,inset:.007,pitch:.005,thread:.0008,depth:.00030,kind:'frame'}),
 waxed_strap:Object.freeze({material:'waxed_leather',width:.035,height:.14,inset:.0035,pitch:.0038,thread:.00065,depth:.00032,kind:'rails'})
});
const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,fract=x=>x-Math.floor(x);
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const byte=x=>Math.round(clamp(x)*255),lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;},srgb=x=>byte(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);
function profile(id,dimensions){if(!Object.hasOwn(SEAM_PROFILES,id))throw Error('unknown seam profile');const p=SEAM_PROFILES[id];if(dimensions===undefined)return p;if(!Array.isArray(dimensions)||dimensions.length!==2||dimensions.some(v=>!Number.isFinite(v)||v<.02||v>.30))throw Error('unsupported panel dimensions');return {...p,width:dimensions[0],height:dimensions[1],inset:Math.min(p.inset,Math.min(...dimensions)*.12)};}
export function seamSample(id,u,v,grade=2,seed=42,dimensions){
 return sampleProfile(profile(id,dimensions),u,v,grade,seed);
}
function sampleProfile(p,u,v,grade,seed){
 if(![u,v].every(Number.isFinite)||u<0||u>1||v<0||v>1||![0,1,2,3,4].includes(grade)||!Number.isSafeInteger(seed))throw Error('invalid seam sample');
 const x=u*p.width,y=v*p.height,craft=(4-grade)/4;
 let stitch=0,groove=0,edge=0,hole=0;
 const rail=(cross,along,start,end)=>{
  const jitter=craft*.00030*Math.sin(along*113+seed*.13)+.00012*Math.sin(along*207+seed*.31);
  const d=cross-jitter,gate=smooth(start,start+p.pitch*.5,along)*(1-smooth(end-p.pitch*.5,end,along));
  const period=fract((along-start)/p.pitch),long=1-smooth(.23,.39,Math.abs(period-.5)),across=1-smooth(p.thread*.30,p.thread*.78,Math.abs(d));
  stitch=Math.max(stitch,gate*long*across);
  const endDist=Math.min(Math.abs(period-.18),Math.abs(period-.82))*p.pitch;
  const puncture=1-smooth(p.thread*.24,p.thread*.68,Math.hypot(d,endDist));
  hole=Math.max(hole,gate*puncture);
  groove=Math.max(groove,gate*(1-smooth(p.thread*.65,p.thread*2.1,Math.abs(d))));
 };
 rail(x-p.inset,y,p.inset,p.height-p.inset);rail(p.width-p.inset-x,y,p.inset,p.height-p.inset);
 if(p.kind==='frame'){rail(y-p.inset,x,p.inset,p.width-p.inset);rail(p.height-p.inset-y,x,p.inset,p.width-p.inset);}
 const dist=p.kind==='frame'?Math.min(x,p.width-x,y,p.height-y):Math.min(x,p.width-x);
 edge=1-smooth(.0005,p.inset*.65,dist);
 return {stitch,groove,edge,hole,height:p.depth*(stitch*.90-groove*.24+edge*.18-hole*.55)};
}
function bilinear(a,n,u,v,k){
 const x=fract(u)*n,y=fract(v)*n,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,at=(x,y)=>a[((y%n)*n+x%n)*4+k];
 return mix(mix(at(i,j),at(i+1,j),fx),mix(at(i,j+1),at(i+1,j+1),fx),fy);
}
export function bakeSeamPanel(id,size=256,grade=2,seed=42,condition=1,dimensions){
 const p=profile(id,dimensions);if(![64,128,256,512,1024].includes(size)||!Number.isFinite(condition)||condition<0||condition>1)throw Error('invalid panel size/condition');
 const spec=SURFACES[p.material],base=bakeMaterial(p.material,size,grade,seed,condition),albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length);
 const plain={size,albedo:new Uint8Array(albedo.length),normal:new Uint8Array(albedo.length),orm:new Uint8Array(albedo.length)};
 const heights=new Float32Array(size*size),mask=new Float32Array(size*size),wear=1-condition;
 // 4x4 subpixel quadrature limits stitch aliasing; fade features below two texels.
 const texel=Math.max(p.width,p.height)/size,fade=smooth(.24,.80,p.thread/texel);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,j=(y*size+x)*4;
  let st=0,gr=0,ed=0,h=0,ho=0;
  for(let sy=0;sy<4;sy++)for(let sx=0;sx<4;sx++){const q=sampleProfile(p,(x+(sx+.5)/4)/size,(y+(sy+.5)/4)/size,grade,seed);st+=q.stitch/16;gr+=q.groove/16;ed+=q.edge/16;h+=q.height/16;ho+=q.hole/16;}
  st*=fade;gr*=fade;ed*=fade;h*=fade;ho*=fade;heights[y*size+x]=h;mask[y*size+x]=st;
  const tu=u*p.width/spec.meters,tv=v*p.height/spec.meters;
  for(let k=0;k<4;k++)for(const key of ['albedo','normal','orm'])plain[key][j+k]=Math.round(bilinear(base[key],size,tu,tv,k));
  const leather=spec.family==='leather';
  for(let k=0;k<3;k++){const c=lin(plain.albedo[j+k]),thread=lin(spec.base[k])*(leather?1.22:1.36);
   albedo[j+k]=srgb(mix(c*(1-.10*gr-.22*ho-.045*ed*wear),thread,st*.86));}
  albedo[j+3]=255;orm[j]=byte(plain.orm[j]/255-.08*gr-.12*ho);orm[j+1]=byte(plain.orm[j+1]/255+st*.045+ed*wear*.035);orm[j+2]=0;orm[j+3]=255;
 }
 const at=(x,y)=>heights[Math.max(0,Math.min(size-1,y))*size+Math.max(0,Math.min(size-1,x))];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,px=plain.normal[i]/127.5-1,py=plain.normal[i+1]/127.5-1,pz=Math.max(.1,plain.normal[i+2]/127.5-1);
  const dx=(at(x+1,y)-at(x-1,y))*size/(p.width*(x===0||x===size-1?1:2)),dy=(at(x,y+1)-at(x,y-1))*size/(p.height*(y===0||y===size-1?1:2));
  const a=px/pz-dx,b=py/pz-dy,l=Math.hypot(a,b,1);
  normal[i]=byte(.5+.5*a/l);normal[i+1]=byte(.5+.5*b/l);normal[i+2]=byte(.5+.5/l);normal[i+3]=255;
 }
 return {size,albedo,normal,orm,plain,mask,fade,dimensionsM:[p.width,p.height]};
}
