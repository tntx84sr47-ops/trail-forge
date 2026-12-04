// MOBILE-SAFETY: pure CSS-pixel layout, not a game input handler.
function layoutCombat(input){
 const ids=["action","fire","aim","jump","crouch","party"],fail=reason=>({ok:false,reason});
 const finite=Number.isFinite, valid=r=>r&&[r.x,r.y,r.w,r.h].every(finite)&&r.w>0&&r.h>0;
 if(!input||!valid(input.viewport)||!Array.isArray(input.buttons)||!input.buttons.length||input.buttons.length>6||!Array.isArray(input.reserved)||input.reserved.length>24||!input.reserved.every(valid))return fail("invalid-input");
 const {viewport:v}=input;const inset=input.insets??{},pad=8,gap=6;
 if(!["left","right","top","bottom"].every(k=>finite(inset[k]??0)&&(inset[k]??0)>=0))return fail("invalid-insets");
 const safe={x:v.x+(inset.left??0)+pad,y:v.y+(inset.top??0)+pad,w:v.w-(inset.left??0)-(inset.right??0)-2*pad,h:v.h-(inset.top??0)-(inset.bottom??0)-2*pad};
 if(safe.w<44||safe.h<44)return fail("viewport-too-small");
 const seen=new Set();for(const b of input.buttons){if(!b||!ids.includes(b.id)||seen.has(b.id)||!finite(b.size)||b.size<=0)return fail("invalid-button");seen.add(b.id);}
 const buttons=input.buttons.slice().sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
 const overlap=(a,b,p=0)=>a.x<b.x+b.w+p&&a.x+a.w+p>b.x&&a.y<b.y+b.h+p&&a.y+a.h+p>b.y;
 const contains=(a,b)=>b.x>=a.x-1e-6&&b.y>=a.y-1e-6&&b.x+b.w<=a.x+a.w+1e-6&&b.y+b.h<=a.y+a.h+1e-6;
 // Keep the primary cluster in the outer half; never silently move controls across the reticle.
 const zoneWidth=Math.min(safe.w*.45,Math.max(220,safe.w*.32));
 const zone={x:input.leftHand?safe.x:safe.x+safe.w-zoneWidth,y:safe.y,w:zoneWidth,h:safe.h};
 const factors=[1,.9,.8,.7,.6];
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 let attempts=0;
 for(const factor of factors){
  const list=buttons.map(b=>({...b,size:Math.max(44,Math.min(100,b.size*factor))}));
  const maxSize=Math.max(...list.map(b=>b.size));const step=maxSize+gap;
  const placed=[];
  for(let i=0;i<list.length;i++){
   const b=list[i],s=b.size;
   const preferred=b.preferred&&finite(b.preferred.x)&&finite(b.preferred.y)?b.preferred:null;
   const desired=preferred??{x:input.leftHand?zone.x+s/2+(i%3)*step:zone.x+zone.w-s/2-(i%3)*step,y:zone.y+zone.h-s/2-Math.floor(i/3)*step};
   const cx=clamp(desired.x,zone.x+s/2,zone.x+zone.w-s/2),cy=clamp(desired.y,zone.y+s/2,zone.y+zone.h-s/2);
   const candidates=[];const keys=new Set();
   function add(x,y){const r={x:x-s/2,y:y-s/2,w:s,h:s};const k=r.x.toFixed(3)+":"+r.y.toFixed(3);if(keys.has(k))return;keys.add(k);
    if(!contains(zone,r)||input.reserved.some(o=>overlap(r,o,gap))||placed.some(o=>overlap(r,o,gap)))return;
    const cost=(x-cx)**2+(y-cy)**2;candidates.push({...r,id:b.id,cost});}
   add(cx,cy);
   // Bounded deterministic grid, plus exact zone edges for narrow screens.
   for(let y=zone.y+s/2;y<=zone.y+zone.h-s/2+1e-6;y+=12)for(let x=zone.x+s/2;x<=zone.x+zone.w-s/2+1e-6;x+=12)add(x,y);
   for(let y=zone.y+s/2;y<=zone.y+zone.h-s/2+1e-6;y+=12){add(zone.x+s/2,y);add(zone.x+zone.w-s/2,y)}
   for(let x=zone.x+s/2;x<=zone.x+zone.w-s/2+1e-6;x+=12)add(x,zone.y+zone.h-s/2);
   add(zone.x+zone.w-s/2,zone.y+zone.h-s/2);
   attempts+=keys.size;
   candidates.sort((a,b)=>a.cost-b.cost||b.y-a.y||(input.leftHand?a.x-b.x:b.x-a.x));
   if(!candidates.length)break;
   const {cost,...chosen}=candidates[0];placed.push(chosen);
  }
  if(placed.length===list.length)return {ok:true,safe,zone,buttons:placed,factor,attempts};
 }
 // Never hide a control to make a fit look successful. Caller must offer reset/compact layout.
 return {ok:false,reason:"no-safe-fit",safe,zone,attempts};
}
function testLayout(){
 let checks=0,cases=0,maxAttempts=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 const vp=[[956,440],[874,402],[844,390],[812,375],[667,320]];
 const size=[76,52,52,56,46,46],ids=["action","fire","aim","jump","crouch","party"];
 const intersect=(a,b)=>a.x<b.x+b.w-1e-6&&a.x+a.w>b.x+1e-6&&a.y<b.y+b.h-1e-6&&a.y+a.h>b.y+1e-6;
 for(const [w,h] of vp)for(const leftHand of [false,true])for(const scale of [.8,1,1.3,1.625])for(const scenario of ["default","same","stale","ranged-off"]){
  const safe={left:47,right:47,top:0,bottom:21},reserved=[{x:w/2-115,y:h-65,w:230,h:45},{x:leftHand?52:w-198,y:10,w:146,h:52},{x:w/2-18,y:h/2-18,w:36,h:36}];
  const buttons=ids.map((id,i)=>({id,size:size[i]*scale,...(scenario==="same"?{preferred:{x:w/2,y:h/2}}:scenario==="stale"?{preferred:{x:1e5,y:-1e5}}:{})})).filter(b=>scenario!=="ranged-off"||!["fire","aim"].includes(b.id));
  const p={viewport:{x:0,y:0,w,h},insets:safe,leftHand,reserved,buttons};
  const result=layoutCombat(p);cases++;ok(result.ok,"fit "+JSON.stringify({w,h,leftHand,scale,scenario,result}));maxAttempts=Math.max(maxAttempts,result.attempts);
  ok(result.buttons.length===buttons.length,"no hidden");
  ok(JSON.stringify(result)===JSON.stringify(layoutCombat(p)),"determinism");
  for(const b of result.buttons){ok(b.w>=44&&b.h>=44,"target");ok(b.x>=result.safe.x-1e-6&&b.y>=result.safe.y-1e-6&&b.x+b.w<=result.safe.x+result.safe.w+1e-6&&b.y+b.h<=result.safe.y+result.safe.h+1e-6,"safe");
  ok(!reserved.some(o=>intersect(b,o)),"reserved");ok(!result.buttons.some(o=>o!==b&&intersect(b,o)),"overlap");}
 }
 ok(!layoutCombat({viewport:{x:0,y:0,w:50,h:40},buttons:[{id:"action",size:44}],reserved:[]}).ok,"tiny screen");
 ok(!layoutCombat({viewport:{x:0,y:0,w:844,h:390},buttons:[{id:"action",size:44}],reserved:[{x:0,y:0,w:844,h:390}]}).ok,"blocked");
 ok(!layoutCombat({viewport:{x:0,y:0,w:844,h:390},buttons:[{id:"action",size:NaN}],reserved:[]}).ok,"invalid");
 return {cases,checks,maxAttempts};
}
export {layoutCombat,testLayout};
