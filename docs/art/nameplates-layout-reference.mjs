// NAMEPLATES-2 reference: pure screen-space candidate, no Three/DOM/server imports.
// Run node docs/art/nameplates-layout-reference.mjs. No live integration.
function layoutNameplates(input){
 const {width,height,actors,blocked=[],reticle,mode="family",setting="context",previous=[]}=input;
 const finite=n=>typeof n==="number"&&Number.isFinite(n);
 const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 const pri={target:100,boss:90,quest:80,companion:75,party:70,hostile:60,worker:40,villager:30,animal:10};
 const old=new Set(previous),occupied=blocked.map(x=>({...x})),out=[],ids=new Set();
 if(reticle&&finite(reticle.x)&&finite(reticle.y))occupied.push({x:reticle.x-23,y:reticle.y-23,w:46,h:46});
 const max=setting==="minimal"?4:setting==="all"?10:7;
 const candidates=actors.filter(a=>a.id&&a.name&&a.visible===true&&a.occluded!==true&&[a.x,a.y,a.distance].every(finite)&&a.distance>=0&&a.distance<=(a.target?35:a.kind==="boss"?45:a.kind==="party"?30:old.has(a.id)?21:18)).map(a=>({...a,rank:(a.target?pri.target:pri[a.kind]||0)+(old.has(a.id)?2:0)})).sort((a,b)=>b.rank-a.rank||a.distance-b.distance||String(a.id).localeCompare(String(b.id)));
 for(const a of candidates){
  if(out.length>=max)break;if(ids.has(a.id))continue;ids.add(a.id);
  if(setting==="minimal"&&!a.target&&!["boss","quest","party","companion"].includes(a.kind))continue;
  if(a.kind==="animal"&&!a.target)continue;
  if(a.kind==="hostile"&&!a.target&&!a.inCombat)continue;
  const validHp=finite(a.hp)&&finite(a.hpMax)&&a.hpMax>0;
  const validCalm=finite(a.calm)&&finite(a.calmMax)&&a.calmMax>0;
  const hostile=["boss","hostile","animal"].includes(a.kind);
  const useCalm=mode!=="hardcore"&&hostile;
  const fraction=useCalm?(validCalm?a.calm/a.calmMax:null):(validHp?a.hp/a.hpMax:null);
  const showBar=fraction!==null&&!a.offline&&(a.target||a.inCombat||a.kind==="boss"||fraction<.999);
  const label=Array.from(String(a.name)).slice(0,30).join("");
  const hasLevel=Number.isSafeInteger(a.level)&&a.level>0;
  const role=a.target&&a.role?Array.from(String(a.role)).slice(0,32).join(""):null;
  const w=Math.min(176,Math.max(64,Math.ceil(a.nameWidth||label.length*6)+(hasLevel?36:0)+12,role?role.length*6+12:0));
  const h=18+(role?13:0)+(showBar?7:0);
  // Only vertically adjust <= 12px; never push a label onto a different actor.
  let found=null;
  for(const offset of [0,-6,-12]){
   const b={x:Math.round(a.x-w/2),y:Math.round(a.y-h-8+offset),w,h};
   if(b.x<8||b.x+b.w>width-8||b.y<8||b.y+b.h>height-8||occupied.some(o=>overlap(o,b)))continue;
   found=b;break
  }
  if(!found)continue;
  occupied.push(found);out.push({id:a.id,name:label,level:hasLevel?a.level:null,role,rect:found,bar:showBar?{kind:useCalm?"calm":"hp",fraction:Math.max(0,Math.min(1,fraction))}:null,style:a.offline?"offline":a.kind,target:!!a.target});
 }
 return out
}
function testLayout(){
 let pass=0;const ok=(v,m)=>{if(!v)throw Error(m);pass++};const actor=(id,kind,x,y,extra={})=>({id,kind,x,y,distance:8,name:id,visible:true,...extra});
 const base={width:956,height:440,blocked:[{x:0,y:0,w:260,h:65},{x:800,y:310,w:156,h:130}],reticle:{x:478,y:220},mode:"family"};
 const data=[actor("Marta","quest",180,150,{hp:80,hpMax:100,level:15}),actor("Wolf","hostile",500,170,{target:true,calm:25,calmMax:100,hp:30,hpMax:100}),actor("Unknown","worker",320,150),actor("Behind","party",700,170,{occluded:true}),actor("Far","villager",700,210,{distance:40}),actor("Rabbit","animal",720,180),actor("Offline","party",700,260,{offline:true,hp:1,hpMax:100})];
 const a=layoutNameplates({...base,actors:data});ok(a[0].id==="Wolf","target priority");ok(a[0].bar.kind==="calm"&&a[0].bar.fraction===.25,"real calm");ok(a.find(x=>x.id==="Marta").bar.fraction===.8,"real health");ok(a.find(x=>x.id==="Unknown").bar===null,"no invented hp");ok(a.find(x=>x.id==="Offline").bar===null,"offline no hp");ok(!a.some(x=>["Behind","Far","Rabbit"].includes(x.id)),"visibility");
 const hard=layoutNameplates({...base,mode:"hardcore",actors:data});ok(hard[0].bar.kind==="hp"&&hard[0].bar.fraction===.3,"hardcore hp");
 const crowd=Array.from({length:50},(_,i)=>actor("npc"+i,"villager",100+(i%10)*75,100+Math.floor(i/10)*45));crowd.push(actor("focus","worker",420,150,{target:true,name:"Длинное имя работника",role:"Кузнец",hp:50,hpMax:100,level:150}));
 const b=layoutNameplates({...base,actors:crowd});ok(b.length<=7&&b[0].id==="focus","budget/priority");
 const inter=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 ok(b.every((x,i)=>b.slice(i+1).every(y=>!inter(x.rect,y.rect))),"no overlaps");ok(b.every(x=>base.blocked.every(z=>!inter(x.rect,z))),"no HUD overlap");
 ok(JSON.stringify(b)===JSON.stringify(layoutNameplates({...base,actors:crowd.slice().reverse()})),"determinism");
 ok(layoutNameplates({...base,actors:[actor("bad","boss",200,200,{hp:NaN,hpMax:100})]})[0].bar===null,"invalid hp");
 ok(layoutNameplates({...base,actors:[actor("near","villager",400,140,{distance:20})]}).length===0,"enter cutoff");
 ok(layoutNameplates({...base,previous:["near"],actors:[actor("near","villager",400,140,{distance:20})]}).length===1,"hysteresis");
 ok(layoutNameplates({...base,actors:[actor("center","worker",478,242,{target:true})]}).length===0,"reticle excluded");
 return pass
}
console.log("nameplate assertions:",testLayout());
export {layoutNameplates,testLayout};
