// MARINE-10 construction presentation only; final mesh is unchanged.
import {buildMarine} from './marine01-geometry.mjs';
export function marineBuildRecipe(kind,lod){
 const m=buildMarine(kind,lod),ferry=kind==="ferry",R=lod==="near"?12:6,parts=[],L=m.L,W=m.W;
 let start=0;
 for(const [tag,count] of Object.entries(m.tags)){
  if(tag==="hull"){const cell=ferry?2:4,stride=cell*R;if(count%stride)throw Error("hull partition");
   for(let i=0;i<count/stride;i++)for(let j=0;j<R;j++){const a=start+i*stride+j*cell;parts.push({tag,stage:2,a,b:a+cell,order:Math.abs(j+.5-R/2)*1000+i});}
  }else parts.push({tag,stage:tag==="ribs"?1:["rim","endwalls"].includes(tag)?2:["floor","seats","deck"].includes(tag)?3:4,a:start,b:start+count,order:100000});
  start+=count;
 }
 if(start!==m.positions.length/9)throw Error("source partition");
 const keel={positions:[],normals:[],colors:[],uv:[],sockets:{}},frames={positions:[],normals:[],colors:[],uv:[],sockets:{}};
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 function beam(out,a,b,w,h){const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.93?[1,0,0]:[0,1,0])),v=cross(axis,u),corners=p=>[add(p,add(mul(u,-w/2),mul(v,-h/2))),add(p,add(mul(u,w/2),mul(v,-h/2))),add(p,add(mul(u,w/2),mul(v,h/2))),add(p,add(mul(u,-w/2),mul(v,h/2)))],A=corners(a),B=corners(b);
 function tri(a,b,c,d){let n=cross(sub(b,a),sub(c,a));if(dot(n,d)<0){[b,c]=[c,b];n=mul(n,-1);}n=unit(n);const t=unit(sub(b,a)),s=cross(n,t);for(const p of [a,b,c]){out.positions.push(...p);out.normals.push(...n);out.colors.push(.27,.15,.066);out.uv.push(dot(p,t),dot(p,s));}}
 function q(a,b,c,d,n){tri(a,b,c,n);tri(a,c,d,n);}for(let i=0;i<4;i++){let j=(i+1)%4;q(A[i],A[j],B[j],B[i],sub(A[i],a));}q(...A,mul(axis,-1));q(...B,axis);}
 const bottom=ferry?-.43:-.39,top=ferry?.35:.30;beam(keel,[0,bottom+.035,-L*.43],[0,bottom+.035,L*.43],.1,.07);for(const s of [-1,1])beam(keel,[0,bottom+.035,s*L*.43],[0,top-.06,s*L*.485],.085,.075);
 const profile=ferry?[[0,.72],[.1,.9],[.22,1],[.78,1],[.9,.9],[1,.72]]:[[0,.76],[.16,.98],[.39,1],[.63,.91],[.82,.67],[.94,.31],[1,.075]];
 const width=t=>{for(let i=1;i<profile.length;i++){const [a,x]=profile[i-1],[b,y]=profile[i];if(t<=b)return W/2*(x+(y-x)*(t-a)/(b-a));}return W/2*profile.at(-1)[1];};
 const count=lod==="near"?9:5,steps=lod==="near"?10:6;
 for(let i=0;i<count;i++){const t=.12+.76*i/(count-1),z=(t-.5)*L,half=width(t)-.065,lift=ferry?.025*Math.abs(2*t-1)**5:.11*Math.max(0,2*t-1)**3+.035*Math.max(0,1-2*t)**3;
 const p=j=>{const a=-Math.PI/2+j*Math.PI/steps;return [Math.sin(a)*half,top+lift-(top-bottom-.07)*Math.cos(a)-.03,z];};for(let j=0;j<steps;j++)beam(frames,p(j),p(j+1),.055,.06);}
 return {kind,lod,source:m,parts,keel,frames,stages:["keel","frames","planking","deck","fittings","complete"]};
}
export function marineConstruction(r,stage,progress=1){
 if(!Number.isInteger(stage)||stage<0||stage>5||!Number.isFinite(progress)||progress<0||progress>1)throw Error("construction state");
 if(stage===5)return {stage,progress,mesh:r.source,triangles:r.source.positions.length/9};
 const m={kind:r.kind,lod:r.lod,positions:[],normals:[],colors:[],uv:[],sockets:{}};
 const append=(a,start=0,end=a.positions.length/9)=>{for(const k of ["positions","normals","colors","uv"]){const s=k==="uv"?6:9;for(const x of a[k].slice(start*s,end*s))m[k].push(x);}};
 if(stage<2){if(stage===0)append(r.keel,0,Math.floor(3*progress)*12);else{append(r.keel);const n=r.frames.positions.length/9;append(r.frames,0,Math.floor(n/12*progress)*12);}}
 else{const prior=r.parts.filter(p=>p.stage<stage),current=r.parts.filter(p=>p.stage===stage).sort((a,b)=>a.order-b.order);if(stage===2&&progress<1){append(r.keel);append(r.frames);}
 for(const p of [...prior,...current.slice(0,Math.floor(current.length*progress))]){if(stage===2&&progress<1&&p.tag==="ribs")continue;append(r.source,p.a,p.b);}}
 return {stage,progress,mesh:m,triangles:m.positions.length/9};
}
export function marineRepair(r,condition,seed=0){
 if(!Number.isFinite(condition)||condition<0||condition>1||!Number.isSafeInteger(seed))throw Error("repair state");
 const source=r.source,mesh={...source,colors:source.colors.slice()},wear=1-condition;
 for(let i=0;i<mesh.colors.length;i+=9){const x=(source.positions[i]+source.positions[i+3]+source.positions[i+6])/3,y=(source.positions[i+1]+source.positions[i+4]+source.positions[i+7])/3,z=(source.positions[i+2]+source.positions[i+5]+source.positions[i+8])/3;
 const wave=.5+.5*Math.sin(x*13+z*8.4+seed*.731)*Math.cos(z*4.3-y*16.8+seed*.183),wet=Math.max(0,Math.min(1,(.15-y)/.5)),stain=wear*(.1+.32*wave+.15*wet);for(let j=0;j<9;j++)mesh.colors[i+j]*=1-stain;}
 return {mesh,condition,wear,cosmeticOnly:true};
}
