#!/usr/bin/env python3
"""Age-tiered pet training mini-games: couple, Jacqueline (~9), teens 15–16, toddlers."""
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n{old[:220]}")
    return text.replace(old, new, 1)


CSS = r"""
/* === Pets training (age lanes) === */
#pets.screen,#petsCouple.screen,#petsJackie.screen,#petsTeens.screen,#petsTots.screen,
#petGame.screen{
  background:linear-gradient(165deg,#1a2e24 0%,#2d4a3a 38%,#1e3a4a 100%);
  color:#f2efe6;padding:16px;align-items:stretch;justify-content:flex-start;overflow:auto}
#pets .panel,#petsCouple .panel,#petsJackie .panel,#petsTeens .panel,#petsTots .panel,#petGame .panel{
  max-width:720px;margin:0 auto;width:100%;display:flex;flex-direction:column;gap:12px}
.pets-title{font-family:"Fredoka",Oswald,system-ui,sans-serif;font-size:clamp(28px,6vw,48px);margin:4px 0 0;text-align:center;color:#f0d78c}
.pets-sub{text-align:center;opacity:.85;margin:0 0 8px;font:500 15px Rubik,system-ui,sans-serif}
.pets-petcard{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:20px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)}
.pets-avatar{font-size:52px;line-height:1;filter:drop-shadow(0 6px 0 rgba(0,0,0,.2));animation:petsBob 2.4s ease-in-out infinite}
@keyframes petsBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.pets-meta{flex:1;min-width:0}
.pets-meta h3{margin:0;font:700 18px Fredoka,Oswald,sans-serif}
.pets-bar{height:10px;border-radius:999px;background:rgba(0,0,0,.25);overflow:hidden;margin-top:8px}
.pets-bar>i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#7ad7a0,#f0d78c);border-radius:inherit;transition:width .35s ease}
.pets-lanes{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:520px){.pets-lanes{grid-template-columns:1fr}}
.pets-lane{border:0;border-radius:22px;padding:18px 14px;text-align:left;cursor:pointer;color:#fff;display:flex;flex-direction:column;gap:6px;box-shadow:0 10px 0 rgba(0,0,0,.15);transition:transform .12s}
.pets-lane:active{transform:translateY(4px);box-shadow:0 4px 0 rgba(0,0,0,.15)}
.pets-lane .who{font:700 15px Rubik,system-ui,sans-serif;opacity:.9}
.pets-lane .name{font:700 clamp(18px,4.5vw,24px) Fredoka,Oswald,sans-serif}
.pets-lane .hint{font:500 13px Rubik,system-ui,sans-serif;opacity:.85;line-height:1.35}
.pets-lane.couple{background:linear-gradient(145deg,#3d6b5a,#2a4a6a)}
.pets-lane.jackie{background:linear-gradient(145deg,#c45d8a,#7a5ccc)}
.pets-lane.teens{background:linear-gradient(145deg,#2f6f9a,#1f4d6e)}
.pets-lane.tots{background:linear-gradient(145deg,#e08945,#d45a6a)}
.pets-backrow{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px}
.pets-btn{border:0;border-radius:16px;padding:12px 16px;font:700 15px Rubik,system-ui,sans-serif;cursor:pointer;background:rgba(255,255,255,.14);color:#fff}
.pets-btn.primary{background:linear-gradient(135deg,#f0d78c,#e8a85a);color:#2a2418}
.pets-games{display:grid;grid-template-columns:1fr;gap:10px}
.pets-game{border:0;border-radius:18px;padding:16px;text-align:left;cursor:pointer;background:rgba(255,255,255,.1);color:#fff;display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center}
.pets-game .em{font-size:36px}
.pets-game .t{font:700 17px Fredoka,Oswald,sans-serif}
.pets-game .d{font:500 13px Rubik,system-ui,sans-serif;opacity:.8;margin-top:2px}
.pets-game .go{font:700 14px Rubik,system-ui,sans-serif;opacity:.7}
#petStage{position:relative;flex:1;min-height:320px;border-radius:22px;overflow:hidden;background:rgba(0,0,0,.22);touch-action:none;user-select:none}
.pet-hud{display:flex;justify-content:space-between;align-items:center;gap:8px;font:700 16px Fredoka,Oswald,sans-serif}
.pet-msg{position:absolute;left:50%;top:12%;transform:translateX(-50%);background:rgba(0,0,0,.45);padding:8px 14px;border-radius:999px;font:700 15px Rubik,system-ui,sans-serif;pointer-events:none;z-index:5;white-space:nowrap}
.pet-actor{position:absolute;font-size:min(18vw,96px);line-height:1;transition:left .25s linear, top .25s linear, transform .2s;z-index:2;filter:drop-shadow(0 8px 0 rgba(0,0,0,.18))}
.pet-zone{position:absolute;border:3px dashed rgba(240,215,140,.75);border-radius:50%;pointer-events:none}
.pet-gate{position:absolute;width:18px;height:70px;border-radius:8px;background:#f0d78c;box-shadow:0 0 0 3px rgba(0,0,0,.2)}
.pet-ball{position:absolute;width:36px;height:36px;border-radius:50%;background:radial-gradient(circle at 30% 30%,#fff,#ff6b4a 55%,#b8321a);box-shadow:0 4px 0 rgba(0,0,0,.2);z-index:3}
.pet-food{position:absolute;font-size:42px;z-index:3;cursor:pointer;touch-action:none}
.pet-spark{position:absolute;pointer-events:none;font-size:28px;animation:petGone .55s ease-out forwards;z-index:6}
@keyframes petGone{to{opacity:0;transform:translateY(-40px) scale(1.4)}}
.pet-meter{display:flex;gap:8px;margin-top:6px}
.pet-meter span{flex:1;height:12px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden}
.pet-meter span>i{display:block;height:100%;width:50%;background:#7ad7a0}
.pet-choices{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:8px}
.pet-choices button{border:0;border-radius:14px;padding:12px 14px;font:700 14px Rubik,system-ui,sans-serif;background:rgba(255,255,255,.16);color:#fff;cursor:pointer}
.pet-simon{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:16px;height:100%;box-sizing:border-box}
.pet-simon button{border:0;border-radius:22px;font:700 clamp(18px,5vw,28px) Fredoka,Oswald,sans-serif;color:#fff;cursor:pointer;opacity:.85;transition:transform .1s,opacity .1s,filter .1s}
.pet-simon button.lit{opacity:1;filter:brightness(1.25);transform:scale(1.04)}
.pet-stroke-path{position:absolute;inset:18% 12%;border:3px dashed rgba(255,255,255,.35);border-radius:40% 60% 55% 45%;pointer-events:none}
"""

