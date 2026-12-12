// H08 exact existing sleeve seam IDs, lightweight rolled trim, no new garment.
function build(map){
 const req=(v,m)=>{if(!v)throw Error(m)},sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a)),mean=ps=>mul(ps.reduce((a,b)=>add(a,b),[0,0,0]),1/ps.length),tau=2*Math.PI,N=24;
 req(map.kind==="tunic"&&map.groups.length===3934&&map.faces.length===7696,"exact map expected");
 const profile=[[0,0],[.001,.0018],[.004,.0030],[.010,.0036],[.015,.0028],[.018,.0013],[.019,.0002]];
 const specs=[{side:"negative_x",start:3240},{side:"positive_x",start:3665}].map(s=>{
  const row=j=>Array.from({length:N},(_,i)=>map.oldToNew[s.start+25*j+i]),edge=row(16),up=row(14),root=row(12);
  req(new Set(edge).size===N&&map.oldToNew[s.start+424]===edge[0],"cuff closure");req(map.openLoops.some(l=>l.length===N&&l.every(i=>edge.includes(i))),"not cuff boundary");
  const width=map.positions_m[s.start+424][0]-map.positions_m[s.start+400][0];req(Math.abs(width-.24)<1e-9,"nominal cuff");
  return {...s,edge,up,root,nominal_perimeter_m:width};
 });
 // Fit trim to actual welded cuff. Source points must be in canonical welded order, metres.
 // Cross-section profile attaches at exact cuff edge; extension proceeds toward proximal existing sleeve.
 function fit(W,s){
  const edge=s.edge.map(i=>W[i]),up=s.up.map(i=>W[i]),root=s.root.map(i=>W[i]),c=mean(edge),ax=unit(sub(mean(up),c)),P=[],UV=[],F=[],arcs=[0];let minAdvance=Infinity,maxEdge=0;
  for(let i=0;i<N;i++){arcs.push(arcs.at(-1)+len(sub(edge[(i+1)%N],edge[i])));minAdvance=Math.min(minAdvance,dot(sub(up[i],edge[i]),ax));maxEdge=Math.max(maxEdge,len(sub(edge[(i+1)%N],edge[i])))}
  req(arcs.at(-1)>.12&&arcs.at(-1)<.36&&minAdvance>.012&&maxEdge<.04,"cuff topology/length unsuitable for trim");
  for(let j=0;j<profile.length;j++)for(let i=0;i<=N;i++){
   let k=i%N,a=edge[k],p=up[k],q=root[k],along=unit(sub(p,a)),tangent=unit(sub(edge[(k+1)%N],edge[(k+N-1)%N])),out=unit(cross(tangent,along));if(dot(out,sub(a,c))<0)out=mul(out,-1);
   const [advance,lift]=profile[j],f=advance/len(sub(p,a));req(f<=1.2,"short sleeve transition");
   let base=add(a,mul(sub(p,a),Math.min(f,1)));if(f>1)base=add(p,mul(unit(sub(q,p)),advance-len(sub(p,a))));
   const irregular=.00065*Math.sin(tau*k/N*3+(s.side==="negative_x"?.2:1.1))+.0004*Math.sin(tau*k/N*5+.8);
   const off=j===0?0:lift*(1+irregular/.004);
   P.push(add(base,mul(out,off)));UV.push([arcs[i]/.064,advance/.064]);
  }
  for(let j=0;j<profile.length-1;j++)for(let i=0;i<N;i++){let a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;F.push([a,b,c],[b,d,c])}
  // Orient whole strip outward using face-normal/radial dot; reject inconsistent folds.
  const signs=()=>F.map(f=>{let [a,b,d]=f.map(i=>P[i]),n=cross(sub(b,a),sub(d,a)),v=sub(mean([a,b,d]),c),rad=sub(v,mul(ax,dot(v,ax)));return {d:dot(n,rad),area:len(n)/2}});
  let q=signs();if(q.reduce((s,p)=>s+p.d,0)<0){F.forEach(f=>[f[1],f[2]]=[f[2],f[1]]);q=signs()}
  req(q.every(v=>v.area>1e-10&&v.d>0),"bad trim orientation");
  const maxAttachment=Math.max(...edge.map((v,i)=>len(sub(v,P[i]))));
  req(maxAttachment<1e-12,"cuff edge not preserved");
  return {P,UV,F,stats:{side:s.side,vertices:P.length,triangles:F.length,actual_cuff_perimeter_m:arcs.at(-1),max_attachment_error_m:maxAttachment,min_face_area_m2:Math.min(...q.map(v=>v.area)),min_proximal_advance_m:minAdvance}};
 }
 // Local physical-sized nominal geometry using the real flat circumference, not actual fitted coordinates.
 // This single authored trim prototype is an editable local shape, not the starter body.
 const nominal=Array.from({length:map.groups.length},()=>[0,0,0]);
 for(const s of specs){const radius=s.nominal_perimeter_m/tau;for(let j=0;j<N;j++){let a=tau*j/N,sign=s.side==="negative_x"?-1:1,x=sign*.10;const p=(y,r)=>[x+r*Math.cos(a),y,r*Math.sin(a)];nominal[s.edge[j]]=p(0,radius);nominal[s.up[j]]=p(.02375,radius+.001);nominal[s.root[j]]=p(.0475,radius+.003)}}
 const pieces=specs.map(s=>fit(nominal,s)),stats={status:"LOCAL_ROLL_TRIM_REVIEW_NOT_FITTED",map_blob:"caaaef0e49e63245dfebeb376d54fd713e3e81a1",pattern_blob:map.pattern_blob,profile_m:profile,nominal_test:pieces.map(p=>p.stats),limitations:"Nominal circular review geometry only. Fit function tested on nominal inputs; no actual drape or source skin. Trim is open attached overlay, not sewn/folded physical simulation or closed thickness. No collision, no actual crease compression, material render, rig or game approval."};
 return {specs,profile,pieces,stats,fit};
}
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';const [mapFile,stageFile,out]=process.argv.slice(2);if(!out)throw Error('usage: TUNIC_MAP.json WELDED_STAGE.json OUT');const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');const raw=readFileSync(mapFile);if(hash(raw)!=='caaaef0e49e63245dfebeb376d54fd713e3e81a1')throw Error('map pin');const d=JSON.parse(raw),x=build(d),s=JSON.parse(readFileSync(stageFile,'utf8'));if(s.schema!=='h08-canonical-welded-stage/1'||s.map_blob!==hash(raw)||s.basis!=='Blender metres Z up'||!(/^[0-9a-f]{40}$/).test(s.source_blob)||!(/^[0-9a-f]{40}$/).test(s.welded_obj_blob)||s.positions.length!==3934||!s.positions.every(p=>p.length===3&&p.every(Number.isFinite))||s.faces.length!==d.faces.length||s.faces.some((f,i)=>f.length!==3||f.some((v,j)=>v!==d.oldToNew[d.faces[i][j]])))throw Error('actual canonical welded stage required');const ps=x.specs.map(p=>x.fit(s.positions,p)),fmt=x=>x.toFixed(9);let obj='# H08 roll overlay; Blender Z up, metres; not approved\nmtllib roll.mtl\n',off=0;for(const p of ps){obj+=p.P.map(v=>'v '+v.map(fmt).join(' ')).join('\n')+'\n'+p.UV.map(v=>'vt '+v.map(fmt).join(' ')).join('\n')+'\n'+'g H08_Roll_'+p.stats.side+'\nusemtl H08_FlaxReview\n'+p.F.map(f=>'f '+f.map(i=>(i+off+1)+'/'+(i+off+1)).join(' ')).join('\n')+'\n';off+=p.P.length}mkdirSync(out,{recursive:true});writeFileSync(join(out,'roll.obj'),obj);writeFileSync(join(out,'receipt.json'),JSON.stringify({status:'STATIC_ROLL_OVERLAY_REVIEW_ONLY',source_blob:s.source_blob,welded_obj_blob:s.welded_obj_blob,parts:ps.map(p=>p.stats)},null,2)+'\n');
