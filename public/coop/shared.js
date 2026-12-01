/* Wild Trail — Frontier: rules shared by the browser client and the server. */
(function(root){
'use strict';
const F={};
F.GRID=3;
F.RES=['wood','stone','fiber'];
F.CARRY=150;
F.RADIUS=[0,20,32,48,70];
F.MAXPIECES=[0,30,80,160,300];
F.NODE_RES={tree:'wood',rock:'stone',fiber:'fiber'};
F.NODE_USES=3;
F.BASE_YIELD={wood:4,stone:3,fiber:3};
F.SAFE_RADIUS=35;
/* places where nothing can be built or gathered (per map). Moontrail: Mirror Lake, Silverfen Marsh pond and the Moonriver channel (see maps/moontrail/living-world.js). */
F.EXCL={moontrail:[{x:0,z:90,r:72},{x:300,z:300,r:52},{x:-30,z:-200,r:14},{x:-20,z:-135,r:14},{x:-10,z:-70,r:15},{x:0,z:-5,r:15},{x:10,z:60,r:16}]};
F.blocked=function(map,x,z){const e=F.EXCL[map];if(!e)return false;for(const b of e)if(Math.hypot(x-b.x,z-b.z)<b.r)return true;return false;};
F.PIECES={
  banner:{kind:'free',cost:{wood:15,fiber:5},ru:'Флаг лагеря',en:'Camp banner',ico:'🚩'},
  campfire:{kind:'free',cost:{wood:5,stone:3},ru:'Костёр',en:'Campfire',ico:'🔥'},
  foundation:{kind:'cell',cost:{wood:8},ru:'Фундамент',en:'Foundation',ico:'🟫'},
  wall:{kind:'edge',cost:{wood:6},ru:'Стена',en:'Wall',ico:'🧱'},
  door:{kind:'edge',cost:{wood:8,fiber:2},ru:'Дверь',en:'Door',ico:'🚪'},
  roof:{kind:'cell',cost:{wood:6,stone:2},ru:'Крыша',en:'Roof',ico:'🛖'},
  chest:{kind:'free',cost:{wood:10},ru:'Сундук',en:'Chest',ico:'🧰'},
  bench:{kind:'free',cost:{wood:20,stone:10},ru:'Верстак',en:'Workbench',ico:'🔨'}
};
F.UPGRADE={
  2:{cost:{wood:40,stone:25,fiber:10},bench:true,pieces:0},
  3:{cost:{wood:90,stone:60,fiber:30},bench:true,chest:true,pieces:12},
  4:{cost:{wood:200,stone:140,fiber:60},bench:true,chest:true,pieces:40}
};
F.TOOLS={
  axe:{ru:'Топор',en:'Axe',res:'wood',lv:[null,{cost:{wood:10,stone:6},mult:1.75},{cost:{wood:25,stone:20},mult:2.5}]},
  pick:{ru:'Кирка',en:'Pickaxe',res:'stone',lv:[null,{cost:{wood:8,stone:8},mult:1.75},{cost:{wood:20,stone:25},mult:2.5}]}
};
F.CLAN_COLORS=[0xd9534f,0x3f7fd8,0x2aa36b,0xe8a53a,0x8a4fd6,0xe27aa8,0x3fb7c9,0x9aa63a];
F.CHAT=[
 {ru:'Привет! 👋',en:'Hi! 👋'},{ru:'Иди сюда!',en:'Come here!'},{ru:'Нужна помощь',en:'Need help'},
 {ru:'Строим здесь',en:'Building here'},{ru:'Меняемся?',en:'Trade?'},{ru:'Осторожно, чужие!',en:'Watch out, outsiders!'},
 {ru:'Спасибо! ❤️',en:'Thanks! ❤️'},{ru:'Ура! 🎉',en:'Yay! 🎉'}
];
F.mulberry=function(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
F.genNodes=function(seed,map){
  const r=F.mulberry(seed>>>0),out=[],centers=[];
  for(let i=0;i<16;i++){const a=r()*6.283,d=70+r()*260;centers.push([Math.cos(a)*d,Math.sin(a)*d,r()]);}
  let id=0;
  const push=(type,x,z)=>{if(F.blocked(map,x,z)){id++;return;}out.push({id:id++,type,x:Math.round(x*10)/10,z:Math.round(z*10)/10,s:Math.round((.8+r()*.5)*100)/100,a:Math.round(r()*628)/100});};
  for(let i=0;i<260;i++){
    const c=centers[Math.floor(r()*centers.length)],g=()=>(r()+r()+r()-1.5)*34;
    const x=c[0]+g(),z=c[1]+g(),d=Math.hypot(x,z);
    const t=c[2]<.55?'tree':c[2]<.78?'rock':'fiber';
    const v=r(),type=v<.2?'fiber':v<.35?(t==='tree'?'rock':'tree'):t;
    if(d<45||d>420)continue;
    push(type,x,z);
  }
  for(let i=0;i<120;i++){const a=r()*6.283,d=50+Math.sqrt(r())*340,t=r();push(t<.5?'tree':t<.75?'rock':'fiber',Math.cos(a)*d,Math.sin(a)*d);}
  return out;
};
F.friend=(a,b)=>!!a&&!!b&&(a.owner===b.owner||(!!a.clan&&a.clan===b.clan));
F.rad=lv=>F.RADIUS[Math.max(1,Math.min(4,lv|0))];
F.snap=function(type,x,z,rot){
  const P=F.PIECES[type],G=F.GRID;
  if(P.kind==='cell'){return {x:Math.round(x/G)*G,z:Math.round(z/G)*G,rot:0};}
  if(P.kind==='edge'){const cx=Math.round(x/G)*G,cz=Math.round(z/G)*G,dx=x-cx,dz=z-cz;
    if(Math.abs(dx)>Math.abs(dz))return {x:cx+(dx>=0?1:-1)*G/2,z:cz,rot:1};
    return {x:cx,z:cz+(dz>=0?1:-1)*G/2,rot:0};}
  return {x:Math.round(x*2)/2,z:Math.round(z*2)/2,rot:((rot|0)%4+4)%4};
};
F.slotKey=function(type,x,z,rot){const k=F.PIECES[type].kind;
  if(k==='cell')return 'c:'+x+':'+z;if(k==='edge')return 'e:'+x+':'+z+':'+rot;return null;};
F.territoryAt=function(banners,x,z){let best=null,bd=1e9;
  for(const b of banners){const d=Math.hypot(b.x-x,b.z-z)-F.rad(b.level);if(d<=0&&d<bd){bd=d;best=b;}}return best;};
F.countPieces=function(structs,b){let n=0;const R=F.rad(b.level);for(const s of structs)if(s.type!=='banner'&&Math.hypot(s.x-b.x,s.z-b.z)<=R)n++;return n;};
F.hasNear=function(structs,b,type){const R=F.rad(b.level);for(const s of structs)if(s.type===type&&Math.hypot(s.x-b.x,s.z-b.z)<=R&&F.friend(s,b))return true;return false;};
/* returns null when the piece may be placed, otherwise an error code */
F.checkPlace=function(w,who,type,x,z,rot){
  const P=F.PIECES[type];if(!P||!isFinite(x)||!isFinite(z))return 'bad';
  if(Math.hypot(x,z)<F.SAFE_RADIUS)return 'safe';
  if(F.blocked(w.map,x,z))return 'water';
  if(type==='banner'){
    if(w.banners.filter(b=>F.friend(b,who)).length>=3)return 'maxbanners';
    for(const b of w.banners){const d=Math.hypot(b.x-x,b.z-z),fr=F.friend(b,who);
      if(d<(fr?F.rad(1)+F.rad(b.level)*.6:F.rad(1)+F.rad(b.level)+8))return fr?'tooclose':'enemy_near';}
    return null;
  }
  const t=F.territoryAt(w.banners,x,z);
  if(!t)return 'noland';
  if(!F.friend(t,who))return 'enemy_land';
  if(F.countPieces(w.structs,t)>=F.MAXPIECES[t.level])return 'limit';
  const key=F.slotKey(type,x,z,rot);
  for(const s of w.structs){
    if(key&&F.slotKey(s.type,s.x,s.z,s.rot)===key){
      if((type==='door'&&s.type==='wall')||(type==='wall'&&s.type==='door'&&false))continue;
      return 'occupied';}
    if(P.kind==='free'&&F.PIECES[s.type].kind==='free'&&Math.hypot(s.x-x,s.z-z)<1.6)return 'occupied';
  }
  if(type==='roof'){let ok=false;for(const s of w.structs)if(s.type==='foundation'&&s.x===x&&s.z===z){ok=true;break;}if(!ok)return 'needfound';}
  return null;
};
F.afford=(inv,cost)=>{for(const k in cost)if((inv[k]|0)<cost[k])return false;return true;};
F.pay=(inv,cost)=>{for(const k in cost)inv[k]=(inv[k]|0)-cost[k];};
F.refund=cost=>{const o={};for(const k in cost)o[k]=Math.floor(cost[k]/2);return o;};
F.yieldFor=function(tools,res){const mult=res==='wood'?(tools.axe?F.TOOLS.axe.lv[tools.axe].mult:1):res==='stone'?(tools.pick?F.TOOLS.pick.lv[tools.pick].mult:1):1;
  return Math.max(1,Math.round(F.BASE_YIELD[res]*mult));};
F.empireScore=function(structs,owner,clan){let sc=0;for(const s of structs){if(clan?s.clan===clan:s.owner===owner&&!s.clan){sc+=s.type==='banner'?100*s.level:5;}}return sc;};
root.COOPSHARED=F;
})(typeof window!=='undefined'?window:globalThis);
