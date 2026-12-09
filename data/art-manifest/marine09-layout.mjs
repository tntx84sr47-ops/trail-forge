import {buildHarborProp} from './marine09-harbor.mjs';
export const harborKinds=['mooring-post','fish-rack','boat-cradle','repair-bench','cargo-stack','shore-shelter','net-drying'];
// All distances are metres. Local +Z inland from the canonical dry shore end.
// Existing pier, mooring, boarding and cart rules remain authoritative.
const templates={
 'ferry-landing':[['cargo-stack',-4.8,4.5],['shore-shelter',5.8,6.5],['mooring-post',-4.3,1.4]],
 'fisher-jetty':[['fish-rack',-4.8,4.5],['net-drying',4.8,4.5],['cargo-stack',-4.8,7.0]],
 'repair-yard':[['boat-cradle',-5.1,5.8],['repair-bench',5.2,4.8],['shore-shelter',5.8,8.8]]
};
export function harborBounds(kind){
 let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const lod of ['near','mid']){const m=buildHarborProp(kind,lod);for(let i=0;i<m.positions.length;i+=3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],m.positions[i+j]);max[j]=Math.max(max[j],m.positions[i+j]);}}
 return {min,max};
}
export function harborLayout(type,shore,moor,probe,options={}){
 if(!Object.hasOwn(templates,type)||![shore?.x,shore?.z,moor?.x,moor?.z].every(Number.isFinite)||typeof probe!=='function')throw Error('invalid shoreline input');
 const d=Math.hypot(shore.x-moor.x,shore.z-moor.z);if(d<1)return {accepted:[],rejected:[{reason:'invalid shoreline direction'}]};
 const f=[(shore.x-moor.x)/d,(shore.z-moor.z)/d],r=[f[1],-f[0]],yaw=Math.atan2(f[0],f[1]),accepted=[],rejected=[];
 const transform=(x,z)=>[shore.x+r[0]*x+f[0]*z,shore.z+r[1]*x+f[1]*z];
 const exclude=options.exclude??[],clearance=options.clearance??.5;
 if(!Number.isFinite(clearance)||clearance<0||!Array.isArray(exclude)||exclude.some(e=>![e.x,e.z,e.radius].every(Number.isFinite)||e.radius<0))throw Error('invalid exclusions');
 for(const [kind,x,z] of templates[type]){
 const b=harborBounds(kind),box={minX:x+b.min[0]-clearance,maxX:x+b.max[0]+clearance,minZ:z+b.min[2]-clearance,maxZ:z+b.max[2]+clearance};
 // 6 m wide reserved center lane, plus conservative cross-lane turning/boarding strip.
 if((box.minX<3&&box.maxX>-3)||box.minZ<.5){rejected.push({kind,reason:'reserved approach'});continue;}
 if(accepted.some(a=>box.minX<a.box.maxX&&box.maxX>a.box.minX&&box.minZ<a.box.maxZ&&box.maxZ>a.box.minZ)){rejected.push({kind,reason:'prop overlap'});continue;}
 const nx=Math.ceil((box.maxX-box.minX)/.4),nz=Math.ceil((box.maxZ-box.minZ)/.4),heights=[];let reason='';
 for(let i=0;i<=nx&&!reason;i++)for(let j=0;j<=nz&&!reason;j++){
 const [wx,wz]=transform(box.minX+(box.maxX-box.minX)*i/nx,box.minZ+(box.maxZ-box.minZ)*j/nz),q=probe(wx,wz);
 if(!q||!Number.isFinite(q.height)||q.dry!==true){reason='wet or unknown ground';break;}
 // Probe grid is conservative evidence, not full continuous terrain intersection.
 heights.push(q.height);
 }
 const [wx,wz]=transform(x,z),rad=Math.hypot(Math.max(Math.abs(b.min[0]),Math.abs(b.max[0]))+clearance,Math.max(Math.abs(b.min[2]),Math.abs(b.max[2]))+clearance);
 if(!reason&&exclude.some(e=>Math.hypot(wx-e.x,wz-e.z)<e.radius+rad))reason='existing obstacle exclusion';
 if(!reason&&Math.max(...heights)-Math.min(...heights)>.18)reason='uneven ground';
 if(reason){rejected.push({kind,reason});continue;}
 const center=probe(wx,wz);if(!center||center.dry!==true||!Number.isFinite(center.height)){rejected.push({kind,reason:'unknown center'});continue;}
 accepted.push({kind,position:[wx,center.height,wz],yaw,box,groundVariation:Math.max(...heights)-Math.min(...heights)});
 }
 return {artOnly:true,type,accepted,rejected,reservedLaneWidth:6,shore:{...shore},moor:{...moor}};
}
