/* Wild Trail — Frontier client (starts from zero: gather → find a spot → plant a banner → build → grow an empire, with or against other players) */
(function(){
'use strict';
const WT=window.WT,F=window.COOPSHARED;
if(!WT||!F)return;
const {THREE,scene,camera,H}=WT;
const L=(ru,en)=>WT.LANG==='ru'?ru:en;
const $=s=>document.querySelector(s);
const FR=window.COOP={active:false};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const D2=Math.PI*2;
let ws=null,ui=null,group=null,ready=false,reconnect=0,lastSend=0,lastMoveKey='';
const S={me:null,seed:0,nodes:[],dead:new Set(),banners:[],structs:[],clans:[],cfg:{},players:new Map(),sel:null,rot:0,target:null,sheet:null,
  contest:{},survey:null,lb:[],chests:{},bubbles:{},holding:false,lastGather:0};
const P={x:0,z:0,yaw:0,pitch:-.05,mv:0,bob:0};
const input={keys:new Set(),jx:0,jy:0,joyId:null,lookId:null,lx:0,ly:0};
const ERR={
  far:['Слишком далеко','Too far'],depleted:['Уже пусто — вырастет позже','Empty — it will regrow'],full:['Сумка полна','Bag is full'],poor:['Не хватает ресурсов','Not enough resources'],
  safe:['Рядом с вышкой строить нельзя','No building near the tower'],noland:['Нужна территория: сначала поставьте флаг','Needs territory: plant a banner first'],
  enemy_land:['Это чужая территория','This is someone else’s territory'],enemy_near:['Слишком близко к чужому флагу','Too close to another banner'],
  tooclose:['Слишком близко к вашему флагу','Too close to your own banner'],maxbanners:['Максимум 3 флага','Max 3 banners'],limit:['Достигнут лимит построек. Улучшите флаг','Build limit reached. Upgrade the banner'],
  occupied:['Место занято','Spot is taken'],needfound:['Крыше нужен фундамент','A roof needs a foundation'],maxlevel:['Уже максимум','Already max level'],
  needbench:['Нужен верстак рядом','Needs a workbench nearby'],needchest:['Нужен сундук на территории','Needs a chest in the territory'],needpieces:['Нужно больше построек','Needs more buildings'],
  inclan:['Вы уже в клане','You are already in a clan'],badname:['Слишком короткое имя','Name is too short'],noclan:['Клан с таким кодом не найден','No clan with that code'],clanfull:['В клане нет мест','Clan is full'],
  steep:['Склон слишком крутой','Slope is too steep'],water:['Здесь вода — строить нельзя','Water here — no building'],bad:['Нельзя','Not allowed']
};
const errText=k=>{const e=ERR[k];return e?L(e[0],e[1]):k;};
const RES_ICO={wood:'🪵',stone:'🪨',fiber:'🌾'};
const RES_NAME={wood:['дерево','wood'],stone:['камень','stone'],fiber:['волокно','fiber']};
const costHtml=(cost,inv)=>Object.keys(cost).map(k=>`<b class="${(inv&&(inv[k]|0)<cost[k])?'bad':''}">${RES_ICO[k]}${cost[k]}</b>`).join(' ');
const hash=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return Math.abs(h);};
const myW=()=>({owner:S.me&&S.me.id,clan:S.me&&S.me.clan||null});
const friend=o=>F.friend(o,myW());
const clanOf=id=>S.clans.find(c=>c.id===id);
const colorOf=o=>{if(o.clan){const c=clanOf(o.clan);if(c)return F.CLAN_COLORS[c.color%8];}return F.CLAN_COLORS[hash(o.owner||o.id)%8];};

/* ---------- materials & piece models ---------- */
const MAT={};
const mat=(k,c,o)=>MAT[k]||(MAT[k]=new THREE.MeshLambertMaterial(Object.assign({color:c},o||{})));
const box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x||0,y||0,z||0);return o;};
function buildPiece(type,o){
  o=o||{};const g=new THREE.Group();const gm=o.mat;
  const M=(k,c)=>gm||mat(k,c);
  switch(type){
    case 'foundation':g.add(box(3,.5,3,M('wood',0xb58a58),0,0,0));g.add(box(2.7,.06,2.7,M('wood2',0x9a7244),0,.27,0));break;
    case 'wall':g.add(box(3,2.8,.28,M('wallw',0xc99a62),0,1.2,0));g.add(box(3.05,.16,.34,M('wood2',0x8e6238),0,2.62,0));g.add(box(3.05,.16,.34,M('wood2',0x8e6238),0,.1,0));break;
    case 'door':g.add(box(.3,2.8,.3,M('wood2',0x8e6238),-1.35,1.2,0));g.add(box(.3,2.8,.3,M('wood2',0x8e6238),1.35,1.2,0));g.add(box(3,.6,.28,M('wallw',0xc99a62),0,2.3,0));
      g.add(box(1.25,2.1,.12,M('door',o.friend?0x9a6a3a:0x5a3a22),0,1.0,0));g.add(box(.1,.1,.18,M('gold',0xe8c56a),.45,1.0,0));break;
    case 'roof':g.add(box(3.5,.25,3.5,M('roof',0x8a4f33),0,2.75,0));g.add(box(3.6,.12,3.6,M('roof2',0x6e3d26),0,2.9,0));break;
    case 'chest':g.add(box(1.1,.6,.7,M('chest',0x8b5a2b),0,.3,0));g.add(box(1.14,.2,.74,M('chest2',0x6e431f),0,.7,0));g.add(box(.18,.84,.76,M('gold',0xe8c56a),0,.45,0));break;
    case 'bench':g.add(box(2,.15,.9,M('wallw',0xc99a62),0,.9,0));for(const sx of[-.9,.9])for(const sz of[-.35,.35])g.add(box(.12,.9,.12,M('wood2',0x8e6238),sx,.45,sz));g.add(box(.3,.25,.3,M('iron',0x6b7078),.6,1.1,0));g.add(box(.6,.1,.4,M('iron',0x6b7078),-.4,1.0,0));break;
    case 'campfire':{for(let i=0;i<7;i++){const a=i/7*D2;g.add(box(.3,.22,.3,M('stone',0x8a8578),Math.cos(a)*.55,.11,Math.sin(a)*.55));}
      const fl=new THREE.Mesh(new THREE.ConeGeometry(.3,.95,6),gm||new THREE.MeshBasicMaterial({color:0xff9a2a}));fl.position.y=.55;fl.userData.flame=true;g.add(fl);
      const lg=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.8,5),M('wood2',0x8e6238));lg.rotation.z=Math.PI/2;lg.position.y=.12;g.add(lg);break;}
    case 'banner':{const col=o.color||0xd9534f;
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,5.6,6),M('pole',0x6e431f));pole.position.y=2.8;g.add(pole);
      g.add(box(1.1,.4,1.1,M('stone',0x8a8578),0,.2,0));
      const fl=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.05),gm||new THREE.MeshLambertMaterial({color:col,side:THREE.DoubleSide}));fl.position.set(.9,4.75,0);fl.userData.flag=true;g.add(fl);
      for(let i=0;i<(o.level||1);i++){const orb=new THREE.Mesh(new THREE.SphereGeometry(.15,6,5),M('gold',0xe8c56a));orb.position.set(0,5.75+i*.3,0);g.add(orb);}
      break;}
  }
  return g;
}
function poseOf(s){const k=F.PIECES[s.type].kind;
  return {x:s.x,z:s.z,y:H(s.x,s.z),ry:k==='edge'?(s.rot?Math.PI/2:0):k==='free'?s.rot*Math.PI/2:0};}

