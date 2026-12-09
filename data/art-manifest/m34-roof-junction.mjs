/** Isolated two-slope roof junction with slate ridge and oak eaves.
 * Not a structural/waterproofing model. Roof patch dimensions are inherited.
 */
import {buildSlateRoof,ROOF_PATCH} from './m34-slate-roof.mjs';
import {SURFACES} from './m34-portable-pbr.mjs';
export const RIDGE=Object.freeze({wing:.16,offset:.026,thickness:.008,segments:6,gap:.004,fasciaDepth:.14,fasciaWidth:.035,rafterWidth:.055,rafterDepth:.09});
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>a.map(v=>v/Math.hypot(...a));
export function buildRoofJunction({detail='near',pitch=.42,trim=true,seed=42}={}){
 if(!['near','edge'].includes(detail)||typeof trim!=='boolean'||!Number.isFinite(pitch)||pitch<.1||pitch>.8)throw Error('invalid junction');
 const d=ROOF_PATCH,c=RIDGE,groups=new Map(),parts={roof:0,ridge:0,fascia:0,rafter:0};
 const get=material=>{if(!groups.has(material))groups.set(material,{material,position:[],normal:[],uv:[],triangleTiles:[],triangleFaces:[]});return groups.get(material);};
 function quad(part,id,material,p,N,uv){
  const g=get(material),ix=dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),N)>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
  for(const i of ix){g.position.push(...p[i]);g.normal.push(...N);g.uv.push(...uv[i]);}g.triangleTiles.push(id,id);g.triangleFaces.push(part,part);parts[part]+=2;
 }
 const rotate=(p,side,point)=>side===0?p.slice():[(point?d.width:0)-p[0],p[1],-p[2]];
 for(const side of [0,1]){
  const roof=buildSlateRoof({detail,pitch,irregular:true,seed:seed+side});
  for(const a of roof.groups){const g=get(a.material);for(let i=0;i<a.position.length;i+=3){g.position.push(...rotate(a.position.slice(i,i+3),side,true));g.normal.push(...rotate(a.normal.slice(i,i+3),side,false));}g.uv.push(...a.uv);g.triangleTiles.push(...a.triangleTiles.map(id=>side+':'+id));g.triangleFaces.push(...a.triangleFaces);parts.roof+=a.position.length/9;}
 }
 const s=Math.sin(pitch),co=Math.cos(pitch),m=SURFACES.slate.meters;
 // Wing at a constant perpendicular distance from each roof plane. Shared
 // apex is x, h/co, 0. Opposite wings use the same apex coordinates.
 const ridge=(x,v,h,side)=>[x,h/co-v*s,(side===0?-1:1)*v*co];
 function strip(id,x0,x1,h,thick,base){
  for(const side of [0,1]){
   const sign=side===0?-1:1,N=[0,co,sign*s],a=ridge(x0,0,h,side),b=ridge(x1,0,h,side),e=ridge(x0,c.wing,h,side),f=ridge(x1,c.wing,h,side);
   const u0=x0/m,u1=x1/m,v0=0,v1=c.wing/m;
   quad('ridge',id,'slate',[a,b,f,e],N,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]);
   const q=ridge(x0,c.wing,h-thick,side),w=ridge(x1,c.wing,h-thick,side),a0=ridge(x0,0,h-thick,side),b0=ridge(x1,0,h-thick,side);
   // Side of folded strip is vertical in world Y; close the visible ends.
   quad('ridge',id,'slate',[e,f,w,q],[0,0,sign],[[u0,0],[u1,0],[u1,thick/co/m],[u0,thick/co/m]]);
   for(const [p,dir] of [[[a,e,q,a0],-1],[[b,f,w,b0],1]])quad('ridge',id,'slate',p,[dir,0,0],[[0,0],[c.wing/m,0],[c.wing/m,thick/co/m],[0,thick/co/m]]);
   if(base)quad('ridge',id,'slate',[a0,b0,w,q],N.map(x=>-x),[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]);
  }
 }
 if(trim){
  strip('ridge-under',0,d.width,c.offset,.004,true);
  for(let i=0;i<c.segments;i++){const a=i*d.width/c.segments,b=(i+1)*d.width/c.segments;strip('ridge-cap-'+i,a+(i?c.gap/2:0),b-(i<c.segments-1?c.gap/2:0),c.offset+c.thickness,c.thickness,false);}
  // Timber boxes use a local right-handed U/V/N basis, then rigid transform.
  function timber(part,id,side,x0,x1,v0,v1,h0,h1,grainAxis){
   const local=(x,v,h)=>rotate([x,-s*v+co*h,-co*v-s*h],side,true);
   const pts=[[x0,v0,h0],[x1,v0,h0],[x1,v1,h0],[x0,v1,h0],[x0,v0,h1],[x1,v0,h1],[x1,v1,h1],[x0,v1,h1]];
   const faces=[[0,3,2,1,2],[4,5,6,7,2],[0,1,5,4,1],[3,7,6,2,1],[0,4,7,3,0],[1,2,6,5,0]];
   for(const [a,b,c,e,axis] of faces){
    const p=[a,b,c,e].map(i=>local(...pts[i])),N=unit(cross(sub(p[1],p[0]),sub(p[2],p[0]))),end=axis===grainAxis,material=end?'oak_endgrain':'oak_longgrain',meter=SURFACES[material].meters;
    const axes=[0,1,2].filter(k=>k!==axis),va=end?axes[1]:grainAxis,ua=axes.find(k=>k!==va),center=pts[a].map((v,k)=>(v+pts[c][k])/2);
    const uv=[a,b,c,e].map(i=>[(pts[i][ua]-(end?center[ua]:0))/meter+(end?.43:0),(pts[i][va]-(end?center[va]:0))/meter+(end?.56:0)]);
    const du=uv[1][0]-uv[0][0],dv=uv[1][1]-uv[0][1],eu=uv[2][0]-uv[0][0],ev=uv[2][1]-uv[0][1];
    if(du*ev-dv*eu<0)for(const t of uv)t[0]=(end?.86:0)-t[0];
    quad(part,id,material,p,N,uv);
   }
  }
  for(const side of [0,1]){
   timber('fascia','fascia-'+side,side,0,d.width,d.length-c.fasciaWidth,d.length,-c.fasciaDepth,-.004,0);
   for(let i=0;i<4;i++){const x=.15+i*.3;timber('rafter','rafter-'+side+'-'+i,side,x-c.rafterWidth/2,x+c.rafterWidth/2,.06,d.length-c.fasciaWidth-.002,-c.rafterDepth,-.004,1);}
  }
 }
 return {detail,pitch,trim,groups:[...groups.values()],parts,triangles:Object.values(parts).reduce((a,b)=>a+b,0),notes:'Closed exposed ridge ends, undercap with underside; cap underside omitted where seated on undercap. Simplified rafters and fascia. Review geometry only.'};
}
