#!/usr/bin/env python3
"""Map-based pet training from the tower — replace dumb menu mini-games."""
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n{old[:240]}")
    return text.replace(old, new, 1)


CSS = r"""
/* === Map pet training HUD === */
#petTrainBar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:5;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:min(96vw,560px);pointer-events:auto}
#petTrainBar[hidden]{display:none}
#petTrainBar button{border:0;border-radius:14px;padding:12px 14px;min-height:48px;font:700 14px Rubik,system-ui,sans-serif;background:rgba(20,38,29,.88);color:#f2efe6;border:1.5px solid rgba(240,215,140,.45);cursor:pointer;backdrop-filter:blur(8px)}
#petTrainBar button:active{transform:scale(.96)}
#petTrainBar button.prim{background:linear-gradient(135deg,#3d6b5a,#2a5a6a);border-color:#7ad7a0}
#petTrainBar button.big{font-size:18px;padding:16px 22px;min-width:140px}
#petTrainTip{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:5;background:rgba(10,18,14,.78);color:#f2efe6;padding:8px 14px;border-radius:999px;font:600 13px Rubik,system-ui,sans-serif;pointer-events:none;max-width:92vw;text-align:center}
#petTrainTip[hidden]{display:none}
body.pet-train .ctrl.right,#petTrainHideHunt{ }
body.pet-train #bFire,body.pet-train #bScope,body.pet-train #bBreath,body.pet-train #bReload,body.pet-train .ammo,body.pet-train .breath,body.pet-train #zoom{opacity:.15;pointer-events:none}
body.pet-train .scores .sc:last-child{opacity:.35}
.pets-sub strong{color:#f0d78c}
.pets-cta{width:100%;border:0;border-radius:18px;padding:18px 16px;font:700 18px Fredoka,Oswald,sans-serif;cursor:pointer;background:linear-gradient(135deg,#f0d78c,#e8a85a);color:#2a2418;margin:8px 0}
.pets-cta:active{transform:translateY(2px)}
.pets-brief{font:500 14px/1.45 Rubik,system-ui,sans-serif;opacity:.9;margin:0 0 12px}
"""