/* ---------- world visuals ---------- */
let nodeMeshes=null,structMeshes=new Map(),ringMeshes=[],plates=null,survey=null,ghost=null,ghostMat=null;
const dummy=new THREE.Object3D();
function buildNodes(){
  if(nodeMeshes){nodeMeshes.all.forEach(m=>{group.remove(m);m.geometry.dispose();});}
  const T=S.nodes.filter(n=>n.type==='tree'),R=S.nodes.filter(n=>n.type==='rock'),Fi=S.nodes.filter(n=>n.type==='fiber');
  const mk=(geo,m,n)=>{const im=new THREE.InstancedMesh(geo,m,Math.max(1,n));im.frustumCulled=false;group.add(im);return im;};
  nodeMeshes={trunk:mk(new THREE.CylinderGeometry(.16,.24,2.2,6),mat('trunk',0x6b4a2a),T.length),crown:mk(new THREE.ConeGeometry(1.4,3.4,7),mat('crown',0x2f7a3c),T.length),
    rock:mk(new THREE.IcosahedronGeometry(1,0),mat('rock',0x8d8a82),R.length),fiber:mk(new THREE.ConeGeometry(.38,1.1,5),mat('fiber',0xc8c75a),Fi.length),idx:{}};
  nodeMeshes.all=[nodeMeshes.trunk,nodeMeshes.crown,nodeMeshes.rock,nodeMeshes.fiber];
  T.forEach((n,i)=>nodeMeshes.idx[n.id]=['t',i]);R.forEach((n,i)=>nodeMeshes.idx[n.id]=['r',i]);Fi.forEach((n,i)=>nodeMeshes.idx[n.id]=['f',i]);
  S.nodes.forEach(n=>setNode(n.id,false));
  for(const m of nodeMeshes.all)m.instanceMatrix.needsUpdate=true;
}
function setNode(id,upd){
  const n=S.nodes[id],ix=nodeMeshes&&nodeMeshes.idx[id];if(!n||!ix)return;const dead=S.dead.has(id),y=H(n.x,n.z),s=n.s;
  const put=(im,i,px,py,pz,sx,sy,sz,ry)=>{dummy.position.set(px,py,pz);dummy.rotation.set(0,ry||0,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);};
  if(ix[0]==='t'){put(nodeMeshes.trunk,ix[1],n.x,y+(dead?.35:1.1)*s,n.z,s,dead?.3*s:s,s,n.a);put(nodeMeshes.crown,ix[1],n.x,y+3.4*s,n.z,dead?.001:s,dead?.001:s,dead?.001:s,n.a);}
  else if(ix[0]==='r')put(nodeMeshes.rock,ix[1],n.x,y+(dead?.12:.45)*s,n.z,(dead?.3:1.1)*s,(dead?.2:.75)*s,(dead?.3:.95)*s,n.a);
  else put(nodeMeshes.fiber,ix[1],n.x,y+(dead?.1:.5)*s,n.z,dead?.25:s,dead?.2:s,dead?.25:s,n.a);
  if(upd){const im=ix[0]==='t'?[nodeMeshes.trunk,nodeMeshes.crown]:ix[0]==='r'?[nodeMeshes.rock]:[nodeMeshes.fiber];im.forEach(m=>m.instanceMatrix.needsUpdate=true);}
}
function addStructVisual(s){
  removeStructVisual(s.id);
  const col=colorOf(s),p=poseOf(s),g=buildPiece(s.type,{color:col,level:s.level,friend:friend(s)});
  g.position.set(p.x,p.y,p.z);g.rotation.y=p.ry;group.add(g);structMeshes.set(s.id,g);
}
function removeStructVisual(id){const g=structMeshes.get(id);if(g){group.remove(g);structMeshes.delete(id);}}
function rebuildRings(){
  ringMeshes.forEach(r=>{group.remove(r);r.geometry.dispose();});ringMeshes=[];
  for(const b of S.banners){const R=F.rad(b.level),n=Math.max(24,Math.round(R*1.6)),col=friend(b)?0x7ad7a0:0xe0652a;
    const im=new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.12,2.4,5),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85}),n);im.frustumCulled=false;
    for(let i=0;i<n;i++){const a=i/n*D2,x=b.x+Math.cos(a)*R,z=b.z+Math.sin(a)*R;dummy.position.set(x,H(x,z)+1.2,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);}
    im.instanceMatrix.needsUpdate=true;group.add(im);ringMeshes.push(im);}
}
function rebuildStructs(){
  for(const id of [...structMeshes.keys()])removeStructVisual(id);
  S.banners.forEach(addStructVisual);S.structs.forEach(addStructVisual);rebuildRings();
}

/* ---------- players ---------- */
function ensurePlayer(id,info){
  let p=S.players.get(id);if(p)return p;
  const clan=info&&info.clan,col=clan&&clanOf(clan)?F.CLAN_COLORS[clanOf(clan).color%8]:F.CLAN_COLORS[((info&&info.color)|0)%8];
  const fig=WT.makeNpcFigure({name:info&&info.name||'',shirt:col,pants:0x2c3540,hair:0x4a3220,skin:0xe3b48e,scale:1.15});
  group.add(fig.g);p={id,name:info&&info.name||'?',clan:clan||null,color:(info&&info.color)|0,fig,x:0,z:0,tx:0,tz:0,yaw:0,tyaw:0,mv:0,phase:0,seen:false};S.players.set(id,p);return p;
}
function dropPlayer(id){const p=S.players.get(id);if(!p)return;group.remove(p.fig.g);S.players.delete(id);}
function recolorPlayers(){for(const p of S.players.values()){const o=S.me&&p.id===S.me.id?null:p;}}

