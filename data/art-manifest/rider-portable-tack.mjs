// APPLE-FIRST M3d: portable tack geometry study, canonical slot IDs only.
function tackModule(){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
 const rot=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));};
 const palettes={work:{leather:[.26,.13,.055],metal:[.30,.18,.09]},trail:{leather:[.18,.075,.03],metal:[.37,.38,.34]},parade:{leather:[.13,.052,.032],metal:[.57,.40,.16]}};
 function build(pose,catalog,worn,{adult,tamed,detail='near'}){
  if(!adult||!tamed)return [];
  if(!['near','mid'].includes(detail))throw Error('unknown detail');
  const batches=new Map(),gear=new Map(catalog.gear.map(x=>[x.id,x])),near=detail==='near';
  function piece(slot){const row=worn[slot],def=row&&gear.get(row.id);if(!def||def.slot!==slot||!palettes[def.set])return null;return {def,wear:Number.isFinite(row.cond)&&Number.isFinite(row.max)&&row.max>0?Math.min(1,Math.max(0,1-row.cond/row.max)):0};}
  function batch(piece,material){const key=piece.def.id+':'+material;if(!batches.has(key)){const base=palettes[piece.def.set][material],color=base.map((v,i)=>v*(1-.28*piece.wear)+[.10,.07,.045][i]*.28*piece.wear);batches.set(key,{key,slot:piece.def.slot,material,color,positions:[],normals:[],indices:[]});}return batches.get(key);}
  function vertex(b,p,n){const i=b.positions.length/3;b.positions.push(...p);b.normals.push(...n);return i;}
  function tube(b,points,r,closed=false){const n=near?8:5,m=points.length,start=b.positions.length/3;
   for(let i=0;i<m;i++){const a=points[closed?(i+m-1)%m:Math.max(0,i-1)],z=points[closed?(i+1)%m:Math.min(m-1,i+1)],t=unit(sub(z,a)),ref=Math.abs(t[0])<.8?[1,0,0]:[0,1,0],u=unit(cross(t,ref)),v=cross(t,u);for(let j=0;j<n;j++){const q=2*Math.PI*j/n,N=add(mul(u,Math.cos(q)),mul(v,Math.sin(q)));vertex(b,add(points[i],mul(N,r)),N);}}
   for(let i=0;i<(closed?m:m-1);i++)for(let j=0;j<n;j++){const a=start+i*n+j,c=start+i*n+(j+1)%n,d=start+((i+1)%m)*n+j,e=start+((i+1)%m)*n+(j+1)%n;b.indices.push(a,c,d,c,e,d);}
   if(!closed)for(const i of [0,m-1]){const N=unit(sub(points[i],points[i===0?1:m-2])),k=vertex(b,points[i],N),ring=[];for(let j=0;j<n;j++)ring.push(vertex(b,b.positions.slice((start+i*n+j)*3,(start+i*n+j)*3+3),N));for(let j=0;j<n;j++)if(i===0)b.indices.push(k,ring[(j+1)%n],ring[j]);else b.indices.push(k,ring[j],ring[(j+1)%n]);}
  }
  function oval(b,p,s,q){const point=v=>add(p,rot(q,v)),normal=v=>rot(q,v);const n=near?14:10,m=near?8:5,start=b.positions.length/3;const top=vertex(b,point([0,s[1],0]),normal([0,1,0]));for(let i=1;i<m;i++){const v=i*Math.PI/m;for(let j=0;j<n;j++){const t=j*2*Math.PI/n,d=[Math.sin(v)*Math.cos(t),Math.cos(v),Math.sin(v)*Math.sin(t)];vertex(b,point(d.map((x,k)=>x*s[k])),normal(unit(d.map((x,k)=>x/s[k]))));}}const bottom=vertex(b,point([0,-s[1],0]),normal([0,-1,0]));for(let j=0;j<n;j++){b.indices.push(top,start+1+(j+1)%n,start+1+j);for(let i=0;i<m-2;i++){const a=start+1+i*n+j,c=start+1+i*n+(j+1)%n;b.indices.push(a,c,a+n,c,c+n,a+n);}const a=start+1+(m-2)*n+j,c=start+1+(m-2)*n+(j+1)%n;b.indices.push(a,c,bottom);}}
  const saddle=piece('saddle'),stirrups=piece('stirrups'),bridle=piece('bridle'),S=pose.saddle,Q=pose.saddleQ??[0,0,0,1],BQ=pose.bridleQ??[0,0,0,1],at=(p,v,q=Q)=>add(p,rot(q,v));
  if(saddle){const b=batch(saddle,'leather');oval(b,at(S,[.06,-.022,0]),[.30,.08,.235],Q);oval(b,at(S,[.28,.06,0]),[.08,.10,.17],Q);oval(b,at(S,[-.19,.065,0]),[.09,.12,.21],Q);for(const s of [-1,1])oval(b,at(S,[.015,-.12,s*.24]),[.28,.09,.075],Q);if(saddle.def.set==='trail')oval(b,at(S,[.29,.155,0]),[.04,.065,.04],Q);}
  for(const c of pose.contacts){const s=c.stirrup,bit=c.bit;if(stirrups){tube(batch(stirrups,'leather'),[c.strap[0],at(s,[0,.23,0]),at(s,[0,.17,0])],.015);const b=batch(stirrups,'metal'),r=.012;const ring=[[0,-r,-.077],[0,-r,.077],[0,.105,.09],[0,.17,.055],[0,.17,-.055],[0,.105,-.09]].map(d=>at(s,d));tube(b,ring,r,true);}if(bridle){const b=batch(bridle,'leather');tube(b,near?c.rein:c.rein.filter((_,i)=>i%2===0),bridle.def.id==='rope_halter'?.009:.007);if(bridle.def.id!=='rope_halter'){const ring=Array.from({length:near?12:8},(_,i)=>{const t=i*2*Math.PI/(near?12:8);return at(bit,[.024*Math.cos(t),.024*Math.sin(t),0],BQ);});tube(batch(bridle,'metal'),ring,.006,true);}}}
  return [...batches.values()];
 }
 return {build};
}
export const buildMountedTack = tackModule().build;
