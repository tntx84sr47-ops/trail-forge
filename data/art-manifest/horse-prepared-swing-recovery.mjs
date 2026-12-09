// M33-A exact swing recovery geometry preparation; immutable input contract.
export function createPreparedSwingRecovery(makeBase,contact,trunk,legs){
 const ids=['FL','FR','HL','HR'],len=v=>Math.hypot(...v),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=v=>v.map(x=>x/len(v)),valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),base=makeBase(contact,trunk);
 let frames=0,recovered=0,candidates=0,localBuilds=0;
 function stats(){return {frames,recovered,candidates,localBuilds};}
 function solve(f,options={}){
  frames++;
  const original=base.solve(f,options);
  if(original.ok||original.reason!=='joint-limited pose unavailable')return original;
  const c=contact.frame(f,options.contact);if(!c.ok)return original;
  const active=ids.filter(id=>{const x=f.feet[id],a=c.contacts[id];return a.weight<1&&valid(x.ground)&&valid(x.raw.normal)&&x.raw.normal[1]>0.5;});
  if(!active.length)return original;
  const pre={};for(const l of legs){const id=l.id,a=c.contacts[id],raw=f.feet[id].raw,t=contact.toLocal(a.center,a.normal,f.root,f.yaw);localBuilds++;pre[id]={t,before:[...t.center]};if(active.includes(id)){const g=contact.toLocal(f.feet[id].ground,raw.normal,f.root,f.yaw),ground=g.center,n=unit(g.normal),free=contact.toLocal(raw.center,raw.normal,f.root,f.yaw).center;localBuilds+=2;Object.assign(pre[id],{ground,n,free,weight:1-a.weight,originalClear:dot(sub(t.center,ground),n)});}}
  // Keep original candidates first; only broaden search when those fail.
  for(const retain of [1,.75,.5,.25,0])for(const shift of (retain===1?[.04,.08,.12,.16]:[.04,.08,.12,.16,.19]))for(const lower of (retain===1?[0,.04,.08,.12]:[0,.04,.08,.12,.16])){
   candidates++;const targets={},adjustments={};let maxShift=0,unsafe=false;
   for(const l of legs){const id=l.id,{t:initial,before}=pre[id],t={...initial,center:[...initial.center]};
    if(active.includes(id)){
     const {ground,n,weight,originalClear,free}=pre[id];
     t.center=t.center.map((x,i)=>x+(free[i]-x)*(1-retain));
     const dx=Math.max(-shift,Math.min(shift,l.hip[0]+l.sole[0]-t.center[0]))*weight;
     const d=[dx,-dx*n[0]/n[1],0],clear=dot(sub(t.center,ground),n),dy=Math.min(lower*weight,Math.max(0,clear-.025))/n[1];
     t.center=t.center.map((x,i)=>x+d[i]-(i===1?dy:0));
     const movement=len(sub(t.center,before)),clearAfter=dot(sub(t.center,ground),n);
     if(movement>.20+1e-9||clearAfter<Math.min(originalClear,.025)-1e-9){unsafe=true;break;}
     maxShift=Math.max(maxShift,movement);adjustments[id]={movement,clearanceBefore:originalClear,clearanceAfter:clearAfter};
    }
    targets[id]=t;
   }
   if(unsafe)continue;
   const p=trunk.solve(targets,f.preferredY,options.trunk);
   if(p.ok){recovered++;return {ok:true,pose:p,contacts:c.contacts,targets,blendRetention:0,quality:'swing-adjusted',maxShift,adjustments};}
  }
  return original;
 }
 return {solve,stats};
}