/* ---------- network ---------- */
function wsUrl(){const q=new URLSearchParams(location.search).get('fserver');if(q)return q;return (location.protocol==='https:'?'wss://':'ws://')+location.host+'/coop-ws?map='+encodeURIComponent((WT.save&&WT.save.map)||'dania');}
function connect(){
  const tok=localStorage.getItem('wt_coop_token')||'';
  try{ws=new WebSocket(wsUrl());}catch(e){fail();return;}
  let opened=false;
  ws.onopen=()=>{opened=true;send({t:'hello',token:tok,name:(WT.save&&WT.save.name)||'Catcher',color:(WT.save&&WT.save.frontColor)|0});};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(x){return;}try{onMsg(m);}catch(x){console.error('frontier msg',m.t,x);toast(String(x&&x.message||x));}};
  ws.onerror=()=>{};
  ws.onclose=()=>{ready=false;if(!FR.active)return;if(!opened&&!reconnect){fail();return;}toast(L('Связь потеряна… переподключаюсь','Connection lost… reconnecting'));clearTimeout(reconnect);reconnect=setTimeout(()=>{reconnect=0;if(FR.active)connect();},2000);};
}
function fail(){
  openSheet(L('Сервер общего мира не найден','Shared World server not found'),`<p>${L('Игра должна быть запущена командой <code>npm run dev</code> (или <code>npm run host</code>) — вместе с ней стартует общий мир. Если открываете файл напрямую, мультиплеер недоступен.','Run the game with <code>npm run dev</code> (or <code>npm run host</code>) — it starts the shared world too. Opening the file directly has no multiplayer.')}</p><button class="fr-act" data-a="quit">${L('Назад в меню','Back to menu')}</button>`);
}
function send(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o));}
function onMsg(m){
  switch(m.t){
    case 'welcome':{
      localStorage.setItem('wt_coop_token',m.token);S.seed=m.seed;S.map=m.map||'dania';S.nodes=F.genNodes(m.seed,S.map);S.dead=new Set(m.dead);S.cfg=m.cfg;S.me=m.me;S.banners=m.banners;S.structs=m.structs;S.clans=m.clans;
      buildNodes();rebuildStructs();
      if(!ready){const mine=S.banners.find(b=>b.owner===S.me.id)||S.banners.find(b=>friend(b));
        if(mine){const a=hash(S.me.id)%360*Math.PI/180;P.x=mine.x+Math.cos(a)*6;P.z=mine.z+Math.sin(a)*6;}
        else{const a=(hash(S.me.id)%360)*Math.PI/180,r=60+hash(S.me.id+'r')%40;P.x=Math.cos(a)*r;P.z=Math.sin(a)*r;}
        P.yaw=Math.atan2(P.x,P.z)+Math.PI*0;}
      ready=true;renderRes();toast(L('Добро пожаловать в общий мир! Начните с нуля.','Welcome to the Shared World! Start from zero.'));
      if(!S.banners.some(b=>b.owner===S.me.id))showHelpFirst();break;}
    case 'sync':S.banners=m.banners;S.structs=m.structs;S.clans=m.clans;S.me=m.me;rebuildStructs();renderRes();for(const p of S.players.values()){}break;
    case 'add':{if(m.replaced){S.structs=S.structs.filter(s=>s.id!==m.replaced);removeStructVisual(m.replaced);}(m.s.type==='banner'?S.banners:S.structs).push(m.s);addStructVisual(m.s);if(m.s.type==='banner')rebuildRings();
      if(S.me&&m.s.owner===S.me.id){sfx('place');if(m.s.type==='banner'&&S.sel==='banner')selectPiece(null);}break;}
    case 'del':S.structs=S.structs.filter(s=>s.id!==m.id);removeStructVisual(m.id);break;
    case 'lvl':{const b=S.banners.find(x=>x.id===m.id);if(b){b.level=m.level;addStructVisual(b);rebuildRings();toast(L('Флаг улучшен до уровня ','Banner upgraded to level ')+m.level+' 🚩');}break;}
    case 'node':if(m.dead)S.dead.add(m.id);else S.dead.delete(m.id);setNode(m.id,true);break;
    case 'inv':{S.me.inv=m.inv;if(m.tools)S.me.tools=m.tools;renderRes();if(m.got){floatText('+'+m.got.n+' '+RES_ICO[m.got.res]);sfx('gather');if(m.node)S.target&&(S.target.left=m.node.left);}if(m.crafted)toast(L('Улучшено: ','Upgraded: ')+L(F.TOOLS[m.crafted].ru,F.TOOLS[m.crafted].en)+' '+S.me.tools[m.crafted]);if(S.sheet)refreshSheet();break;}
    case 'pos':for(const q of m.list){if(S.me&&q.i===S.me.id)continue;const p=ensurePlayer(q.i,S.infos&&S.infos[q.i]);p.tx=q.x;p.tz=q.z;p.tyaw=q.r;p.mv=q.m;if(!p.seen){p.x=q.x;p.z=q.z;p.yaw=q.r;p.seen=true;}}break;
    case 'join':S.infos=S.infos||{};S.infos[m.p.id]=m.p;toast(m.p.name+L(' в общем мире',' joined the Shared World'));break;
    case 'leave':dropPlayer(m.id);break;
    case 'store':S.chests[m.id]=m.store;if(S.sheet&&S.sheet.kind==='chest')refreshSheet();break;
    case 'chat':{const p=m.id===(S.me&&S.me.id)?{name:S.me.name}:S.players.get(m.id);S.bubbles[m.id]={t:performance.now()+4500,k:m.k};if(p&&m.id!==S.me.id)toast('💬 '+p.name+': '+L(F.CHAT[m.k].ru,F.CHAT[m.k].en));break;}
    case 'contest':{S.contest[m.id]=m;break;}
    case 'flip':toast('🚩 '+(m.byClan||m.by)+L(' захватил флаг!',' captured a banner!'));break;
    case 'lb':S.lb=m.rows;if(S.sheet&&S.sheet.kind==='lb')refreshSheet();break;
    case 'toast':{if(m.k==='gift')toast('🎁 '+m.from+': '+m.n+' '+RES_ICO[m.res]);else toast('⚠ '+errText(m.k));break;}
  }
}