TRAIN_JS = r"""
/* ---------- Map pet training (yard, from the tower) ---------- */
let TRAIN={dog:null,ball:null,lane:null,goal:null,combo:[],expect:0,partner:0,focus:70,lastCmd:0,msgT:0};
function makeYardDog(coat){
  const g=new THREE.Group();
  const fur=new THREE.MeshLambertMaterial({color:coat||0xb8895a});
  const dark=new THREE.MeshLambertMaterial({color:0x1a1210});
  const body=new THREE.Mesh(new THREE.SphereGeometry(.28,12,10),fur);body.scale.set(1.55,.9,1);body.position.y=.38;g.add(body);
  const chest=new THREE.Mesh(new THREE.SphereGeometry(.2,10,8),fur);chest.scale.set(1.1,1,1);chest.position.set(.22,.36,0);g.add(chest);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.18,12,10),fur);head.position.set(.42,.48,0);g.add(head);
  const snout=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),fur);snout.scale.set(1.35,.75,1);snout.position.set(.58,.42,0);g.add(snout);
  const nose=new THREE.Mesh(new THREE.SphereGeometry(.035,6,5),dark);nose.position.set(.68,.43,0);g.add(nose);
  for(const s of[-1,1]){
    const ear=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),fur);ear.scale.set(.7,1.35,.45);ear.position.set(.38,.62,s*.12);g.add(ear);
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.03,6,5),dark);eye.position.set(.52,.52,s*.09);g.add(eye);
  }
  const tail=new THREE.Mesh(new THREE.SphereGeometry(.06,6,5),fur);tail.scale.set(.7,1.6,.7);tail.position.set(-.38,.48,0);g.add(tail);
  const legs=[];
  for(const [lx,lz] of[[.16,.12],[.16,-.12],[-.16,.12],[-.16,-.12]]){
    const leg=new THREE.Group();leg.position.set(lx,.22,lz);g.add(leg);
    const bone=new THREE.Mesh(new THREE.CylinderGeometry(.045,.035,.28,6),fur);bone.position.y=-.1;leg.add(bone);
    legs.push(leg);
  }
  noRayMesh(g);g.scale.setScalar(1.15);
  return {g,legs,tail,head};
}
function clearTrainDog(){
  if(TRAIN.dog&&TRAIN.dog.g&&TRAIN.dog.g.parent)TRAIN.dog.g.parent.remove(TRAIN.dog.g);
  if(TRAIN.ball&&TRAIN.ball.parent)TRAIN.ball.parent.remove(TRAIN.ball);
  TRAIN.dog=null;TRAIN.ball=null;
}
function spawnTrainDog(){
  clearTrainDog();
  const coats={couple:0x8a6a48,jackie:0xc4a070,teens:0x3a2a22,tots:0xe8d8c0};
  const parts=makeYardDog(coats[TRAIN.lane]||0xb8895a);
  const ang=Math.random()*6.28,r=14+Math.random()*8;
  parts.g.position.set(Math.cos(ang)*r,0,Math.sin(ang)*r);
  world.add(parts.g);
  TRAIN.dog={...parts,x:parts.g.position.x,z:parts.g.position.z,heading:ang+Math.PI,state:'wander',timer:2+Math.random()*2,tx:0,tz:0,sitT:0,spd:0,phase:0,loyal:55,energy:70};
  pickDogWander();
}
function pickDogWander(){
  const d=TRAIN.dog;if(!d)return;
  const ang=Math.random()*6.28,r=10+Math.random()*18;
  d.tx=Math.cos(ang)*r;d.tz=Math.sin(ang)*r;
  if(Math.hypot(d.tx,d.tz)<7){d.tx*=1.4;d.tz*=1.4;}
}
function petTip(msg){
  const el=$('#petTrainTip');if(!el)return;el.hidden=false;el.textContent=msg;TRAIN.msgT=3.2;
}
function petTrainScore(pts,why){
  if(!G.petTrain)return;
  G.score=Math.max(0,(G.score|0)+pts);
  if(why)feed(why+(pts>=0?' +'+pts:' '+pts),pts>=0?'good':'bad');
  petsBeep(pts>=0?'ok':'bad');
}
function dogFacingTower(){
  const d=TRAIN.dog;if(!d)return false;
  const toTower=Math.atan2(-d.x,-d.z);
  let diff=Math.abs(angDiff(d.heading,toTower));
  return diff<0.7;
}
function dogInView(){
  const d=TRAIN.dog;if(!d)return false;
  const p=new THREE.Vector3(d.x,H(d.x,d.z)+.5,d.z).project(camera);
  return Math.abs(p.x)<1.05&&Math.abs(p.y)<1.05&&p.z<1;
}
function cmdCome(){
  const d=TRAIN.dog;if(!d||!G.petTrain)return;
  const now=performance.now();if(now-TRAIN.lastCmd<400)return;TRAIN.lastCmd=now;
  d.state='come';d.timer=6;d.tx=0;d.tz=0;
  let bonus=8;if(dogFacingTower())bonus+=10;if(dogInView())bonus+=6;
  if(TRAIN.lane==='couple'&&adsOn)bonus+=8;
  petTrainScore(bonus,LANG==='ru'?'Ко мне':'Come');
  petTip(LANG==='ru'?'Ждём у вышки…':'Waiting at the tower…');
  petsBeep('soft');tone(880,.05,.06,'sine');
}
function cmdSit(){
  const d=TRAIN.dog;if(!d||!G.petTrain)return;
  const now=performance.now();if(now-TRAIN.lastCmd<400)return;TRAIN.lastCmd=now;
  const dist=Math.hypot(d.x,d.z);
  d.state='sit';d.sitT=0;d.timer=TRAIN.lane==='couple'?5.5:3.5;d.spd=0;
  let pts=6;if(dist<16)pts+=8;if(dogInView())pts+=5;
  petTrainScore(pts,LANG==='ru'?'Сидеть':'Sit');
  petTip(LANG==='ru'?'Держим посадку':'Hold the sit');
}
function cmdFree(){
  const d=TRAIN.dog;if(!d||!G.petTrain)return;
  d.state='wander';d.timer=1.5;pickDogWander();
  petTip(LANG==='ru'?'Гуляй':'Free');petsBeep('soft');
}
function cmdFetch(){
  const d=TRAIN.dog;if(!d||!G.petTrain)return;
  const now=performance.now();if(now-TRAIN.lastCmd<500)return;TRAIN.lastCmd=now;
  // throw ball along look
  const dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);dir.y=0;dir.normalize();
  const bx=dir.x*22,bz=dir.z*22;
  if(!TRAIN.ball){
    TRAIN.ball=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),new THREE.MeshLambertMaterial({color:0xd4452a}));
    noRayMesh(TRAIN.ball);world.add(TRAIN.ball);
  }
  TRAIN.ball.position.set(bx,H(bx,bz)+.2,bz);
  d.state='fetch';d.tx=bx;d.tz=bz;d.timer=8;
  petTrainScore(dogInView()?5:2,LANG==='ru'?'Апорт':'Fetch');
  petTip(LANG==='ru'?'За мячом — потом «ко мне»':'After the ball — then Come');
}
function cmdFeed(){
  const d=TRAIN.dog;if(!d||!G.petTrain)return;
  const dist=Math.hypot(d.x-6.5,d.z-5.2);
  if(dist>8){petTrainScore(-2,LANG==='ru'?'Подожди у стола':'Wait by the table');petTip(LANG==='ru'?'Позови пса ближе к столу':'Call the dog nearer the picnic table');cmdCome();return;}
  d.state='sit';d.timer=2;d.energy=Math.min(100,d.energy+20);
  petTrainScore(12,LANG==='ru'?'Кормление':'Fed');
}
function cmdPet(){
  const d=TRAIN.dog;if(!d||!G.petTrain)return;
  if(Math.hypot(d.x,d.z)>12){petTip(LANG==='ru'?'Позови ближе':'Call closer');return;}
  d.state='sit';d.timer=1.5;petTrainScore(6,LANG==='ru'?'Погладили':'Pet');
  if(d.tail)d.tail.rotation.z=.5;
}
function cmdTrick(name){
  const d=TRAIN.dog;if(!d||!G.petTrain)return;
  if(TRAIN.lane==='teens'){
    if(!TRAIN.combo.length){
      TRAIN.combo=['sit','come','sit'].slice();
      if(Math.random()<.5)TRAIN.combo.push('fetch');
      TRAIN.expect=0;petTip((LANG==='ru'?'Серия: ':'Combo: ')+TRAIN.combo.join(' → '));
    }
    const need=TRAIN.combo[TRAIN.expect];
    if(name!==need){TRAIN.combo=[];TRAIN.expect=0;petTrainScore(-6,LANG==='ru'?'Сбой серии':'Combo break');return;}
    TRAIN.expect++;
    if(name==='sit')cmdSit();else if(name==='come')cmdCome();else if(name==='fetch')cmdFetch();
    if(TRAIN.expect>=TRAIN.combo.length){petTrainScore(25,LANG==='ru'?'Серия закрыта':'Combo done');TRAIN.combo=[];TRAIN.expect=0;}
    return;
  }
  if(name==='sit')cmdSit();else if(name==='come')cmdCome();else if(name==='fetch')cmdFetch();
}
function buildPetTrainBar(lane){
  const bar=$('#petTrainBar');if(!bar)return;bar.innerHTML='';bar.hidden=false;
  const tip=$('#petTrainTip');if(tip)tip.hidden=false;
  const add=(lab,fn,cls)=>{const b=document.createElement('button');b.textContent=lab;if(cls)b.className=cls;b.onclick=e=>{e.preventDefault();fn();};bar.appendChild(b);};
  if(lane==='couple'){
    add(LANG==='ru'?'Ко мне':'Come',()=>cmdCome(),'prim');
    add(LANG==='ru'?'Сидеть':'Sit',cmdSit,'');
    add(LANG==='ru'?'Апорт':'Fetch',cmdFetch,'');
    add(LANG==='ru'?'Гуляй':'Free',cmdFree,'');
    add(LANG==='ru'?'Ход партнёра':'Partner turn',()=>{TRAIN.partner^=1;petTip(TRAIN.partner?(LANG==='ru'?'Ход партнёра':'Partner'):(LANG==='ru'?'Ваш ход':'Your turn'));},'');
    petTip(LANG==='ru'?'Смотрите пса во дворе. Команды с вышки — лучше, когда он смотрит на вас.':'Watch the dog in the yard. Commands score more when he faces you.');
  }else if(lane==='jackie'){
    add(LANG==='ru'?'Позвать':'Call',()=>cmdCome(),'prim');
    add(LANG==='ru'?'Кормить у стола':'Feed',cmdFeed,'');
    add(LANG==='ru'?'Погладить':'Pet',cmdPet,'');
    add(LANG==='ru'?'Сидеть':'Sit',cmdSit,'');
    petTip(LANG==='ru'?'Луна во дворе: позови, покорми у стола, погладь.':'Luna is in the yard — call, feed at the table, pet.');
  }else if(lane==='teens'){
    add('Sit',()=>cmdTrick('sit'),'');
    add('Come',()=>cmdTrick('come'),'prim');
    add('Fetch',()=>cmdTrick('fetch'),'');
    add(LANG==='ru'?'Новая серия':'New combo',()=>{TRAIN.combo=[];TRAIN.expect=0;cmdTrick('sit');},'');
    petTip(LANG==='ru'?'Закрой серию команд по порядку.':'Close the command combo in order.');
  }else{
    add(LANG==='ru'?'Погладь':'Pet',cmdPet,'big prim');
    add(LANG==='ru'?'Сюда':'Come',()=>cmdCome(),'big');
    petTip(LANG==='ru'?'Большие кнопки — пёсик во дворе.':'Big buttons — puppy in the yard.');
  }
}
function updTrainDog(dt){
  const d=TRAIN.dog;if(!d||!G.petTrain)return;
  d.phase+=dt*(2+d.spd);
  const y=H(d.x,d.z);
  if(d.state==='wander'){
    d.timer-=dt;
    const dx=d.tx-d.x,dz=d.tz-d.z,dist=Math.hypot(dx,dz)||1;
    d.spd=Math.min(2.4,dist*.35);d.heading=Math.atan2(dx,dz);
    d.x+=Math.sin(d.heading)*d.spd*dt;d.z+=Math.cos(d.heading)*d.spd*dt;
    if(dist<1.2||d.timer<=0){if(Math.random()<.35){d.state='sit';d.timer=1.5+Math.random()*2;d.spd=0;}else{pickDogWander();d.timer=2+Math.random()*3;}}
  }else if(d.state==='come'){
    const dist=Math.hypot(d.x,d.z)||1;
    d.heading=Math.atan2(-d.x,-d.z);d.spd=3.2;
    d.x+=Math.sin(d.heading)*d.spd*dt;d.z+=Math.cos(d.heading)*d.spd*dt;
    if(dist<5.5){d.state='sit';d.timer=2.5;d.spd=0;petTrainScore(10,LANG==='ru'?'У вышки':'At tower');d.loyal=Math.min(100,d.loyal+4);}
    d.timer-=dt;if(d.timer<=0){d.state='wander';pickDogWander();}
  }else if(d.state==='sit'){
    d.spd=0;d.sitT+=dt;d.timer-=dt;
    if(TRAIN.lane==='couple'&&d.sitT>1.2&&dogInView()){if(Math.floor(d.sitT*2)%2===0){/* tick */} }
    if(d.timer<=0){d.state='wander';pickDogWander();d.timer=2;}
  }else if(d.state==='fetch'){
    const dx=d.tx-d.x,dz=d.tz-d.z,dist=Math.hypot(dx,dz)||1;
    d.heading=Math.atan2(dx,dz);d.spd=3.6;
    d.x+=Math.sin(d.heading)*d.spd*dt;d.z+=Math.cos(d.heading)*d.spd*dt;
    if(TRAIN.ball)TRAIN.ball.position.set(d.tx,H(d.tx,d.tz)+.2,d.tz);
    if(dist<1.3){d.state='come';d.timer=6;if(TRAIN.ball){TRAIN.ball.position.set(d.x,H(d.x,d.z)+.35,d.z);}petTrainScore(14,LANG==='ru'?'Взял мяч':'Got ball');}
    d.timer-=dt;if(d.timer<=0){d.state='wander';pickDogWander();}
  }
  // keep in yard
  const rr=Math.hypot(d.x,d.z);if(rr>36){d.x*=32/rr;d.z*=32/rr;d.state='come';}
  d.g.position.set(d.x,y,d.z);d.g.rotation.y=d.heading;
  const swing=Math.sin(d.phase)*.55*(d.spd>0.2?1:0);
  if(d.legs){d.legs.forEach((leg,i)=>{leg.rotation.x=(i%2?1:-1)*swing;});}
  if(d.tail)d.tail.rotation.z=.2+Math.sin(d.phase*1.3)*.35;
  if(TRAIN.ball&&d.state==='come')TRAIN.ball.position.set(d.x*.3,H(d.x*.3,d.z*.3)+.25,d.z*.3);
}
function startPetTrain(lane){
  petsLoad();petsStop();audio();ygGameplay(true);
  TRAIN.lane=lane;PETS.lane=lane;TRAIN.combo=[];TRAIN.expect=0;TRAIN.partner=0;TRAIN.focus=70;
  // always train at home yard
  if(save.map!=='dania'){save.map='dania';persist();}
  if(M.id!=='dania'||!mapDecor||mapDecor.map!=='dania')buildWorld(mapById('dania'));
  clearAnimals();
  // light wildlife distraction for couple/teens
  if(lane==='couple'||lane==='teens'){spawn('deer','any');spawn('boar','any');}
  G={running:true,petTrain:true,time:lane==='couple'?120:(lane==='tots'?75:90),score:0,rival:0,shots:0,hits:0,kills:0,ammo:0,reserve:0,reloadTot:1,bonus:0,beauty:0,streak:0,lastKill:999,heads:0,bolt:0,reload:0,kick:0,breath:1,winded:0,holding:false,scoped:false,target:'deer',rivalNext:999,popT:0,photos:0,roundDeer:0,roundBoar:0,lane};
  yaw=0.2;pitch=-.12;aimYaw=yaw;aimPitch=pitch;zoom=Math.min(3,maxZoom());renderZoom();
  spawnTrainDog();
  showScreen(null);$('#hud').hidden=false;setScope(false);document.body.classList.add('pet-train');
  const names={couple:'Рэй',jackie:'Луна',teens:'Шторм',tots:'Бублик'};
  $('#mission').innerHTML=(LANG==='ru'?'Тренировка во дворе: <b>':'Yard training: <b>')+(names[lane]||'Dog')+'</b>';
  $('#mission').classList.add('family');
  $('#introName').textContent=names[lane]||'Dog';$('#introMap').textContent=LANG==='ru'?'Двор · 1464 W Dixie Hwy':'Yard · 1464 W Dixie Hwy';
  const intro=$('#intro');intro.classList.remove('go');void intro.offsetWidth;intro.classList.add('go');
  G.cond=rollConditions();if(G.cond.weather==='storm')G.cond.weather='clear';applyConditions(G.cond);ambient(true);
  $('#introCond').textContent=condText(G.cond);$('#condTxt').textContent=t('time.'+G.cond.time)+', '+t('w.'+G.cond.weather);
  feedEl.innerHTML='';buildPetTrainBar(lane);updLockHint();
  // hide rival pressure
  $('#riv').textContent='—';
}
function endPetTrain(){
  const lane=TRAIN.lane||'couple';
  const pts=Math.max(1,Math.round((G.score||0)/4));
  petsAward(pts,'yard');
  document.body.classList.remove('pet-train');
  const bar=$('#petTrainBar');if(bar){bar.hidden=true;bar.innerHTML='';}
  const tip=$('#petTrainTip');if(tip)tip.hidden=true;
  clearTrainDog();
  stopRound();
  clearAnimals();
  showScreen('pets');petsRenderHub();
  feed(LANG==='ru'?('Двор: +'+pts+' опыта'):('Yard: +'+pts+' XP'),'good');
}
"""