JS = r"""
/* ---------- Pets training mini-games (age lanes) ---------- */
const PETS={
  lane:null,game:null,raf:0,score:0,combo:0,timer:null,running:false,
  petEmoji:'🐕',names:{couple:'Рэй',jackie:'Луна',teens:'Шторм',tots:'Бублик'}
};
function petsLoad(){
  if(!save.pets)save.pets={couple:{xp:0,best:{}},jackie:{xp:0,best:{}},teens:{xp:0,best:{}},tots:{xp:0,best:{}}};
  ['couple','jackie','teens','tots'].forEach(k=>{
    if(!save.pets[k])save.pets[k]={xp:0,best:{}};
    if(!save.pets[k].best)save.pets[k].best={};
  });
}
function petsLevel(xp){return Math.floor(Math.sqrt((xp||0)/12))+1;}
function petsXpToNext(xp){const lv=petsLevel(xp);return (lv*lv*12)-(xp||0);}
function petsBeep(k){
  audio();
  if(k==='ok'){tone(520,.07,.09,'sine');tone(780,.09,.07,'sine',.05);}
  else if(k==='bad'){tone(180,.12,.1,'sawtooth');}
  else if(k==='win'){tone(660,.08,.1,'sine');tone(880,.1,.08,'sine',.06);tone(1175,.14,.07,'sine',.12);}
  else if(k==='soft'){tone(440,.06,.06,'triangle');}
  else tone(360,.05,.07,'sine');
}
function petsOpen(){
  petsLoad();audio();petsStop();showScreen('pets');petsRenderHub();
}
function petsRenderHub(){
  petsLoad();
  const name=$('#petsPetName'), bar=$('#petsXpBar'), lvl=$('#petsLvl'), tip=$('#petsXpTip');
  const total=(save.pets.couple.xp+save.pets.jackie.xp+save.pets.teens.xp+save.pets.tots.xp)|0;
  const lv=petsLevel(total);const need=lv*lv*12;const prev=(lv-1)*(lv-1)*12;const pct=Math.min(100,((total-prev)/Math.max(1,need-prev))*100);
  if(name)name.textContent='Семейные питомцы';
  if(lvl)lvl.textContent='Ур. '+lv;
  if(bar)bar.style.width=pct+'%';
  if(tip)tip.textContent='Общий опыт тренировок: '+total+' · до след. ур. ~'+Math.max(0,need-total);
  [['couple','petsLaneCoupleBest'],['jackie','petsLaneJackieBest'],['teens','petsLaneTeensBest'],['tots','petsLaneTotsBest']].forEach(([k,id])=>{
    const el=$(id);if(!el)return;el.textContent='опыт '+((save.pets[k]&&save.pets[k].xp)|0);
  });
}
function petsOpenLane(lane){
  petsLoad();PETS.lane=lane;petsStop();
  const map={couple:'petsCouple',jackie:'petsJackie',teens:'petsTeens',tots:'petsTots'};
  showScreen(map[lane]||'pets');
  const pet=$('#petsActorName_'+lane);if(pet)pet.textContent=PETS.names[lane]||'Питомец';
  const xpEl=$('#petsLaneXp_'+lane);if(xpEl)xpEl.textContent='Опыт: '+((save.pets[lane]&&save.pets[lane].xp)|0)+' · ур. '+petsLevel((save.pets[lane]&&save.pets[lane].xp)|0);
}
function petsAward(pts,gameId){
  petsLoad();const lane=PETS.lane||'couple';
  save.pets[lane].xp=(save.pets[lane].xp|0)+Math.max(1,pts|0);
  const b=save.pets[lane].best[gameId]|0;if((pts|0)>b)save.pets[lane].best[gameId]=pts|0;
  persist();petsBeep('win');
}
function petsStop(){
  PETS.running=false;PETS.game=null;cancelAnimationFrame(PETS.raf);clearInterval(PETS.timer);PETS.timer=null;
  const st=$('#petStage');if(st){st.innerHTML='';st.onpointerdown=st.onpointermove=st.onpointerup=st.onclick=null;}
  const ch=$('#petChoices');if(ch)ch.innerHTML='';
}
function petsStartGame(gameId){
  petsStop();PETS.game=gameId;PETS.score=0;PETS.combo=0;PETS.running=true;
  showScreen('petGame');
  const title=$('#petGameTitle');const score=$('#petGameScore');
  const labels={
    whistle:'Свисток и «ко мне»',agility:'Полоса ловкости',calm:'Спокойный вечер',
    feed:'Накорми Луну',brush:'Расчеши шёрстку',fetch:'Апорт!',tricks:'Трюки по памяти',
    rhythm:'Ритм-команды',balance:'Баланс заботы',park:'Парк-челлендж',
    petme:'Погладь Бублика',chase:'Догонялки'
  };
  if(title)title.textContent=labels[gameId]||'Тренировка';
  if(score)score.textContent='0';
  const back=$('#bPetGameBack');if(back)back.onclick=()=>{petsStop();petsOpenLane(PETS.lane);};
  if(gameId==='whistle')petGameWhistle();
  else if(gameId==='agility')petGameAgility();
  else if(gameId==='calm')petGameCalm();
  else if(gameId==='feed')petGameFeed();
  else if(gameId==='brush')petGameBrush();
  else if(gameId==='fetch')petGameFetch();
  else if(gameId==='tricks')petGameTricks();
  else if(gameId==='rhythm')petGameRhythm();
  else if(gameId==='balance')petGameBalance();
  else if(gameId==='park')petGamePark();
  else if(gameId==='petme')petGamePetMe();
  else if(gameId==='chase')petGameChase();
}
function petSetScore(n){PETS.score=n|0;const el=$('#petGameScore');if(el)el.textContent=String(PETS.score);}
function petSpark(stage,x,y,emoji){
  const s=document.createElement('div');s.className='pet-spark';s.textContent=emoji||'✨';
  s.style.left=x+'px';s.style.top=y+'px';stage.appendChild(s);setTimeout(()=>s.remove(),560);
}
function petMsg(stage,text){
  let m=stage.querySelector('.pet-msg');if(!m){m=document.createElement('div');m.className='pet-msg';stage.appendChild(m);}
  m.textContent=text;
}

/* Couple: whistle timing */
function petGameWhistle(){
  const stage=$('#petStage');if(!stage)return;
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🐕';stage.appendChild(pet);
  const zone=document.createElement('div');zone.className='pet-zone';zone.style.width=zone.style.height='72px';stage.appendChild(zone);
  let ang=0,hits=0,miss=0,t0=performance.now();
  petMsg(stage,'Жми, когда пёс в жёлтом круге');
  function placeZone(){
    const r=stage.getBoundingClientRect();
    zone.style.left=(r.width*0.5-36+(Math.random()*120-60))+'px';
    zone.style.top=(r.height*0.55-36+(Math.random()*80-40))+'px';
  }
  placeZone();
  function frame(now){
    if(!PETS.running||PETS.game!=='whistle')return;
    const r=stage.getBoundingClientRect();ang+=(now-t0)*0.0022;t0=now;
    const cx=r.width*0.5, cy=r.height*0.52, rad=Math.min(r.width,r.height)*0.28;
    pet.style.left=(cx+Math.cos(ang)*rad-28)+'px';pet.style.top=(cy+Math.sin(ang)*rad-28)+'px';
    PETS.raf=requestAnimationFrame(frame);
  }
  PETS.raf=requestAnimationFrame(frame);
  stage.onpointerdown=e=>{
    if(!PETS.running)return;e.preventDefault();
    const pr=pet.getBoundingClientRect(), zr=zone.getBoundingClientRect();
    const pcx=pr.left+pr.width/2, pcy=pr.top+pr.height/2;
    const zcx=zr.left+zr.width/2, zcy=zr.top+zr.height/2;
    const d=Math.hypot(pcx-zcx,pcy-zcy);
    if(d<58){hits++;petSetScore(PETS.score+10+PETS.combo*2);PETS.combo++;petsBeep('ok');petSpark(stage,pcx-stage.getBoundingClientRect().left,pcy-stage.getBoundingClientRect().top,'⭐');petMsg(stage,'Ко мне! +');placeZone();}
    else{miss++;PETS.combo=0;petsBeep('bad');petMsg(stage,'Мимо — подожди круг');}
    if(hits+miss>=12){petsAward(PETS.score,'whistle');petMsg(stage,'Готово! Счёт '+PETS.score);PETS.running=false;setTimeout(()=>petsOpenLane('couple'),1200);}
  };
}

/* Couple: agility gates */
function petGameAgility(){
  const stage=$('#petStage');if(!stage)return;
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🐕';pet.style.left='8%';pet.style.top='60%';stage.appendChild(pet);
  petMsg(stage,'Тап по жёлтым калиткам вовремя');
  let gate=null,cleared=0,fails=0;
  function spawn(){
    if(!PETS.running)return;
    if(gate)gate.remove();
    gate=document.createElement('div');gate.className='pet-gate';
    const r=stage.getBoundingClientRect();
    gate.style.left=(r.width*0.85)+'px';gate.style.top=(r.height*0.35+Math.random()*r.height*0.25)+'px';
    stage.appendChild(gate);
    let x=r.width*0.85;const speed=2.8+cleared*0.15;
    const move=()=>{
      if(!PETS.running||!gate)return;x-=speed;gate.style.left=x+'px';
      pet.style.left=Math.min(70,(8+((r.width*0.85-x)/r.width)*55))+'%';
      if(x<-30){fails++;PETS.combo=0;petsBeep('bad');petMsg(stage,'Пропуск');cleared++;if(cleared>=10){finish();return;}spawn();return;}
      PETS.raf=requestAnimationFrame(move);
    };
    PETS.raf=requestAnimationFrame(move);
  }
  function finish(){petsAward(PETS.score,'agility');petMsg(stage,'Финиш! '+PETS.score);PETS.running=false;setTimeout(()=>petsOpenLane('couple'),1100);}
  stage.onpointerdown=e=>{
    if(!gate||!PETS.running)return;e.preventDefault();
    const x=parseFloat(gate.style.left)||0;const r=stage.getBoundingClientRect();
    if(x>r.width*0.28&&x<r.width*0.55){petSetScore(PETS.score+12+PETS.combo*3);PETS.combo++;petsBeep('ok');petSpark(stage,x,100,'💨');cleared++;gate.remove();gate=null;if(cleared>=10)finish();else spawn();}
    else{petsBeep('bad');PETS.combo=0;petMsg(stage,'Рано/поздно');}
  };
  spawn();
}

/* Couple: calm evening choices */
function petGameCalm(){
  const stage=$('#petStage');if(!stage)return;const choices=$('#petChoices');
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🐕';pet.style.left='40%';pet.style.top='40%';stage.appendChild(pet);
  let calm=50,round=0;
  const events=[
    {q:'Пёс возбуждён после прогулки',ok:'Тихий голос',bad:'Ещё разбегаться'},
    {q:'Гроза за окном',ok:'Лечь рядом',bad:'Игнорировать'},
    {q:'Хочет играть в 23:00',ok:'Жевательная игрушка',bad:'Активный апортик'},
    {q:'Тянет поводок у дома',ok:'Стоп и жди',bad:'Тащить силой'},
    {q:'Устал после тренировки',ok:'Вода и отдых',bad:'Ещё круги'},
    {q:'Лает на соседей',ok:'Отвлечь лакомством',bad:'Кричать сильнее'}
  ];
  function show(){
    if(round>=6){petSetScore(Math.max(0,calm));petsAward(Math.round(calm/2),'calm');petMsg(stage,calm>=60?'Спокойный вечер 💛':'Нужен ещё один вечер');PETS.running=false;setTimeout(()=>petsOpenLane('couple'),1200);return;}
    const ev=events[round%events.length];petMsg(stage,ev.q);
    if(!choices)return;choices.innerHTML='';
    const opts=Math.random()<0.5?[ev.ok,ev.bad]:[ev.bad,ev.ok];
    opts.forEach(lab=>{
      const b=document.createElement('button');b.textContent=lab;
      b.onclick=()=>{
        if(lab===ev.ok){calm=Math.min(100,calm+12);petsBeep('ok');pet.style.transform='scale(1.08)';petSetScore(calm);}
        else{calm=Math.max(0,calm-14);petsBeep('bad');pet.style.transform='scale(.92)';petSetScore(calm);}
        setTimeout(()=>{pet.style.transform='';},200);round++;show();
      };choices.appendChild(b);
    });
  }
  show();
}

/* Jackie: feed */
function petGameFeed(){
  const stage=$('#petStage');if(!stage)return;
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🦮';pet.style.left='42%';pet.style.top='48%';stage.appendChild(pet);
  petMsg(stage,'Тапни правильную еду для Луны');
  const good=['🥩','🦴','🍗','🥕'], bad=['🍫','🧦','🍾','🌶️'];
  let need=8;
  function spawn(){
    if(!PETS.running)return;stage.querySelectorAll('.pet-food').forEach(n=>n.remove());
    const items=[];
    for(let i=0;i<5;i++){
      const ok=Math.random()<0.55;const em=ok?good[Math.floor(Math.random()*good.length)]:bad[Math.floor(Math.random()*bad.length)];
      const f=document.createElement('div');f.className='pet-food';f.textContent=em;f.dataset.ok=ok?'1':'0';
      f.style.left=(8+Math.random()*75)+'%';f.style.top=(8+Math.random()*55)+'%';
      f.onpointerdown=e=>{e.preventDefault();e.stopPropagation();
        if(f.dataset.ok==='1'){petSetScore(PETS.score+8);petsBeep('ok');petSpark(stage,f.offsetLeft,f.offsetTop,'💛');need--;}
        else{petSetScore(Math.max(0,PETS.score-3));petsBeep('bad');PETS.combo=0;}
        f.remove();if(need<=0){petsAward(PETS.score,'feed');petMsg(stage,'Луна сыта!');PETS.running=false;setTimeout(()=>petsOpenLane('jackie'),1000);}
        else if(stage.querySelectorAll('.pet-food').length===0)spawn();
      };
      stage.appendChild(f);items.push(f);
    }
  }
  spawn();
}

/* Jackie: brush */
function petGameBrush(){
  const stage=$('#petStage');if(!stage)return;
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🐩';pet.style.left='38%';pet.style.top='36%';stage.appendChild(pet);
  const path=document.createElement('div');path.className='pet-stroke-path';stage.appendChild(path);
  petMsg(stage,'Веди пальцем по контуру — расчёсывай');
  let covered=0,last=null;
  stage.onpointerdown=e=>{e.preventDefault();last={x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId);};
  stage.onpointermove=e=>{
    if(!last||!PETS.running)return;e.preventDefault();
    const dist=Math.hypot(e.clientX-last.x,e.clientY-last.y);
    if(dist>16){covered+=dist;last={x:e.clientX,y:e.clientY};petSetScore(Math.min(100,Math.floor(covered/18)));
      if(PETS.score%8===0){petsBeep('soft');petSpark(stage,e.clientX-stage.getBoundingClientRect().left,e.clientY-stage.getBoundingClientRect().top,'✨');}
      pet.style.transform='rotate('+((PETS.score%2)?6:-6)+'deg)';
      if(PETS.score>=100){petsAward(40,'brush');petMsg(stage,'Блестит!');PETS.running=false;setTimeout(()=>petsOpenLane('jackie'),900);}
    }
  };
  stage.onpointerup=()=>{last=null;pet.style.transform='';};
}

/* Jackie: fetch */
function petGameFetch(){
  const stage=$('#petStage');if(!stage)return;
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🐕';pet.style.left='10%';pet.style.top='55%';stage.appendChild(pet);
  const ball=document.createElement('div');ball.className='pet-ball';stage.appendChild(ball);
  petMsg(stage,'Тапни мяч, когда он рядом с псом');
  let x=80,y=40,vx=-2.2,vy=1.4,caught=0;
  function loop(){
    if(!PETS.running||PETS.game!=='fetch')return;
    const r=stage.getBoundingClientRect();x+=vx;y+=vy;
    if(x<4||x>r.width-40)vx*=-1;if(y<4||y>r.height-40)vy*=-1;
    ball.style.left=x+'px';ball.style.top=y+'px';
    const px=r.width*0.12, py=r.height*0.55;
    pet.style.left=(px+(x-px)*0.04)+'px';pet.style.top=(py+(y-py)*0.03)+'px';
    PETS.raf=requestAnimationFrame(loop);
  }
  stage.onpointerdown=e=>{
    if(!PETS.running)return;e.preventDefault();
    const r=stage.getBoundingClientRect();const petR=pet.getBoundingClientRect();
    const d=Math.hypot((petR.left+30)-(r.left+x+18),(petR.top+30)-(r.top+y+18));
    if(d<90){caught++;petSetScore(PETS.score+15);petsBeep('ok');petSpark(stage,x,y,'🎾');vx= (Math.random()*.5+1.8)*(Math.random()<.5?-1:1);vy=(Math.random()*2-1)*2;
      if(caught>=6){petsAward(PETS.score,'fetch');petMsg(stage,'Апорт освоен!');PETS.running=false;setTimeout(()=>petsOpenLane('jackie'),1000);}}
    else petsBeep('bad');
  };
  PETS.raf=requestAnimationFrame(loop);
}

/* Jackie: simon tricks */
function petGameTricks(){
  const stage=$('#petStage');if(!stage)return;
  const wrap=document.createElement('div');wrap.className='pet-simon';stage.appendChild(wrap);
  const cmds=[{id:'sit',lab:'Сидеть',col:'#5a9b7a'},{id:'paw',lab:'Лапу',col:'#c45d8a'},{id:'roll',lab:'Кувырок',col:'#5a8fc4'},{id:'speak',lab:'Голос',col:'#d4a24c'}];
  const btns={};cmds.forEach(c=>{const b=document.createElement('button');b.textContent=c.lab;b.style.background=c.col;wrap.appendChild(b);btns[c.id]=b;});
  let seq=[],expect=0,round=1,input=false;
  petMsg(stage,'Запомни порядок трюков');
  async function flash(id){const b=btns[id];b.classList.add('lit');petsBeep('soft');await new Promise(r=>setTimeout(r,420));b.classList.remove('lit');await new Promise(r=>setTimeout(r,140));}
  async function playSeq(){
    input=false;petMsg(stage,'Смотри…');
    for(const id of seq){if(!PETS.running)return;await flash(id);}
    expect=0;input=true;petMsg(stage,'Повтори!');
  }
  function nextRound(){
    seq.push(cmds[Math.floor(Math.random()*cmds.length)].id);
    playSeq();
  }
  Object.keys(btns).forEach(id=>{
    btns[id].onpointerdown=e=>{
      e.preventDefault();if(!input||!PETS.running)return;
      if(id===seq[expect]){flash(id);expect++;petSetScore(PETS.score+5);
        if(expect>=seq.length){petsBeep('ok');round++;if(round>5){petsAward(PETS.score+20,'tricks');petMsg(stage,'Луна — звезда!');PETS.running=false;setTimeout(()=>petsOpenLane('jackie'),1100);}else setTimeout(nextRound,500);}
      }else{petsBeep('bad');petMsg(stage,'Заново!');seq=[];round=1;petSetScore(Math.max(0,PETS.score-5));setTimeout(nextRound,600);}
    };
  });
  nextRound();
}

/* Teens: rhythm */
function petGameRhythm(){
  const stage=$('#petStage');if(!stage)return;
  petMsg(stage,'Тап в такт — когда вспышка');
  const beat=document.createElement('div');beat.className='pet-actor';beat.textContent='🐾';beat.style.left='42%';beat.style.top='40%';stage.appendChild(beat);
  let next=performance.now()+900,hits=0,done=0,windowMs=160;
  function pulse(){
    if(!PETS.running)return;
    beat.style.transform='scale(1.35)';petsBeep('soft');
    setTimeout(()=>{if(beat)beat.style.transform='';},120);
    next=performance.now()+700-Math.min(220,done*12);
    done++;
    if(done>16){petsAward(PETS.score,'rhythm');petMsg(stage,'Комбо закрыто');PETS.running=false;setTimeout(()=>petsOpenLane('teens'),1000);return;}
    PETS.timer=setTimeout(pulse,next-performance.now());
  }
  stage.onpointerdown=e=>{
    e.preventDefault();if(!PETS.running)return;
    const dt=Math.abs(performance.now()-(next- (700-Math.min(220,done*12))));
    // compare to last scheduled flash: use proximity to now vs flash moments
    const err=Math.min(Math.abs(performance.now()-next), Math.abs(performance.now()-(next-(700-Math.min(220,Math.max(0,done-1)*12)))));
    if(err<windowMs){hits++;PETS.combo++;petSetScore(PETS.score+10+Math.min(20,PETS.combo));petsBeep('ok');petSpark(stage,stage.clientWidth/2,stage.clientHeight/2,'🔥');}
    else{PETS.combo=0;petsBeep('bad');}
  };
  pulse();
}

/* Teens: balance meters */
function petGameBalance(){
  const stage=$('#petStage');if(!stage)return;const choices=$('#petChoices');
  const meters=document.createElement('div');meters.className='pet-meter';stage.appendChild(meters);
  const stats={energy:55,loyalty:55,focus:55};
  const keys=['energy','loyalty','focus'];const labels={energy:'Энергия',loyalty:'Доверие',focus:'Фокус'};
  const bars={};
  keys.forEach(k=>{const s=document.createElement('span');const i=document.createElement('i');s.appendChild(i);meters.appendChild(s);bars[k]=i;s.title=labels[k];});
  function paint(){keys.forEach(k=>{bars[k].style.width=stats[k]+'%';bars[k].style.background=stats[k]<30?'#e07070':stats[k]>75?'#7ad7a0':'#f0d78c';});petSetScore(Math.round((stats.energy+stats.loyalty+stats.focus)/3));}
  petMsg(stage,'Держи все шкалы в зелёной зоне');
  let turn=0;
  const acts=[
    {n:'Пробежка',d:{energy:-12,loyalty:6,focus:4}},
    {n:'Обучение',d:{energy:-8,loyalty:4,focus:12}},
    {n:'Обнимашки',d:{energy:4,loyalty:14,focus:-6}},
    {n:'Сон',d:{energy:18,loyalty:2,focus:-4}},
    {n:'Игра с мячом',d:{energy:-10,loyalty:8,focus:6}},
    {n:'Дрессура',d:{energy:-6,loyalty:2,focus:14}}
  ];
  function round(){
    paint();
    if(turn>=8){
      const ok=keys.every(k=>stats[k]>=35&&stats[k]<=90);
      if(ok)petsAward(PETS.score,'balance');else petsAward(Math.max(5,Math.floor(PETS.score/3)),'balance');
      petMsg(stage,ok?'Шторм в форме':'Есть перекос — ещё разок');PETS.running=false;setTimeout(()=>petsOpenLane('teens'),1100);return;
    }
    if(!choices)return;choices.innerHTML='';
    const shuffle=acts.slice().sort(()=>Math.random()-0.5).slice(0,3);
    shuffle.forEach(a=>{
      const b=document.createElement('button');b.textContent=a.n;
      b.onclick=()=>{keys.forEach(k=>stats[k]=Math.max(0,Math.min(100,stats[k]+(a.d[k]||0))));petsBeep('ok');turn++;round();};
      choices.appendChild(b);
    });
    petMsg(stage,'Ход '+(turn+1)+'/8');
  }
  round();
}

/* Teens: park challenge */
function petGamePark(){
  const stage=$('#petStage');if(!stage)return;
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🐺';stage.appendChild(pet);
  petMsg(stage,'Собирай жетоны, избегай луж');
  let t=0, alive=true;
  const tokens=[];
  function spawnTok(bad){
    const el=document.createElement('div');el.className='pet-food';el.textContent=bad?'💧':'🏅';el.dataset.bad=bad?'1':'0';
    el.style.left=(10+Math.random()*75)+'%';el.style.top='-10%';stage.appendChild(el);tokens.push({el,y:-10,bad,speed:0.35+Math.random()*0.35});
  }
  stage.onpointermove=stage.onpointerdown=e=>{
    if(!alive)return;const r=stage.getBoundingClientRect();
    const x=((e.clientX-r.left)/r.width)*100;pet.style.left=Math.max(5,Math.min(85,x))+'%';pet.style.top='70%';
  };
  pet.style.left='45%';pet.style.top='70%';
  function loop(){
    if(!PETS.running||!alive)return;t++;
    if(t%28===0)spawnTok(Math.random()<0.28);
    const pr=pet.getBoundingClientRect(), sr=stage.getBoundingClientRect();
    tokens.forEach(tok=>{
      tok.y+=tok.speed*2.2;tok.el.style.top=tok.y+'%';
      const tr=tok.el.getBoundingClientRect();
      if(Math.hypot((tr.left+20)-(pr.left+30),(tr.top+20)-(pr.top+30))<48){
        if(tok.bad){alive=false;petsBeep('bad');petsAward(PETS.score,'park');petMsg(stage,'Лужа! Счёт '+PETS.score);setTimeout(()=>petsOpenLane('teens'),1100);}
        else{petSetScore(PETS.score+10);petsBeep('ok');tok.el.remove();tok.y=200;}
      }
    });
    for(let i=tokens.length-1;i>=0;i--){if(tokens[i].y>110){tokens[i].el.remove();tokens.splice(i,1);}}
    if(PETS.score>=80){alive=false;petsAward(PETS.score,'park');petMsg(stage,'Парк пройден!');setTimeout(()=>petsOpenLane('teens'),1000);return;}
    PETS.raf=requestAnimationFrame(loop);
  }
  PETS.raf=requestAnimationFrame(loop);
}

/* Tots: pet the puppy */
function petGamePetMe(){
  const stage=$('#petStage');if(!stage)return;
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🐶';pet.style.left='36%';pet.style.top='34%';pet.style.fontSize='min(36vw,160px)';stage.appendChild(pet);
  petMsg(stage,'Гладь собачку!');
  stage.onpointerdown=e=>{
    e.preventDefault();if(!PETS.running)return;
    petSetScore(PETS.score+1);petsBeep('soft');
    pet.style.transform='scale(1.12) rotate('+(Math.random()*16-8)+'deg)';
    petSpark(stage,e.clientX-stage.getBoundingClientRect().left,e.clientY-stage.getBoundingClientRect().top,['💛','⭐','✨'][PETS.score%3]);
    setTimeout(()=>{pet.style.transform='';},180);
    if(PETS.score>0&&PETS.score%10===0)petsBeep('win');
    if(PETS.score>=20){petsAward(15,'petme');petMsg(stage,'Бублик счастлив!');/* keep playing */}
  };
}

/* Tots: chase */
function petGameChase(){
  const stage=$('#petStage');if(!stage)return;
  const pet=document.createElement('div');pet.className='pet-actor';pet.textContent='🐶';stage.appendChild(pet);
  petMsg(stage,'Догони собачку!');
  function move(){
    if(!PETS.running)return;
    pet.style.left=(8+Math.random()*70)+'%';pet.style.top=(12+Math.random()*60)+'%';
  }
  move();
  pet.style.pointerEvents='auto';pet.style.cursor='pointer';
  pet.onpointerdown=e=>{
    e.preventDefault();e.stopPropagation();
    petSetScore(PETS.score+1);petsBeep('ok');petSpark(stage,pet.offsetLeft,pet.offsetTop,'🎉');move();
    if(PETS.score>=15){petsAward(12,'chase');petMsg(stage,'Ура!');}
  };
  PETS.timer=setInterval(()=>{if(PETS.running)move();},1600);
}
"""