/* ---------- ui ---------- */
function build(){
  if(ui)return;
  const d=document.createElement('div');d.id='fr';d.hidden=true;
  d.innerHTML=`<div id="frTouch"></div><div class="fr-cross"></div>
  <div class="fr-top"><div class="fr-res" id="frRes"></div><button id="frMenuBtn" class="fr-ib" aria-label="Menu">☰</button></div>
  <div class="fr-status" id="frStatus"></div><div class="fr-hint" id="frHint"></div>
  <div class="fr-joy" id="frJoy"><i></i></div>
  <div class="fr-btns"><button id="frChat" class="fr-ib">💬</button><button id="frSurvey" class="fr-ib">🧭</button><button id="frCraft" class="fr-ib">🎒</button><button id="frBuild" class="fr-ib">🔨</button><button id="frUse" class="fr-big">✋</button></div>
  <div class="fr-place" id="frPlace" hidden><button id="frOk" class="fr-big ok">✓</button><button id="frRot" class="fr-ib">↻</button><button id="frCancel" class="fr-ib">✕</button></div>
  <div class="fr-sheet" id="frSheet" hidden></div><div class="fr-toasts" id="frToasts"></div><div class="fr-plates" id="frPlates"></div>`;
  document.body.appendChild(d);ui=d;plates=$('#frPlates');
  const touch=$('#frTouch');
  const rect=()=>touch.getBoundingClientRect();
  touch.addEventListener('pointerdown',e=>{e.preventDefault();if(S.sheet)return;try{touch.setPointerCapture(e.pointerId);}catch(x){}
    const left=e.clientX<rect().width*.45&&e.pointerType!=='mouse';
    if(left&&input.joyId===null){input.joyId=e.pointerId;input.jox=e.clientX;input.joy=e.clientY;const j=$('#frJoy');j.style.left=e.clientX+'px';j.style.top=e.clientY+'px';j.classList.add('on');}
    else if(input.lookId===null){input.lookId=e.pointerId;input.lx=e.clientX;input.ly=e.clientY;}});
  touch.addEventListener('pointermove',e=>{
    if(e.pointerId===input.joyId){const dx=e.clientX-input.jox,dy=e.clientY-input.joy,m=Math.hypot(dx,dy),k=Math.min(1,m/46);input.jx=m?dx/m*k:0;input.jy=m?dy/m*k:0;$('#frJoy i').style.transform=`translate(${input.jx*38}px,${input.jy*38}px)`;}
    else if(e.pointerId===input.lookId){P.yaw-= (e.clientX-input.lx)*.0052;P.pitch=clamp(P.pitch-(e.clientY-input.ly)*.0045,-1.2,1.2);input.lx=e.clientX;input.ly=e.clientY;}});
  const up=e=>{if(e.pointerId===input.joyId){input.joyId=null;input.jx=input.jy=0;$('#frJoy').classList.remove('on');$('#frJoy i').style.transform='';}if(e.pointerId===input.lookId)input.lookId=null;};
  touch.addEventListener('pointerup',up);touch.addEventListener('pointercancel',up);
  const press=(id,fn,hold)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();fn(true);});if(hold)['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>hold()));};
  press('#frUse',()=>{S.holding=true;useAction();},()=>{S.holding=false;});
  press('#frBuild',()=>openBuild());press('#frCraft',()=>openCraft());press('#frSurvey',()=>runSurvey());press('#frChat',()=>openChat());press('#frMenuBtn',()=>openMenu());
  press('#frOk',()=>placeNow());press('#frRot',()=>{S.rot=(S.rot+1)%4;});press('#frCancel',()=>selectPiece(null));
  $('#frSheet').addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(t){e.stopPropagation();sheetAct(t.dataset.a,t);}});
  window.addEventListener('keydown',e=>{if(!FR.active)return;if(/INPUT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();
    if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)){e.preventDefault();input.keys.add(k);}
    else if(k==='e'){S.holding=true;useAction();}else if(k==='b')openBuild();else if(k==='c')openCraft();else if(k==='m')runSurvey();else if(k==='t')openChat();else if(k==='r')S.rot=(S.rot+1)%4;
    else if(k==='enter')placeNow();else if(k==='escape'){if(S.sheet)closeSheet();else if(S.sel)selectPiece(null);else openMenu();}},true);
  window.addEventListener('keyup',e=>{input.keys.delete(e.key.toLowerCase());if(e.key.toLowerCase()==='e')S.holding=false;});
}
function renderRes(){
  if(!ui||!S.me)return;const i=S.me.inv,t=S.me.tools;
  $('#frRes').innerHTML=['wood','stone','fiber'].map(k=>`<span class="frchip">${RES_ICO[k]} ${i[k]|0}</span>`).join('')+((t.axe||t.pick)?`<span class="frchip">🪓${t.axe|0} ⛏${t.pick|0}</span>`:'');
}
let toastT=0;
function toast(s){if(!ui)return;const box=$('#frToasts'),d=document.createElement('div');d.className='frtoast';d.textContent=s;box.appendChild(d);while(box.children.length>3)box.firstChild.remove();setTimeout(()=>d.classList.add('out'),3200);setTimeout(()=>d.remove(),3700);}
function floatText(s){if(!ui)return;const d=document.createElement('div');d.className='fr-float';d.textContent=s;ui.appendChild(d);setTimeout(()=>d.remove(),900);}
function sfx(k){try{const a=window.AudioContext&&(sfx.ac||(sfx.ac=new AudioContext()));if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type='triangle';o.frequency.value=k==='place'?330:k==='gather'?520:440;g.gain.value=.05;o.connect(g);g.connect(a.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+.12);o.stop(a.currentTime+.13);}catch(e){}}
function openSheet(title,html,kind){S.sheet={kind:kind||'x',title,html};const s=$('#frSheet');s.hidden=false;s.innerHTML=`<div class="frhd"><b>${title}</b><button data-a="close" class="frx">✕</button></div><div class="frbd">${html}</div>`;$('#frPlace').hidden=true;}
function refreshSheet(){const k=S.sheet&&S.sheet.kind;if(k==='build')openBuild();else if(k==='craft')openCraft();else if(k==='chest'&&S.sheet.id)openChest(S.sheet.id);else if(k==='lb')openLb(true);else if(k==='menu')openMenu();}
function closeSheet(){S.sheet=null;$('#frSheet').hidden=true;$('#frPlace').hidden=!S.sel;}
const pName=t=>L(F.PIECES[t].ru,F.PIECES[t].en);

