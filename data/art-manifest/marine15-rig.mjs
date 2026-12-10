// MARINE-15: opt-in running rig art study; no physical sail forces or inventory.
import {buildSailingHull,buildSail,sailingSpec} from './marine04-sailing.mjs';
import {fixedRopeSpan} from './marine14-rope.mjs';
import {ropeTube} from './marine14-tube.mjs';
export function marineRigStudy(kind,lod,{wind=.65,trim=0,reef=0}={}){
 if(!Number.isFinite(trim)||Math.abs(trim)>1||!Number.isFinite(wind)||Math.abs(wind)>1||!Number.isFinite(reef)||reef<0||reef>.5)throw Error("rig parameters");
 const hull=buildSailingHull(kind,lod,{movingSpars:true}),spec=sailingSpec(kind),parts=[],lines=[],near=lod==="near",seg=near?12:6,sides=near?6:4,dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 for(const r of hull.rig){
  // Jib remains fixed on its authored stay; reef applies only to main/square sails.
  const f=r.type==="jib"?0:reef,angle=r.type==="jib"?0:trim*(r.type==="square"?.40:.68),c=Math.cos(angle),s=Math.sin(angle),transform=p=>[r.origin[0]+p[0]*c+p[2]*s,r.origin[1]+p[1],r.origin[2]-p[0]*s+p[2]*c];
  const mesh=buildSail(r,lod,wind,f),pos=mesh.positions.slice(),norm=mesh.normals.slice();for(let i=0;i<pos.length;i+=3){const v=transform(pos.slice(i,i+3));pos[i]=v[0];pos[i+1]=v[1];pos[i+2]=v[2];const x=norm[i],z=norm[i+2];norm[i]=x*c+z*s;norm[i+2]=-x*s+z*c;}
  parts.push({id:r.id,mesh:{...mesh,positions:pos,normals:norm},type:"cloth"});
  if(r.type==="jib")continue;
  const h=r.height*(1-f),square=r.type==="square",corners=square?[transform([-r.width/2,0,0]),transform([r.width/2,0,0])]:[transform([0,-h,0]),transform([0,-h,-r.width])];
  const spar=ropeTube(corners,{radius:spec.W*(square?.014:.015),sides:near?8:4});parts.push({id:r.id+"-spar",mesh:{...spar,colors:spar.colors.map((x,i)=>[.31,.18,.078][i%3])},type:"spar",ends:corners});
  // Sheet attachment is actual bottom cloth corner, not the spar tip for square sail.
  for(const side of [-1,1]){const clew=square?transform([side*r.width*.445,-h,r.bottomShift]):corners[1];
  const anchor=[side*spec.W*.30,spec.deck+.22,spec.masts[r.mast].z-spec.L*.12];
  const chord=dist(clew,anchor),reserve=spec.L*1.8,active=chord+.045;
  if(active>reserve)return {ok:false,reason:"sheet reserve exceeded",kind,lod};
  // Almost vertical spans use a straight line; exact active chord, not arbitrary sag plane.
  const sag=fixedRopeSpan(clew,anchor,active,seg),p=sag.ok?sag.points:[clew,anchor],paid=sag.ok?active:chord;
  let line;try{line=ropeTube(p,{radius:.014,sides});}catch(e){return {ok:false,reason:e.message,kind,lod};}
  parts.push({id:r.id+"-sheet-"+side,mesh:line,type:"sheet"});lines.push({id:r.id,side,clew,anchor,active:paid,stored:reserve-paid,reserve,length:line.length,angle,reef:f});}
 }
 return {ok:true,kind,lod,hull,parts,lines,trim,reef,wind,triangles:hull.positions.length/9+parts.reduce((n,p)=>n+p.mesh.positions.length/9,0)};
}