def main() -> None:
    text = HTML.read_text("utf-8")
    if "function startPetTrain(" in text:
        print("Map pet train already present")
        return

    text = must_replace(
        text,
        "/* === UX polish: menu, HUD, touch === */",
        CSS + "\n/* === UX polish: menu, HUD, touch === */",
        "css",
    )

    # HUD elements
    if 'id="petTrainBar"' not in text:
        text = must_replace(
            text,
            '<div id="hud" hidden>',
            '<div id="petTrainTip" hidden></div>\n<div id="petTrainBar" hidden></div>\n<div id="hud" hidden>',
            "hud_bar",
        )

    # Inject train JS before petsOpen
    text = must_replace(
        text,
        "function petsOpen(){\n  petsLoad();audio();petsStop();showScreen('pets');petsRenderHub();\n}",
        TRAIN_JS
        + "\nfunction petsOpen(){\n  petsLoad();audio();petsStop();showScreen('pets');petsRenderHub();\n}",
        "train_js",
    )

    # Lane click → map train directly (skip dumb games)
    text = must_replace(
        text,
        "function petsOpenLane(lane){\n  petsLoad();PETS.lane=lane;petsStop();\n  const map={couple:'petsCouple',jackie:'petsJackie',teens:'petsTeens',tots:'petsTots'};\n  showScreen(map[lane]||'pets');\n  const pet=$('#petsActorName_'+lane);if(pet)pet.textContent=PETS.names[lane]||'Питомец';\n  const xpEl=$('#petsLaneXp_'+lane);if(xpEl)xpEl.textContent='Опыт: '+((save.pets[lane]&&save.pets[lane].xp)|0)+' · ур. '+petsLevel((save.pets[lane]&&save.pets[lane].xp)|0);\n}",
        "function petsOpenLane(lane){\n  // Training happens on the Dania yard map — not menu toys\n  startPetTrain(lane);\n}",
        "lane_map",
    )

    # Hub copy
    text = must_replace(
        text,
        '<p class="pets-sub">Тренировки для всей семьи — у каждого возраста свои игры</p>',
        '<p class="pets-sub">Тренировки <strong>во дворе на карте</strong> — с вышки у дома. Не мини-игры в меню.</p>',
        "hub_sub",
    )
    text = must_replace(
        text,
        '<span class="hint">Свисток, ловкость, спокойный вечер</span>',
        '<span class="hint">Команды с вышки: ко мне, сидеть, апорт</span>',
        "hint_c",
    )
    text = must_replace(
        text,
        '<span class="hint">Кормление, расчёска, апорт, трюки</span>',
        '<span class="hint">Позвать Луну во дворе, покормить у стола</span>',
        "hint_j",
    )
    text = must_replace(
        text,
        '<span class="hint">Ритм, баланс заботы, парк-челлендж</span>',
        '<span class="hint">Серии команд псу на участке</span>',
        "hint_t",
    )
    text = must_replace(
        text,
        '<span class="hint">Погладь и догонялки · есть режим Адам</span>',
        '<span class="hint">Большие кнопки · пёс во дворе</span>',
        "hint_kids",
    )

    # tickGame: pet train path
    text = must_replace(
        text,
        "function tickGame(dt){\n  if(G.autoHold)G.holding=G.winded<=0&&(G.holding?G.breath>0:G.breath>.3); // phone aiming: breath is held for you, and only taken again once it has partly recovered\n  updTut(dt);if(!TUT.on)G.time-=dt; // the round clock waits while the first-run tips are on screen\n  if(G.time<=0){G.time=0;endGame();return;}",
        "function tickGame(dt){\n  if(G.petTrain){\n    if(TRAIN.msgT>0){TRAIN.msgT-=dt;if(TRAIN.msgT<=0){const tip=$('#petTrainTip');/* keep last tip */}}\n    G.time-=dt;if(G.time<=0){G.time=0;endPetTrain();return;}\n    updTrainDog(dt);\n    // soft loyalty drift\n    if(TRAIN.dog){TRAIN.dog.loyal=Math.max(20,TRAIN.dog.loyal-dt*.4);}\n    return;\n  }\n  if(G.autoHold)G.holding=G.winded<=0&&(G.holding?G.breath>0:G.breath>.3); // phone aiming: breath is held for you, and only taken again once it has partly recovered\n  updTut(dt);if(!TUT.on)G.time-=dt; // the round clock waits while the first-run tips are on screen\n  if(G.time<=0){G.time=0;endGame();return;}",
        "tick",
    )

    # stopRound clears pet-train body class
    text = must_replace(
        text,
        "function stopRound(){\n  ygGameplay(false);\n  G.running=false;G.paused=false;G.holding=false;if(locked())document.exitPointerLock();updLockHint();setScope(false);adsK=0;adsOn=false;$('#zoom').hidden=true;$('#bCancel').hidden=true;rifle.visible=false;$('#scope').classList.remove('on');\n  $('#hud').hidden=true;$('#cross').hidden=true;$('#warn').hidden=true;\n  ambient(false);calmConditions();SLOW=null;document.body.classList.remove('cine');\n}",
        "function stopRound(){\n  ygGameplay(false);\n  G.running=false;G.paused=false;G.holding=false;if(locked())document.exitPointerLock();updLockHint();setScope(false);adsK=0;adsOn=false;$('#zoom').hidden=true;$('#bCancel').hidden=true;rifle.visible=false;$('#scope').classList.remove('on');\n  $('#hud').hidden=true;$('#cross').hidden=true;$('#warn').hidden=true;\n  ambient(false);calmConditions();SLOW=null;document.body.classList.remove('cine');\n  document.body.classList.remove('pet-train');\n  const bar=$('#petTrainBar');if(bar){bar.hidden=true;bar.innerHTML='';}\n  const tip=$('#petTrainTip');if(tip)tip.hidden=true;\n  if(G.petTrain)clearTrainDog();\n}",
        "stop",
    )

    # pause quit / end: if pet train, endPetTrain instead of endGame from timer already handled
    # bQuit should work via stopRound

    # Menu hint
    text = must_replace(
        text,
        "'menu.pets.hint':'Тренировки по возрастам',",
        "'menu.pets.hint':'Во дворе на карте',",
        "hint_ru",
    )
    text = must_replace(
        text,
        "'menu.pets.hint':'Age-tier training',",
        "'menu.pets.hint':'On the yard map',",
        "hint_en",
    )

    # Disable data-pet-game handlers doing nothing useful - optional leave
    # Prevent shooting ending weirdly - fire does nothing useful in pet train due to opacity

    HTML.write_text(text)
    print(f"Updated {HTML} ({HTML.stat().st_size})")


if __name__ == "__main__":
    main()