function showHelpFirst(){
  openSheet(L('Как начать с нуля','How to start from zero'),`<ol class="fr-steps"><li>${L('Соберите 🪵 дерево и 🌾 волокно: подойдите к дереву/траве и держите ✋.','Gather 🪵 wood and 🌾 fiber: walk up to a tree/grass and hold ✋.')}</li>
  <li>${L('Нажмите 🧭 — игра покажет лучшие места: ровно, рядом ресурсы.','Tap 🧭 — the game shows the best spots: flat ground with resources nearby.')}</li>
  <li>${L('🔨 → «Флаг лагеря» (15🪵 5🌾). Это ваша территория — строить можно только в ней.','🔨 → “Camp banner” (15🪵 5🌾). That is your territory — you can only build inside it.')}</li>
  <li>${L('Стройте: фундамент, стены, дверь, сундук, верстак. Улучшайте флаг — территория растёт.','Build foundation, walls, door, chest, workbench. Upgrade the banner — territory grows.')}</li>
  <li>${L('👥 В меню — клан: делитесь базой с друзьями. Чужой флаг можно отвоевать, если простоять рядом, пока его хозяева онлайн.','👥 Menu → clan: share a base with friends. Another banner can be captured by standing next to it while its owners are online.')}</li></ol>
  <button class="fr-act" data-a="close">${L('Поехали!','Let’s go!')}</button>`,'help');
}
function openBuild(){
  const inv=S.me.inv;const cards=Object.keys(F.PIECES).map(t=>{const P=F.PIECES[t],ok=F.afford(inv,P.cost);return `<button class="frcard ${S.sel===t?'sel':''}" data-a="sel:${t}"><span class="frico">${P.ico}</span><span class="frnm">${pName(t)}</span><span class="frcs">${costHtml(P.cost,inv)}</span></button>`;}).join('');
  openSheet(L('Строить','Build'),`<div class="frcards">${cards}</div><p class="frnote">${L('Выберите деталь, наведите перекрестие на землю и нажмите ✓.','Pick a piece, aim the crosshair at the ground and tap ✓.')}</p>`,'build');
}
function nearBanner(){let best=null,bd=1e9;for(const b of S.banners){const d=Math.hypot(b.x-P.x,b.z-P.z);if(friend(b)&&d<bd){bd=d;best=b;}}return best&&bd<=14?best:null;}
function openCraft(){
  const inv=S.me.inv,t=S.me.tools;let h='';
  const benchNear=S.structs.some(s=>s.type==='bench'&&friend(s)&&Math.hypot(s.x-P.x,s.z-P.z)<=12);
  h+=`<h4>${L('Инструменты','Tools')} ${benchNear?'':'<small>'+L('— нужен верстак рядом','— workbench nearby required')+'</small>'}</h4>`;
  for(const k of ['axe','pick']){const T=F.TOOLS[k],nl=(t[k]|0)+1,lv=T.lv[nl];
    h+=`<div class="frrow"><span>${k==='axe'?'🪓':'⛏'} ${L(T.ru,T.en)} <b>${t[k]|0}</b></span>${lv?`<button class="fr-act" data-a="craft:${k}" ${benchNear&&F.afford(inv,lv.cost)?'':'disabled'}>${L('Улучшить','Upgrade')} ${costHtml(lv.cost,inv)}</button>`:`<em>${L('макс.','max')}</em>`}</div>`;}
  const b=nearBanner();
  if(b){const nl=b.level+1,U=F.UPGRADE[nl];h+=`<h4>🚩 ${L('Флаг','Banner')} · ${L('ур.','Lv ')}${b.level} · ${F.countPieces(S.structs,b)}/${F.MAXPIECES[b.level]} ${L('построек','pieces')}</h4>`;
    if(U){const pc=F.countPieces(S.structs,b);const req=[U.bench?`${F.hasNear(S.structs,b,'bench')?'✅':'❌'} ${L('верстак','workbench')}`:'',U.chest?`${F.hasNear(S.structs,b,'chest')?'✅':'❌'} ${L('сундук','chest')}`:'',U.pieces?`${pc>=U.pieces?'✅':'❌'} ${U.pieces} ${L('построек','pieces')}`:''].filter(Boolean).join(' · ');
      h+=`<div class="frrow"><span>${L('До уровня','To level')} ${nl}: ${L('радиус','radius')} ${F.rad(nl)} ${L('м','m')}<br><small>${req}</small></span><button class="fr-act" data-a="upgrade:${b.id}" ${F.afford(inv,U.cost)?'':'disabled'}>${costHtml(U.cost,inv)}</button></div>`;}
    else h+=`<p class="frnote">${L('Максимальный уровень — вы строите империю!','Max level — you are building an empire!')}</p>`;}
  else h+=`<p class="frnote">${L('Подойдите к своему флагу, чтобы улучшить территорию.','Walk to your banner to upgrade the territory.')}</p>`;
  openSheet(L('Крафт и улучшения','Craft & upgrades'),h,'craft');
}
function openChest(id){
  const st=S.chests[id]||{wood:0,stone:0,fiber:0},inv=S.me.inv;S.sheet&&(S.sheet.id=id);
  const rows=F.RES.map(r=>`<div class="frrow"><span>${RES_ICO[r]} ${L(RES_NAME[r][0],RES_NAME[r][1])}: ${inv[r]|0} → <b>${st[r]|0}</b></span><span><button class="fr-act" data-a="chest:${id}:dep:${r}">+10</button><button class="fr-act" data-a="chest:${id}:wd:${r}">−10</button></span></div>`).join('');
  openSheet(L('Общий сундук','Shared chest'),rows+`<p class="frnote">${L('Доступен вам и вашему клану.','Available to you and your clan.')}</p><button class="fr-act" data-a="remove:${id}">${L('Разобрать (вернёт половину)','Dismantle (refunds half)')}</button>`,'chest');S.sheet.id=id;
}
function openChat(){openSheet(L('Быстрые фразы','Quick phrases'),`<div class="frcards">${F.CHAT.map((c,i)=>`<button class="frcard" data-a="chat:${i}"><span class="frnm">${L(c.ru,c.en)}</span></button>`).join('')}</div>`,'chat');}
function openLb(keep){send({t:'lb'});const rows=S.lb.map((r,i)=>`<div class="frrow"><span>${i+1}. ${r.clan?'👥':'🙂'} <b>${esc(r.name)}</b> ${r.clan?'<small>('+r.n+')</small>':''}</span><b>${r.score}</b></div>`).join('')||`<p class="frnote">${L('Пока никто ничего не построил.','Nobody has built anything yet.')}</p>`;
  openSheet(L('Рейтинг империй','Empire ranking'),rows+`<button class="fr-act" data-a="menu">${L('Назад','Back')}</button>`,'lb');}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function openClan(){
  const me=S.me;let h='';
  if(me.clan){h+=`<div class="frrow"><span>👥 <b>${esc(me.clanName)}</b></span><span>${L('код','code')}: <b class="frcode">${me.clanCode}</b></span></div><p class="frnote">${L('Отправьте код друзьям: они смогут строить на вашей территории и пользоваться сундуками.','Send the code to friends: they can build in your territory and use your chests.')}</p><button class="fr-act" data-a="clanleave">${L('Выйти из клана','Leave clan')}</button>`;}
  else{h+=`<div class="frrow"><input id="frClanName" maxlength="14" placeholder="${L('Название клана','Clan name')}"><button class="fr-act" data-a="clancreate">${L('Создать','Create')}</button></div><div class="frrow"><input id="frClanCode" maxlength="5" placeholder="${L('Код клана','Clan code')}"><button class="fr-act" data-a="clanjoin">${L('Вступить','Join')}</button></div>`;}
  openSheet(L('Клан','Clan'),h+`<button class="fr-act" data-a="menu">${L('Назад','Back')}</button>`,'clan');
}
function openPlayers(){
  let h='';for(const p of S.players.values()){const d=Math.hypot(p.x-P.x,p.z-P.z),near=d<=9;
    h+=`<div class="frrow"><span>🙂 <b>${esc(p.name)}</b> ${p.clan&&clanOf(p.clan)?'<small>👥 '+esc(clanOf(p.clan).name)+'</small>':''} <small>${Math.round(d)} ${L('м','m')}</small></span>${near?`<span>${F.RES.map(r=>`<button class="fr-act" data-a="give:${p.id}:${r}">🎁${RES_ICO[r]}</button>`).join('')}</span>`:''}</div>`;}
  openSheet(L('Игроки онлайн','Players online'),(h||`<p class="frnote">${L('Пока вы одни в мире.','You are alone in the world for now.')}</p>`)+`<p class="frnote">${L('Подарок (10 шт.) работает, если игрок рядом — так можно торговать и помогать.','A gift (10 pcs) works when the player is next to you — trade and help each other.')}</p><button class="fr-act" data-a="menu">${L('Назад','Back')}</button>`,'players');
}
function openMenu(){
  openSheet(L('Меню общего мира','Shared World menu'),`<div class="frcards">
   <button class="frcard" data-a="close"><span class="frico">▶</span><span class="frnm">${L('Продолжить','Resume')}</span></button>
   <button class="frcard" data-a="clan"><span class="frico">👥</span><span class="frnm">${L('Клан','Clan')}</span></button>
   <button class="frcard" data-a="players"><span class="frico">🙂</span><span class="frnm">${L('Игроки','Players')}</span></button>
   <button class="frcard" data-a="lb"><span class="frico">🏆</span><span class="frnm">${L('Рейтинг','Ranking')}</span></button>
   <button class="frcard" data-a="help"><span class="frico">❓</span><span class="frnm">${L('Как играть','How to play')}</span></button>
   <button class="frcard" data-a="quit"><span class="frico">🏠</span><span class="frnm">${L('В главное меню','Main menu')}</span></button></div>
   <p class="frnote">${S.cfg.pvp?L('Режим: соперничество — чужие флаги можно отвоевать (без оружия и урона).','Mode: rivalry — banners can be captured (no weapons, no damage).'):L('Режим: мирный — только строительство и сотрудничество.','Mode: peaceful — building and cooperation only.')}</p>`,'menu');
}
function sheetAct(a,el){
  const [k,x,y,z]=a.split(':');
  switch(k){
    case 'close':closeSheet();break;case 'menu':openMenu();break;case 'help':showHelpFirst();break;case 'quit':FR.stop();break;
    case 'sel':selectPiece(x);break;
    case 'craft':send({t:'craft',tool:x});break;case 'upgrade':send({t:'upgrade',id:+x});break;
    case 'chest':send({t:'chest',id:+x,op:y,res:z,n:10});break;
    case 'remove':send({t:'remove',id:+x});closeSheet();break;
    case 'chat':send({t:'chat',k:+x});S.bubbles[S.me.id]={t:performance.now()+4500,k:+x};closeSheet();break;
    case 'clan':openClan();break;case 'players':openPlayers();break;case 'lb':openLb();break;
    case 'clancreate':send({t:'clan',op:'create',name:($('#frClanName')||{}).value});break;
    case 'clanjoin':send({t:'clan',op:'join',code:($('#frClanCode')||{}).value});break;
    case 'clanleave':send({t:'clan',op:'leave'});break;
    case 'give':send({t:'give',to:x,res:y,n:10});break;
  }
}