def main() -> None:
    text = HTML.read_text("utf-8")
    if "Pets training mini-games" in text or "function petsOpen(" in text:
        print("Pets mode already present — rewriting via marker wipe not supported; abort if partial")
        if "petGameWhistle" in text:
            print("Already complete")
            return

    if "/* === Pets training" not in text:
        text = must_replace(
            text,
            "/* === Adam toddler mode (1y 8m) === */",
            CSS + "\n/* === Adam toddler mode (1y 8m) === */",
            "css",
        )

    if 'id="bPets"' not in text:
        text = must_replace(
            text,
            '<button class="btn" id="bAdam" style="width:100%;max-width:340px;margin:10px 0 6px;background:#ff8a4c;border-color:#ff8a4c;color:#fff;font:700 20px Fredoka,Oswald,sans-serif">Адам · 1 годик</button>',
            '<button class="btn" id="bAdam" style="width:100%;max-width:340px;margin:10px 0 6px;background:#ff8a4c;border-color:#ff8a4c;color:#fff;font:700 20px Fredoka,Oswald,sans-serif">Адам · 1 годик</button>\n'
            '    <button class="btn" id="bPets" style="width:100%;max-width:340px;margin:0 0 8px;background:#3d6b5a;border-color:#3d6b5a;color:#fff;font:700 18px Fredoka,Oswald,sans-serif">🐕 Питомцы · тренировки</button>',
            "menu_btn",
        )

    if 'id="pets"' not in text:
        screens = r'''
<section class="screen" id="pets" hidden>
  <div class="panel">
    <h2 class="pets-title">Питомцы</h2>
    <p class="pets-sub">Тренировки для всей семьи — у каждого возраста свои игры</p>
    <div class="pets-petcard">
      <div class="pets-avatar">🐕</div>
      <div class="pets-meta">
        <h3 id="petsPetName">Семейные питомцы</h3>
        <div id="petsLvl">Ур. 1</div>
        <div class="pets-bar"><i id="petsXpBar"></i></div>
        <div id="petsXpTip" style="font-size:12px;opacity:.75;margin-top:6px"></div>
      </div>
    </div>
    <div class="pets-lanes">
      <button class="pets-lane couple" id="bPetsCouple" type="button">
        <span class="who">Мы с женой</span>
        <span class="name">Пара</span>
        <span class="hint">Свисток, ловкость, спокойный вечер</span>
        <span class="hint" id="petsLaneCoupleBest"></span>
      </button>
      <button class="pets-lane jackie" id="bPetsJackie" type="button">
        <span class="who">~9 лет</span>
        <span class="name">Жаклин</span>
        <span class="hint">Кормление, расчёска, апорт, трюки</span>
        <span class="hint" id="petsLaneJackieBest"></span>
      </button>
      <button class="pets-lane teens" id="bPetsTeens" type="button">
        <span class="who">15–16 лет</span>
        <span class="name">Подростки</span>
        <span class="hint">Ритм, баланс заботы, парк-челлендж</span>
        <span class="hint" id="petsLaneTeensBest"></span>
      </button>
      <button class="pets-lane tots" id="bPetsTots" type="button">
        <span class="who">Малыши</span>
        <span class="name">Адам и младшие</span>
        <span class="hint">Погладь и догонялки · есть режим Адам</span>
        <span class="hint" id="petsLaneTotsBest"></span>
      </button>
    </div>
    <div class="pets-backrow">
      <button class="pets-btn" type="button" data-go="menu">← Меню</button>
    </div>
  </div>
</section>
<section class="screen" id="petsCouple" hidden>
  <div class="panel">
    <h2 class="pets-title">Пара · <span id="petsActorName_couple">Рэй</span></h2>
    <p class="pets-sub" id="petsLaneXp_couple">Опыт</p>
    <div class="pets-games">
      <button class="pets-game" type="button" data-pet-game="whistle"><span class="em">📣</span><span><div class="t">Свисток</div><div class="d">Жми, когда пёс в круге — команда «ко мне»</div></span><span class="go">▶</span></button>
      <button class="pets-game" type="button" data-pet-game="agility"><span class="em">🚧</span><span><div class="t">Ловкость</div><div class="d">Калитки на двоих: тап вовремя</div></span><span class="go">▶</span></button>
      <button class="pets-game" type="button" data-pet-game="calm"><span class="em">🌙</span><span><div class="t">Спокойный вечер</div><div class="d">Выберите верную реакцию — успокойте пса</div></span><span class="go">▶</span></button>
    </div>
    <div class="pets-backrow"><button class="pets-btn" type="button" id="bPetsBackCouple">← Питомцы</button></div>
  </div>
</section>
<section class="screen" id="petsJackie" hidden>
  <div class="panel">
    <h2 class="pets-title">Жаклин · <span id="petsActorName_jackie">Луна</span></h2>
    <p class="pets-sub" id="petsLaneXp_jackie">Опыт</p>
    <div class="pets-games">
      <button class="pets-game" type="button" data-pet-game="feed"><span class="em">🥩</span><span><div class="t">Накорми</div><div class="d">Выбери правильную еду для Луны</div></span><span class="go">▶</span></button>
      <button class="pets-game" type="button" data-pet-game="brush"><span class="em">🧴</span><span><div class="t">Расчеши</div><div class="d">Веди пальцем по шёрстке</div></span><span class="go">▶</span></button>
      <button class="pets-game" type="button" data-pet-game="fetch"><span class="em">🎾</span><span><div class="t">Апорт</div><div class="d">Тапни мяч рядом с псом</div></span><span class="go">▶</span></button>
      <button class="pets-game" type="button" data-pet-game="tricks"><span class="em">🌟</span><span><div class="t">Трюки</div><div class="d">Повтори последовательность команд</div></span><span class="go">▶</span></button>
    </div>
    <div class="pets-backrow"><button class="pets-btn" type="button" id="bPetsBackJackie">← Питомцы</button></div>
  </div>
</section>
<section class="screen" id="petsTeens" hidden>
  <div class="panel">
    <h2 class="pets-title">Подростки · <span id="petsActorName_teens">Шторм</span></h2>
    <p class="pets-sub" id="petsLaneXp_teens">Опыт</p>
    <div class="pets-games">
      <button class="pets-game" type="button" data-pet-game="rhythm"><span class="em">🥁</span><span><div class="t">Ритм-команды</div><div class="d">Тап в такт вспышкам</div></span><span class="go">▶</span></button>
      <button class="pets-game" type="button" data-pet-game="balance"><span class="em">📊</span><span><div class="t">Баланс заботы</div><div class="d">Энергия · доверие · фокус</div></span><span class="go">▶</span></button>
      <button class="pets-game" type="button" data-pet-game="park"><span class="em">🏞️</span><span><div class="t">Парк-челлендж</div><div class="d">Жетоны да, лужи нет</div></span><span class="go">▶</span></button>
    </div>
    <div class="pets-backrow"><button class="pets-btn" type="button" id="bPetsBackTeens">← Питомцы</button></div>
  </div>
</section>
<section class="screen" id="petsTots" hidden>
  <div class="panel">
    <h2 class="pets-title">Малыши · <span id="petsActorName_tots">Бублик</span></h2>
    <p class="pets-sub" id="petsLaneXp_tots">Опыт</p>
    <div class="pets-games">
      <button class="pets-game" type="button" data-pet-game="petme"><span class="em">💛</span><span><div class="t">Погладь</div><div class="d">Большие тапы — Бублик радуется</div></span><span class="go">▶</span></button>
      <button class="pets-game" type="button" data-pet-game="chase"><span class="em">🏃</span><span><div class="t">Догонялки</div><div class="d">Поймай собачку на экране</div></span><span class="go">▶</span></button>
    </div>
    <div class="pets-backrow">
      <button class="pets-btn primary" type="button" id="bPetsToAdam">Режим Адам</button>
      <button class="pets-btn" type="button" id="bPetsBackTots">← Питомцы</button>
    </div>
  </div>
</section>
<section class="screen" id="petGame" hidden>
  <div class="panel">
    <div class="pet-hud">
      <button class="pets-btn" type="button" id="bPetGameBack">←</button>
      <span id="petGameTitle">Тренировка</span>
      <span>★ <b id="petGameScore">0</b></span>
    </div>
    <div id="petStage"></div>
    <div class="pet-choices" id="petChoices"></div>
  </div>
</section>
'''
        text = must_replace(
            text,
            '<section class="screen" id="adam" hidden>',
            screens + '<section class="screen" id="adam" hidden>',
            "screens",
        )

    text = must_replace(
        text,
        "const screens=['menu','maps','arsenal','help','results','pause','hall','league','settings','reward','quests','album','adam','adamTap','adamBubbles','adamPaint'];",
        "const screens=['menu','maps','arsenal','help','results','pause','hall','league','settings','reward','quests','album','adam','adamTap','adamBubbles','adamPaint','pets','petsCouple','petsJackie','petsTeens','petsTots','petGame'];",
        "screens_arr",
    )

    if "function petsOpen(" not in text:
        text = must_replace(text, "function adamOpen(which){", JS + "\nfunction adamOpen(which){", "js")

    if "$('#bPets')" not in text:
        text = must_replace(
            text,
            "$('#bAdam')&&$('#bAdam').addEventListener('click',()=>adamOpen('adam'));",
            "$('#bPets')&&$('#bPets').addEventListener('click',()=>petsOpen());\n"
            "$('#bPetsCouple')&&$('#bPetsCouple').addEventListener('click',()=>petsOpenLane('couple'));\n"
            "$('#bPetsJackie')&&$('#bPetsJackie').addEventListener('click',()=>petsOpenLane('jackie'));\n"
            "$('#bPetsTeens')&&$('#bPetsTeens').addEventListener('click',()=>petsOpenLane('teens'));\n"
            "$('#bPetsTots')&&$('#bPetsTots').addEventListener('click',()=>petsOpenLane('tots'));\n"
            "$('#bPetsBackCouple')&&$('#bPetsBackCouple').addEventListener('click',()=>petsOpen());\n"
            "$('#bPetsBackJackie')&&$('#bPetsBackJackie').addEventListener('click',()=>petsOpen());\n"
            "$('#bPetsBackTeens')&&$('#bPetsBackTeens').addEventListener('click',()=>petsOpen());\n"
            "$('#bPetsBackTots')&&$('#bPetsBackTots').addEventListener('click',()=>petsOpen());\n"
            "$('#bPetsToAdam')&&$('#bPetsToAdam').addEventListener('click',()=>adamOpen('adam'));\n"
            "document.querySelectorAll('[data-pet-game]').forEach(b=>b.addEventListener('click',()=>{const g=b.getAttribute('data-pet-game');if(g)petsStartGame(g);}));\n"
            "$('#bAdam')&&$('#bAdam').addEventListener('click',()=>adamOpen('adam'));",
            "wire",
        )

    # Ensure save gets pets on load - soft via petsLoad; also seed default in save object if present
    if "pets:{couple:" not in text and "cups:0" in text:
        # try to extend initial save
        for old in (
            "const save={coins:0,cups:0",
            "let save={coins:0,cups:0",
            "var save={coins:0,cups:0",
        ):
            if old in text:
                text = must_replace(
                    text,
                    old,
                    old.replace(
                        "cups:0",
                        "cups:0,pets:{couple:{xp:0,best:{}},jackie:{xp:0,best:{}},teens:{xp:0,best:{}},tots:{xp:0,best:{}}}",
                    ),
                    "save_pets",
                )
                break

    HTML.write_text(text)
    print(f"Updated {HTML} ({HTML.stat().st_size})")


if __name__ == "__main__":
    main()