/* ---------- gathering & interaction ---------- */
function forward(){return {x:-Math.sin(P.yaw),z:-Math.cos(P.yaw)};}
function findTarget(){
  const f=forward();let best=null,bs=1e9;
  for(const n of S.nodes){if(S.dead.has(n.id))continue;const dx=n.x-P.x,dz=n.z-P.z,d=Math.hypot(dx,dz);if(d>3.6)continue;const dot=(dx*f.x+dz*f.z)/(d||1);if(d>1.2&&dot<.35)continue;const sc=d-dot;if(sc<bs){bs=sc;best={kind:'node',id:n.id,node:n};}}
  if(best)return best;
  for(const s of S.structs){if(!friend(s))continue;const d=Math.hypot(s.x-P.x,s.z-P.z);
    if(s.type==='chest'&&d<3.2)return {kind:'chest',id:s.id};if(s.type==='bench'&&d<4)return {kind:'bench',id:s.id};}
  const b=nearBanner();if(b&&Math.hypot(b.x-P.x,b.z-P.z)<5)return {kind:'banner',id:b.id};
  return null;
}
function useAction(){
  if(!ready||S.sheet||S.sel&&false)return;const t=S.target=findTarget();
  if(!t){toast(L('Рядом ничего нет. Подойдите к дереву, камню или траве.','Nothing here. Walk up to a tree, rock or grass.'));S.holding=false;return;}
  if(t.kind==='node'){const now=performance.now();if(now-S.lastGather<480)return;S.lastGather=now;send({t:'gather',id:t.id});}
  else if(t.kind==='chest'){send({t:'chest',id:t.id});S.chests[t.id]=S.chests[t.id]||{wood:0,stone:0,fiber:0};S.holding=false;openChest(t.id);}
  else{S.holding=false;openCraft();}
}

/* ---------- building ---------- */
function selectPiece(t){
  S.sel=t;S.rot=0;if(ghost){group.remove(ghost);ghost=null;}
  if(t){ghostMat=new THREE.MeshBasicMaterial({color:0x66ff99,transparent:true,opacity:.5,depthWrite:false});ghost=buildPiece(t,{mat:ghostMat});group.add(ghost);closeSheet();}
  $('#frPlace').hidden=!t;
}
function aimPoint(){
  const cp=Math.cos(P.pitch),dx=-Math.sin(P.yaw)*cp,dy=Math.sin(P.pitch),dz=-Math.cos(P.yaw)*cp,ey=H(P.x,P.z)+1.65;
  for(let d=1.5;d<=14;d+=.35){const x=P.x+dx*d,z=P.z+dz*d,y=ey+dy*d;if(y<=H(x,z)||d>13.9)return {x,z};}
  return {x:P.x+dx*13,z:P.z+dz*13};
}
let ghostInfo=null;
function updateGhost(){
  if(!S.sel||!ghost)return;const a=aimPoint(),sn=F.snap(S.sel,a.x,a.z,S.rot),y=H(sn.x,sn.z);
  const k=F.PIECES[S.sel].kind;ghost.position.set(sn.x,y,sn.z);ghost.rotation.y=k==='edge'?(sn.rot?Math.PI/2:0):k==='free'?sn.rot*Math.PI/2:0;
  let err=F.checkPlace({banners:S.banners,structs:S.structs,map:S.map},myW(),S.sel,sn.x,sn.z,sn.rot);
  if(!err&&k==='cell'){const hs=[H(sn.x-1.5,sn.z-1.5),H(sn.x+1.5,sn.z-1.5),H(sn.x-1.5,sn.z+1.5),H(sn.x+1.5,sn.z+1.5)];if(Math.max(...hs)-Math.min(...hs)>.9)err='steep';}
  if(!err&&!F.afford(S.me.inv,F.PIECES[S.sel].cost))err='poor';
  if(!err&&Math.hypot(P.x-sn.x,P.z-sn.z)>20)err='far';
  ghostInfo={sn,err};ghostMat.color.set(err?0xff5a5a:0x66ff99);
}
function placeNow(){
  if(!S.sel||!ghostInfo)return;if(ghostInfo.err){toast('⚠ '+errText(ghostInfo.err));return;}
  send({t:'place',type:S.sel,x:ghostInfo.sn.x,z:ghostInfo.sn.z,rot:ghostInfo.sn.rot});
}

/* ---------- survey: where to settle ---------- */
function siteScore(x,z){
  const hs=[H(x,z)];for(let i=0;i<8;i++){const a=i/8*D2;hs.push(H(x+Math.cos(a)*14,z+Math.sin(a)*14));}
  const flat=clamp(1-(Math.max(...hs)-Math.min(...hs))/2.5,0,1);
  let w=0,s=0,f=0;for(const n of S.nodes){const d=Math.hypot(n.x-x,n.z-z);if(d<48){if(n.type==='tree')w++;else if(n.type==='rock')s++;else f++;}}
  const res=Math.min(w,9)/9*.4+Math.min(s,5)/5*.3+Math.min(f,6)/6*.3;
  let risk=0;for(const b of S.banners){const d=Math.hypot(b.x-x,b.z-z);if(d<F.rad(b.level)+F.rad(1)+10)return null;if(!friend(b)&&d<130)risk+=.12;}
  const dist=Math.hypot(x,z);if(dist<F.SAFE_RADIUS+22||dist>360||F.blocked(S.map,x,z)||F.blocked(S.map,x+14,z)||F.blocked(S.map,x-14,z)||F.blocked(S.map,x,z+14)||F.blocked(S.map,x,z-14))return null;
  const score=Math.round(100*clamp(.38*flat+.52*res+.1*(1-Math.min(1,dist/360))-risk,0,1));
  const tags=[];if(flat>.75)tags.push(L('ровно','flat'));if(w>=5)tags.push(L('лес','trees'));if(s>=3)tags.push(L('камень','stone'));if(f>=3)tags.push(L('волокно','fiber'));if(risk>0)tags.push(L('рядом соседи','neighbours'));
  return {x,z,score,tags};
}
function runSurvey(){
  const c=[];for(let x=-340;x<=340;x+=18)for(let z=-340;z<=340;z+=18){const r=siteScore(x,z);if(r)c.push(r);}
  c.sort((a,b)=>b.score-a.score);const top=[];for(const r of c){if(top.every(t=>Math.hypot(t.x-r.x,t.z-r.z)>70))top.push(r);if(top.length>=3)break;}
  if(survey){group.remove(survey.g);}
  if(!top.length){toast(L('Свободных хороших мест не нашлось','No good free spots found'));return;}
  const g=new THREE.Group();top.forEach((r,i)=>{const col=[0xffd23f,0xbfe6ff,0xe8a07a][i];const m=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,70,14,1,true),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false}));m.position.set(r.x,H(r.x,r.z)+35,r.z);g.add(m);});
  group.add(g);survey={g,top,until:performance.now()+60000};
  toast('🧭 '+top.map((r,i)=>`#${i+1}: ${r.score}`).join(' · ')+L(' — столбы света на карте',' — light pillars on the map'));
}
function surveyStatus(){
  if(!survey)return '';if(performance.now()>survey.until){group.remove(survey.g);survey=null;return '';}
  const r=survey.top[0],dx=r.x-P.x,dz=r.z-P.z,d=Math.round(Math.hypot(dx,dz)),ang=Math.atan2(-dx,-dz),rel=((ang-P.yaw+Math.PI*3)%D2)-Math.PI;
  const arrow=['⬆️','↗️','➡️','↘️','⬇️','↙️','⬅️','↖️'][Math.round(((rel+D2)%D2)/(D2/8))%8];
  return `🧭 ${arrow} ${d} ${L('м','m')} · ${L('лучшее место','best spot')}: ${r.score}/100 ${r.tags.length?'('+r.tags.join(', ')+')':''}`;
}

/* ---------- per-frame ---------- */
const proj=new THREE.Vector3();
function collide(x,z){
  const R=.38;
  for(const s of S.structs){if(Math.abs(s.x-x)>4||Math.abs(s.z-z)>4)continue;let hx=0,hz=0;
    if(s.type==='wall'||(s.type==='door'&&!friend(s))){hx=s.rot?.2:1.55;hz=s.rot?1.55:.2;}
    else if(s.type==='chest'||s.type==='bench'){hx=s.type==='bench'?1:.55;hz=s.type==='bench'?.5:.35;if(s.rot%2){const t=hx;hx=hz;hz=t;}}
    else continue;
    const cx=clamp(x,s.x-hx,s.x+hx),cz=clamp(z,s.z-hz,s.z+hz),dx=x-cx,dz=z-cz,d=Math.hypot(dx,dz);
    if(d<R){if(d>1e-4){x=cx+dx/d*R;z=cz+dz/d*R;}else{const px=hx-Math.abs(x-s.x),pz=hz-Math.abs(z-s.z);if(px<pz)x=s.x+Math.sign(x-s.x||1)*(hx+R);else z=s.z+Math.sign(z-s.z||1)*(hz+R);}}}
  for(const n of S.nodes){if(Math.abs(n.x-x)>2.2||Math.abs(n.z-z)>2.2||n.type==='fiber')continue;if(S.dead.has(n.id)&&n.type==='tree')continue;const r=(n.type==='tree'?.38:.75*n.s)+R,dx=x-n.x,dz=z-n.z,d=Math.hypot(dx,dz);if(d<r&&d>1e-4){x=n.x+dx/d*r;z=n.z+dz/d*r;}}
  return {x,z};
}
FR.frame=function(dt,now){
  if(!ready||!ui)return;dt=Math.min(dt,.06);
  let fx=-input.jy,sx=input.jx;const k=input.keys;if(k.has('w')||k.has('arrowup'))fx+=1;if(k.has('s')||k.has('arrowdown'))fx-=1;if(k.has('d'))sx+=1;if(k.has('a'))sx-=1;
  if(k.has('arrowleft'))P.yaw+=dt*1.8;if(k.has('arrowright'))P.yaw-=dt*1.8;
  const len=Math.hypot(fx,sx);if(len>1){fx/=len;sx/=len;}
  const sp=5.6*(1+0*0),f=forward(),rx=Math.cos(P.yaw),rz=-Math.sin(P.yaw);
  const mvx=f.x*fx+rx*sx,mvz=f.z*fx+rz*sx;
  if(len>.05&&!S.sheet){const c=collide(P.x+mvx*sp*dt,P.z+mvz*sp*dt);P.x=clamp(c.x,-780,780);P.z=clamp(c.z,-780,780);P.mv=1;P.bob+=dt*9;}else P.mv=0;
  camera.fov=72;camera.updateProjectionMatrix&&camera.updateProjectionMatrix();
  camera.position.set(P.x,H(P.x,P.z)+1.65+Math.sin(P.bob)*.035*P.mv,P.z);camera.rotation.set(P.pitch,P.yaw,0);
  if(S.holding&&!S.sheet&&now-S.lastGather>480)useAction();
  /* net */
  const key=P.x.toFixed(1)+P.z.toFixed(1)+P.yaw.toFixed(1)+P.mv;if(now-lastSend>100&&(key!==lastMoveKey||now-lastSend>1000)){lastSend=now;lastMoveKey=key;send({t:'move',x:+P.x.toFixed(2),z:+P.z.toFixed(2),yaw:+P.yaw.toFixed(2),mv:P.mv});}
  /* players */
  plates.innerHTML='';
  for(const p of S.players.values()){const lk=1-Math.pow(.0015,dt);p.x+=(p.tx-p.x)*lk;p.z+=(p.tz-p.z)*lk;let da=p.tyaw-p.yaw;da=Math.atan2(Math.sin(da),Math.cos(da));p.yaw+=da*lk;
    const y=H(p.x,p.z);p.fig.g.position.set(p.x,y,p.z);p.fig.g.rotation.y=p.yaw+Math.PI;p.phase+=dt*(p.mv?9:0);const sw=p.mv?Math.sin(p.phase)*.6:0;
    if(p.fig.legs[0]){p.fig.legs[0].rotation.x=sw;p.fig.legs[1].rotation.x=-sw;p.fig.arms[0].rotation.x=-sw*.7;p.fig.arms[1].rotation.x=sw*.7;}
    proj.set(p.x,y+2.35,p.z).project(camera);if(proj.z<1&&Math.abs(proj.x)<1.1&&Math.abs(proj.y)<1.1){const b=S.bubbles[p.id],cl=p.clan&&clanOf(p.clan);
      const d=document.createElement('div');d.className='fr-plate';d.style.left=((proj.x+1)/2*innerWidth)+'px';d.style.top=((1-proj.y)/2*innerHeight)+'px';
      d.innerHTML=(b&&b.t>now?`<div class="frbub">${L(F.CHAT[b.k].ru,F.CHAT[b.k].en)}</div>`:'')+esc(p.name)+(cl?` <small>[${esc(cl.name)}]</small>`:'');plates.appendChild(d);}}
  /* animation */
  const tt=now*.001;for(const g of structMeshes.values()){g.children.forEach(c=>{if(c.userData.flame){c.scale.setScalar(.85+.25*Math.sin(tt*9+g.position.x));c.rotation.y=tt*3;}else if(c.userData.flag){c.scale.x=1+.08*Math.sin(tt*3+g.position.z);c.rotation.y=Math.sin(tt*2+g.position.x)*.25;}});}
  /* build ghost + hints */
  S.target=S.sel?null:findTarget();updateGhost();
  const hint=$('#frHint');let h='';
  if(S.sel){h=ghostInfo&&ghostInfo.err?'⚠ '+errText(ghostInfo.err):'✓ '+pName(S.sel);}
  else if(S.target){const t=S.target;h=t.kind==='node'?`✋ ${L('Держите: ','Hold: ')}${t.node.type==='tree'?L('рубить дерево','chop tree'):t.node.type==='rock'?L('добыть камень','mine rock'):L('собрать волокно','gather fiber')}`:t.kind==='chest'?'✋ '+L('Сундук','Chest'):t.kind==='bench'?'✋ '+L('Верстак: крафт','Workbench: craft'):'✋ '+L('Флаг: улучшения','Banner: upgrades');}
  hint.textContent=h;hint.classList.toggle('bad',!!(S.sel&&ghostInfo&&ghostInfo.err));
  /* status */
  const terr=F.territoryAt(S.banners,P.x,P.z);let st='';
  if(terr){const c=terr.clan&&clanOf(terr.clan);const owner=c?c.name:(S.players.get(terr.owner)||{}).name||(terr.owner===S.me.id?S.me.name:'?');
    st=`${friend(terr)?'🏠':'⚠'} ${friend(terr)?L('Ваша территория','Your territory'):L('Территория: ','Territory: ')+esc(owner)} · ${L('ур.','Lv ')}${terr.level} · ${F.countPieces(S.structs,terr)}/${F.MAXPIECES[terr.level]}`;
    const ct=S.contest[terr.id];if(ct&&ct.p>0)st+=` · 🚩 ${L('захват','capture')} ${ct.p}%`;}
  else if(!S.banners.some(b=>b.owner===S.me.id)){const i=S.me.inv;st=`${L('Дикие земли','Wilderness')} · ${L('для флага нужно','banner needs')} ${costHtml(F.PIECES.banner.cost,i).replace(/<[^>]+>/g,'')}`;}
  else st=L('Дикие земли','Wilderness');
  const sv=surveyStatus();if(sv)st=sv+'  |  '+st;$('#frStatus').innerHTML=st;
};
FR._t={S,P,send,collide,siteScore,selectPiece,placeNow,aimPoint,openBuild,openMenu,openCraft,runSurvey,get ghostInfo(){return ghostInfo;},tp(x,z){P.x=x;P.z=z;},look(y,p){P.yaw=y;P.pitch=p;},use:useAction};

/* ---------- lifecycle ---------- */
FR.start=function(){
  build();if(!group){group=new THREE.Group();group.name='frontier';scene.add(group);}
  group.visible=true;FR.active=true;ui.hidden=false;WT.showScreen(null);document.body.classList.add('coop');
  S.sel=null;closeSheet();$('#frPlace').hidden=true;connect();
};
FR.stop=function(){
  FR.active=false;ready=false;clearTimeout(reconnect);reconnect=0;if(ws){try{ws.onclose=null;ws.close();}catch(e){}ws=null;}
  for(const id of [...S.players.keys()])dropPlayer(id);if(group)group.visible=false;if(ui)ui.hidden=true;document.body.classList.remove('coop');
  S.sel=null;if(ghost){group.remove(ghost);ghost=null;}
  /* forget the previous world so a different map starts clean */
  S.me=null;S.banners=[];S.structs=[];S.clans=[];S.contest={};S.bubbles={};S.chests={};S.infos={};S.dead=new Set();S.nodes=[];S.sheet=null;
  if(survey){group.remove(survey.g);survey=null;}
  if(group){for(const id of [...structMeshes.keys()])removeStructVisual(id);ringMeshes.forEach(r=>{group.remove(r);r.geometry.dispose();});ringMeshes=[];if(nodeMeshes){nodeMeshes.all.forEach(m=>group.remove(m));nodeMeshes=null;}}
  WT.showScreen('menu');
};
/* menu entry */
function wire(){
  const b=document.getElementById('bCoop');if(!b)return;
  const label=()=>{const n=b.querySelector('.name'),h=b.querySelector('.hint');if(n)n.textContent=L('Общий мир','Shared World');if(h)h.textContent=L('Онлайн-мир · ','Online world · ')+((WT.save&&WT.save.map)==='moontrail'?L('Лунный след','Moontrail'):'Dania Beach');};
  label();new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  b.addEventListener('click',()=>FR.start());
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);else wire();
})();
