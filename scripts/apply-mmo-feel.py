#!/usr/bin/env python3
"""Light MMORPG-flavored HUD: party, target, XP, zone, nameplates, hotbar."""
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n{old[:240]}")
    return text.replace(old, new, 1)


CSS = r"""
/* === MMORPG-feel HUD === */
:root{
  --mmo-gold:#e8c56a; --mmo-hp:#2faf5a; --mmo-mp:#3a7ad9; --mmo-xp:#a56bff;
  --mmo-frame:rgba(8,14,12,.82); --mmo-edge:rgba(232,197,106,.55);
}
#zoneToast{position:fixed;left:50%;top:18%;transform:translate(-50%,-20px);z-index:7;text-align:center;pointer-events:none;opacity:0;transition:opacity .5s,transform .5s}
#zoneToast.show{opacity:1;transform:translate(-50%,0)}
#zoneToast .zname{font:700 clamp(28px,5vw,44px)/1 Oswald,Impact,sans-serif;color:var(--mmo-gold);text-shadow:0 2px 12px rgba(0,0,0,.65);letter-spacing:.04em}
#zoneToast .zsub{font:500 14px Rubik,system-ui,sans-serif;color:#dce5cb;opacity:.9;margin-top:6px}
#partyFrames{position:fixed;left:calc(env(safe-area-inset-left,0px) + 12px);top:calc(env(safe-area-inset-top,0px) + 108px);z-index:5;display:flex;flex-direction:column;gap:6px;pointer-events:none;width:min(200px,42vw)}
#partyFrames[hidden]{display:none}
.pframe{background:var(--mmo-frame);border:1px solid var(--mmo-edge);border-radius:6px;padding:5px 8px 7px;box-shadow:0 4px 14px rgba(0,0,0,.35)}
.pframe .pn{font:700 12px Rubik,system-ui,sans-serif;color:#f3efe4;display:flex;justify-content:space-between;gap:6px}
.pframe .pn em{font-style:normal;color:var(--mmo-gold);font-size:11px}
.pframe .pbar{height:8px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:4px}
.pframe .pbar>i{display:block;height:100%;width:70%;background:linear-gradient(90deg,#1e8a42,var(--mmo-hp))}
.pframe .pbar.mp>i{background:linear-gradient(90deg,#2458a8,var(--mmo-mp));width:55%}
.pframe.me{border-color:#ff8a3a}
#targetFrame{position:fixed;top:calc(env(safe-area-inset-top,0px) + 56px);left:50%;transform:translateX(-50%);z-index:5;min-width:180px;max-width:min(280px,70vw);background:var(--mmo-frame);border:1px solid var(--mmo-edge);border-radius:8px;padding:6px 10px 8px;pointer-events:none}
#targetFrame[hidden]{display:none}
#targetFrame .tn{font:700 14px Oswald,Impact,sans-serif;color:var(--mmo-gold);display:flex;justify-content:space-between}
#targetFrame .tlvl{font:600 11px Rubik,system-ui,sans-serif;color:#9fb08e}
#targetFrame .tbar{height:10px;border-radius:4px;background:rgba(0,0,0,.35);margin-top:5px;overflow:hidden}
#targetFrame .tbar>i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#8a2f2f,#d4452a)}
#targetFrame.friendly .tbar>i{background:linear-gradient(90deg,#1e8a42,var(--mmo-hp))}
#xpBarWrap{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 4px);transform:translateX(-50%);z-index:5;width:min(720px,94vw);pointer-events:none}
#xpBarWrap[hidden]{display:none}
#xpBarWrap .xpmeta{display:flex;justify-content:space-between;font:600 11px Rubik,system-ui,sans-serif;color:#cfc7b0;margin-bottom:2px}
#xpBar{height:10px;border-radius:999px;background:rgba(0,0,0,.45);border:1px solid rgba(232,197,106,.35);overflow:hidden}
#xpBar>i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#5a2f9a,var(--mmo-xp),#e8c56a);transition:width .35s ease}
#questTrack{position:fixed;right:calc(env(safe-area-inset-right,0px) + 12px);top:calc(env(safe-area-inset-top,0px) + 110px);z-index:5;width:min(220px,46vw);background:rgba(8,14,12,.72);border-left:3px solid var(--mmo-gold);padding:8px 10px;border-radius:0 8px 8px 0;pointer-events:none}
#questTrack[hidden]{display:none}
#questTrack h4{margin:0 0 4px;font:700 12px Oswald,Impact,sans-serif;color:var(--mmo-gold);letter-spacing:.03em}
#questTrack .qt{font:500 12px/1.35 Rubik,system-ui,sans-serif;color:#dce5cb}
#questTrack .qp{color:#9fb08e;font-size:11px;margin-top:4px}
#combatLog{position:fixed;left:calc(env(safe-area-inset-left,0px) + 12px);bottom:calc(env(safe-area-inset-bottom,0px) + 88px);z-index:5;width:min(260px,48vw);max-height:120px;overflow:hidden;pointer-events:none;font:500 11px/1.35 Rubik,system-ui,sans-serif;color:#c8d0c0;text-shadow:0 1px 2px #000}
#combatLog[hidden]{display:none}
#combatLog div{opacity:.9;margin:2px 0}
#combatLog .xp{color:#c9a6ff}
#combatLog .loot{color:var(--mmo-gold)}
#combatLog .sys{color:#9fb08e}
#miniMap{position:fixed;right:calc(env(safe-area-inset-right,0px) + 12px);bottom:calc(env(safe-area-inset-bottom,0px) + 88px);z-index:5;width:112px;height:112px;border-radius:8px;border:2px solid var(--mmo-edge);background:rgba(20,40,30,.85);overflow:hidden;pointer-events:none;box-shadow:0 6px 18px rgba(0,0,0,.4)}
#miniMap[hidden]{display:none}
#miniMap canvas{width:100%;height:100%;display:block}
#miniMap .mlbl{position:absolute;left:6px;bottom:4px;font:700 9px Rubik,system-ui,sans-serif;color:var(--mmo-gold)}
.mmo-plate{position:fixed;z-index:4;transform:translate(-50%,-120%);pointer-events:none;text-align:center;min-width:60px}
.mmo-plate .nm{font:700 11px Rubik,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;white-space:nowrap}
.mmo-plate .lv{font:600 9px Rubik,system-ui,sans-serif;color:var(--mmo-gold)}
.mmo-plate .hb{width:64px;height:5px;margin:2px auto 0;border-radius:2px;background:rgba(0,0,0,.5);overflow:hidden}
.mmo-plate .hb>i{display:block;height:100%;background:var(--mmo-hp)}
.mmo-plate.host .hb>i{background:#d4452a}
.mmo-plate.friend .nm{color:#9dffb0}
#floatFx{position:fixed;inset:0;z-index:6;pointer-events:none;overflow:hidden}
.fxfloat{position:absolute;font:800 18px Oswald,Impact,sans-serif;color:var(--mmo-gold);text-shadow:0 2px 4px #000;animation:fxUp 1.1s ease-out forwards}
.fxfloat.dmg{color:#ff6a4a}.fxfloat.heal{color:#6dff9a}.fxfloat.xp{color:#c9a6ff}
@keyframes fxUp{0%{opacity:1;transform:translate(-50%,0) scale(1)}100%{opacity:0;transform:translate(-50%,-48px) scale(1.15)}}
/* ability hotbar */
#petTrainBar{bottom:calc(env(safe-area-inset-bottom,0px) + 22px)!important;gap:6px!important;padding:8px 10px;background:rgba(8,14,12,.72);border:1px solid var(--mmo-edge);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#petTrainBar button{position:relative;min-width:58px;min-height:58px;border-radius:10px!important;padding:8px 8px 14px!important;background:linear-gradient(180deg,#2a3a30,#152018)!important;border:1px solid rgba(232,197,106,.4)!important;font:700 11px/1.1 Rubik,system-ui,sans-serif!important;color:#f3efe4!important}
#petTrainBar button::after{content:attr(data-key);position:absolute;right:5px;bottom:3px;font:700 10px Oswald,sans-serif;color:var(--mmo-gold);opacity:.85}
#petTrainBar button.prim{box-shadow:inset 0 0 0 1px #7ad7a0,0 0 12px rgba(122,215,160,.2)!important}
#petTrainTip{bottom:calc(env(safe-area-inset-bottom,0px) + 96px)!important;border:1px solid rgba(232,197,106,.35);background:rgba(8,14,12,.85)!important}
body.pet-train #xpBarWrap,body.mmo-hud #xpBarWrap{display:block}
body.mmo-hud #partyFrames,body.mmo-hud #questTrack,body.mmo-hud #miniMap,body.mmo-hud #combatLog{display:flex}
body.mmo-hud #partyFrames{display:flex}
body.mmo-hud #combatLog{display:block}
@media(max-width:560px){
  #partyFrames{top:calc(env(safe-area-inset-top,0px) + 150px);width:min(150px,38vw)}
  #questTrack{top:calc(env(safe-area-inset-top,0px) + 150px);width:min(160px,40vw)}
  #miniMap{width:84px;height:84px}
}
body.scoped #partyFrames,body.scoped #questTrack,body.scoped #miniMap,body.scoped #combatLog,body.scoped #xpBarWrap{opacity:.25}
"""

JS = r"""
/* ---------- MMORPG-feel HUD helpers ---------- */
const MMO={plates:[],log:[],xpFlash:0};
function mmoShow(){document.body.classList.add('mmo-hud');
  ['partyFrames','questTrack','miniMap','combatLog','xpBarWrap'].forEach(id=>{const el=$('#'+id);if(el)el.hidden=false;});
  mmoRenderParty();mmoRenderQuest();mmoRenderXp();mmoZoneToast();mmoDrawMini();}
function mmoHide(){document.body.classList.remove('mmo-hud');
  ['partyFrames','targetFrame','questTrack','miniMap','combatLog','xpBarWrap','zoneToast'].forEach(id=>{const el=$('#'+id);if(el)el.hidden=true;});
  mmoClearPlates();}
function mmoZoneToast(){
  const el=$('#zoneToast');if(!el)return;
  const name=M&&M.realMap?(LANG==='ru'?'Данья-Бич · Двор':'Dania Beach · Yard'):(mapName(M)||'Wild Trail');
  const sub=M&&M.address?M.address:(LANG==='ru'?'Открытая охотничья зона':'Open hunting grounds');
  el.innerHTML='<div class="zname">'+name+'</div><div class="zsub">'+sub+'</div>';
  el.hidden=false;el.classList.add('show');
  setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{el.hidden=true;},600);},2800);
}
function mmoPlayerLevel(){
  const xp=((save.pets&&save.pets.couple?save.pets.couple.xp:0)|0)+((save.trophies)|0)+((save.wins)|0)*3;
  return Math.max(1,Math.floor(Math.sqrt(xp/8))+1);
}
function mmoRenderParty(){
  const box=$('#partyFrames');if(!box)return;
  const fam=save.family||{};const me=save.name||(LANG==='ru'?'Охотник':'Hunter');
  const partner=(fam.p2&&fam.p2.name)||(LANG==='ru'?'Партнёр':'Partner');
  const lv=mmoPlayerLevel();
  const hp=G.petTrain?Math.max(20,Math.min(100,(TRAIN.dog&&TRAIN.dog.loyal)||70)):Math.max(15,Math.min(100,(G.breath||1)*100));
  box.innerHTML=
    '<div class="pframe me"><div class="pn">'+me+' <em>'+lv+' ур.</em></div><div class="pbar"><i style="width:'+hp+'%"></i></div><div class="pbar mp"><i style="width:'+Math.min(100,(save.coins%100)||40)+'%"></i></div></div>'+
    '<div class="pframe"><div class="pn">'+partner+' <em>'+Math.max(1,lv-1)+' ур.</em></div><div class="pbar"><i style="width:78%"></i></div><div class="pbar mp"><i style="width:62%"></i></div></div>';
  if(G.petTrain&&TRAIN.dog){
    const n={couple:'Рэй',jackie:'Луна',teens:'Шторм',tots:'Бублик'}[TRAIN.lane]||'Пёс';
    box.innerHTML+='<div class="pframe"><div class="pn">'+n+' <em>пет</em></div><div class="pbar"><i style="width:'+Math.min(100,TRAIN.dog.loyal||50)+'%"></i></div></div>';
  }
}
function mmoRenderQuest(){
  const box=$('#questTrack');if(!box)return;
  let title=LANG==='ru'?'Задание':'Quest', body='', prog='';
  if(G.petTrain){
    title=LANG==='ru'?'Дрессировка':'Pet training';
    body=LANG==='ru'?'Выполняй команды во дворе. Бонус, если пёс смотрит на вышку.':'Run yard commands. Bonus when the dog faces the tower.';
    prog=(LANG==='ru'?'Очки: ':'Score: ')+(G.score|0);
  }else if(typeof activeQuestText==='function'){
    try{const q=activeQuestText();if(q){title=q.title||title;body=q.body||'';prog=q.prog||'';}}catch(e){}
  }else{
    const chip=$('#questChip');
    title=LANG==='ru'?'Лицензия':'License';
    body=($('#mission')&&$('#mission').textContent)||'';
    prog=condText&&G.cond?condText(G.cond):'';
  }
  box.innerHTML='<h4>'+title+'</h4><div class="qt">'+body+'</div><div class="qp">'+prog+'</div>';
}
function mmoRenderXp(){
  const wrap=$('#xpBarWrap');if(!wrap)return;wrap.hidden=false;
  const lv=mmoPlayerLevel();
  const xp=((save.pets&&save.pets.couple?save.pets.couple.xp:0)|0)+((save.trophies)|0);
  const need=lv*lv*8;const prev=(lv-1)*(lv-1)*8;const pct=Math.min(100,((xp-prev)/Math.max(1,need-prev))*100);
  const meta=wrap.querySelector('.xpmeta');const bar=wrap.querySelector('#xpBar>i');
  if(meta)meta.innerHTML='<span>'+(LANG==='ru'?'Опыт':'XP')+'</span><span>'+lv+' ур. · '+Math.round(pct)+'%</span>';
  if(bar)bar.style.width=pct+'%';
}
function mmoLog(msg,kind){
  const box=$('#combatLog');if(!box)return;box.hidden=false;
  const d=document.createElement('div');d.className=kind||'sys';d.textContent=msg;box.appendChild(d);
  while(box.children.length>6)box.firstChild.remove();
}
function mmoFloat(x,y,text,kind){
  const root=$('#floatFx');if(!root)return;
  const el=document.createElement('div');el.className='fxfloat '+(kind||'xp');el.textContent=text;
  el.style.left=x+'px';el.style.top=y+'px';root.appendChild(el);setTimeout(()=>el.remove(),1100);
}
function mmoClearPlates(){MMO.plates.forEach(p=>p.el.remove());MMO.plates=[];}
function mmoEnsurePlate(id,friend){
  let P=MMO.plates.find(p=>p.id===id);if(P)return P;
  const el=document.createElement('div');el.className='mmo-plate '+(friend?'friend':'host');
  el.innerHTML='<div class="nm"></div><div class="lv"></div><div class="hb"><i></i></div>';
  document.body.appendChild(el);P={id,el,friend:!!friend};MMO.plates.push(P);return P;
}
function mmoUpdatePlates(){
  if(!G.running){mmoClearPlates();return;}
  const keep=new Set();
  function place(id,worldPos,name,lvl,pct,friend){
    const v=worldPos.clone().project(camera);
    if(v.z>1||Math.abs(v.x)>1.2||Math.abs(v.y)>1.2)return;
    const P=mmoEnsurePlate(id,friend);keep.add(id);
    const x=(v.x*.5+.5)*appW(), y=(-v.y*.5+.5)*appH();
    P.el.style.left=x+'px';P.el.style.top=y+'px';
    P.el.querySelector('.nm').textContent=name;
    P.el.querySelector('.lv').textContent=(lvl?((LANG==='ru'?'ур. ':'Lv ')+lvl):'');
    P.el.querySelector('.hb>i').style.width=Math.max(4,Math.min(100,pct))+'%';
  }
  if(TRAIN.dog&&G.petTrain){
    const n={couple:'Рэй',jackie:'Луна',teens:'Шторм',tots:'Бублик'}[TRAIN.lane]||'Dog';
    place('dog',new THREE.Vector3(TRAIN.dog.x,H(TRAIN.dog.x,TRAIN.dog.z)+1.1,TRAIN.dog.z),n,mmoPlayerLevel(),TRAIN.dog.loyal||50,true);
  }
  let i=0;
  for(const a of animals){
    if(a.removed||a.state==='dead'||i>5)continue;
    const d=Math.hypot(a.x,a.z);if(d>120)continue;
    place('a'+i,new THREE.Vector3(a.x,H(a.x,a.z)+(a.T&&a.T.bh||1)+.3,a.z),anName(a.type),Math.max(1,Math.round(d/25)+1),a.hp?Math.min(100,a.hp):100,false);
    i++;
  }
  MMO.plates=MMO.plates.filter(p=>{if(keep.has(p.id))return true;p.el.remove();return false;});
}
function mmoUpdateTarget(){
  const tf=$('#targetFrame');if(!tf)return;
  let name='',lvl='',pct=100,friend=false,found=false;
  if(G.petTrain&&TRAIN.dog&&dogInView()){
    name={couple:'Рэй',jackie:'Луна',teens:'Шторм',tots:'Бублик'}[TRAIN.lane]||'Dog';
    lvl=(LANG==='ru'?'Питомец':'Companion');pct=TRAIN.dog.loyal||50;friend=true;found=true;
  }else{
    // nearest animal in view center
    let best=null,bestD=1e9;
    for(const a of animals){
      if(a.removed||a.state==='dead')continue;
      const v=new THREE.Vector3(a.x,H(a.x,a.z)+.5,a.z).project(camera);
      const d=Math.hypot(v.x,v.y);if(v.z<1&&d<.35&&d<bestD){best=a;bestD=d;}
    }
    if(best){name=anName(best.type);lvl=(LANG==='ru'?'Дичь':'Wildlife');pct=best.hp?Math.min(100,best.hp):100;found=true;}
  }
  tf.hidden=!found;if(!found)return;
  tf.classList.toggle('friendly',friend);
  tf.querySelector('.tn').innerHTML=name+'<span class="tlvl">'+lvl+'</span>';
  tf.querySelector('.tbar>i').style.width=Math.max(4,pct)+'%';
}
function mmoDrawMini(){
  const c=$('#miniMapCanvas');if(!c)return;
  const ctx=c.getContext('2d');const W=c.width,Hgt=c.height;
  ctx.fillStyle='#1a2e24';ctx.fillRect(0,0,W,Hgt);
  // soft topo rings
  ctx.strokeStyle='rgba(232,197,106,.2)';ctx.lineWidth=1;
  for(let r=12;r<60;r+=12){ctx.beginPath();ctx.arc(W/2,Hgt/2,r,0,Math.PI*2);ctx.stroke();}
  const scale=1.6;
  function dot(x,z,col,r){const px=W/2+x*scale,py=Hgt/2+z*scale;ctx.fillStyle=col;ctx.beginPath();ctx.arc(px,py,r||2.5,0,Math.PI*2);ctx.fill();}
  // player
  dot(0,0,'#ff8a3a',3.5);
  // facing
  ctx.strokeStyle='#ff8a3a';ctx.beginPath();ctx.moveTo(W/2,Hgt/2);ctx.lineTo(W/2+Math.sin(yaw)*10,Hgt/2+Math.cos(yaw)*10);ctx.stroke();
  if(TRAIN.dog&&G.petTrain)dot(TRAIN.dog.x,TRAIN.dog.z,'#9dffb0',3);
  animals.forEach(a=>{if(!a.removed&&a.state!=='dead'&&Math.hypot(a.x,a.z)<55)dot(a.x,a.z,'#d4452a',2);});
}
function mmoTick(){
  if(!G.running)return;
  mmoRenderParty();mmoRenderQuest();mmoUpdateTarget();mmoUpdatePlates();mmoDrawMini();
  if(frame%45===0)mmoRenderXp();
}
"""


def main() -> None:
    text = HTML.read_text("utf-8")
    if "MMORPG-feel HUD helpers" in text or "function mmoShow(" in text:
        print("MMO feel already present")
        return

    text = must_replace(
        text,
        "/* === Map pet training HUD === */",
        CSS + "\n/* === Map pet training HUD === */",
        "css",
    )

    # HTML overlays before hud
    if 'id="partyFrames"' not in text:
        text = must_replace(
            text,
            '<div id="petTrainTip" hidden></div>\n<div id="petTrainBar" hidden></div>\n<div id="hud" hidden>',
            '''<div id="zoneToast" hidden></div>
<div id="floatFx"></div>
<div id="partyFrames" hidden></div>
<div id="targetFrame" hidden><div class="tn">—</div><div class="tbar"><i></i></div></div>
<div id="questTrack" hidden><h4>Quest</h4><div class="qt"></div><div class="qp"></div></div>
<div id="combatLog" hidden></div>
<div id="miniMap" hidden><canvas id="miniMapCanvas" width="160" height="160"></canvas><div class="mlbl">MAP</div></div>
<div id="xpBarWrap" hidden><div class="xpmeta"><span>XP</span><span></span></div><div id="xpBar"><i></i></div></div>
<div id="petTrainTip" hidden></div>
<div id="petTrainBar" hidden></div>
<div id="hud" hidden>''',
            "html",
        )

    text = must_replace(
        text,
        "/* ---------- Map pet training (yard, from the tower) ---------- */",
        JS + "\n/* ---------- Map pet training (yard, from the tower) ---------- */",
        "js",
    )

    # Hotbar key labels when building bar
    text = must_replace(
        text,
        "const add=(lab,fn,cls)=>{const b=document.createElement('button');b.textContent=lab;if(cls)b.className=cls;b.onclick=e=>{e.preventDefault();fn();};bar.appendChild(b);};",
        "let keyN=1;const add=(lab,fn,cls)=>{const b=document.createElement('button');b.textContent=lab;if(cls)b.className=cls;b.dataset.key=String(keyN++);b.onclick=e=>{e.preventDefault();fn();mmoLog(lab,'sys');};bar.appendChild(b);};",
        "hotkeys",
    )

    # Keyboard 1-5 for pet train
    # find keydown handler - inject near input
    if "petTrainKey" not in text:
        # add listener near bPets wire or after buildPetTrainBar usage
        text = must_replace(
            text,
            "document.querySelectorAll('[data-pet-game]').forEach(b=>b.addEventListener('click',()=>{const g=b.getAttribute('data-pet-game');if(g)petsStartGame(g);}));\n",
            "document.querySelectorAll('[data-pet-game]').forEach(b=>b.addEventListener('click',()=>{const g=b.getAttribute('data-pet-game');if(g)petsStartGame(g);}));\n"
            "window.addEventListener('keydown',e=>{if(!G.running||!G.petTrain)return;const n=e.code&&e.code.startsWith('Digit')?+e.code.slice(5):0;if(n>=1&&n<=5){const b=$('#petTrainBar')&&$('#petTrainBar').querySelectorAll('button')[n-1];if(b){e.preventDefault();b.click();}}});\n",
            "keys",
        )

    # startPetTrain → mmoShow
    text = must_replace(
        text,
        "feedEl.innerHTML='';buildPetTrainBar(lane);updLockHint();",
        "feedEl.innerHTML='';buildPetTrainBar(lane);updLockHint();mmoShow();mmoLog(LANG==='ru'?'Тренировка начата':'Training started','sys');",
        "start_mmo",
    )

    # startGame → mmoShow
    text = must_replace(
        text,
        "feedEl.innerHTML='';renderAmmo();updLockHint();onModeRoundStart();\n}",
        "feedEl.innerHTML='';renderAmmo();updLockHint();onModeRoundStart();mmoShow();mmoLog(LANG==='ru'?'Рейд начат':'Hunt started','sys');\n}",
        "hunt_mmo",
    )

    # stopRound → mmoHide
    text = must_replace(
        text,
        "document.body.classList.remove('pet-train');\n  const bar=$('#petTrainBar');if(bar){bar.hidden=true;bar.innerHTML='';}\n  const tip=$('#petTrainTip');if(tip)tip.hidden=true;\n  if(G.petTrain)clearTrainDog();\n}",
        "document.body.classList.remove('pet-train');\n  const bar=$('#petTrainBar');if(bar){bar.hidden=true;bar.innerHTML='';}\n  const tip=$('#petTrainTip');if(tip)tip.hidden=true;\n  if(G.petTrain)clearTrainDog();\n  mmoHide();\n}",
        "stop_mmo",
    )

    # petTrainScore → combat log + float
    text = must_replace(
        text,
        "function petTrainScore(pts,why){\n  if(!G.petTrain)return;\n  G.score=Math.max(0,(G.score|0)+pts);\n  if(why)feed(why+(pts>=0?' +'+pts:' '+pts),pts>=0?'good':'bad');\n  petsBeep(pts>=0?'ok':'bad');\n}",
        "function petTrainScore(pts,why){\n  if(!G.petTrain)return;\n  G.score=Math.max(0,(G.score|0)+pts);\n  if(why)feed(why+(pts>=0?' +'+pts:' '+pts),pts>=0?'good':'bad');\n  petsBeep(pts>=0?'ok':'bad');\n  mmoLog((why||'')+' '+(pts>=0?'+':'')+pts,pts>=0?'xp':'sys');\n  mmoFloat(appW()/2,appH()*0.42,(pts>=0?'+':'')+pts,pts>=0?'xp':'dmg');\n  mmoRenderXp();\n}",
        "score_mmo",
    )

    # loop tick
    text = must_replace(
        text,
        "try{updMapNpcs(dt);updMapBirds(dt);if(frame%60===0){window.__mapLife={npcs:mapNpcs.length,birds:mapBirds.length,decor:mapDecor};}}catch(e){window.__mapLifeErr=String(e&&e.message||e);}",
        "try{updMapNpcs(dt);updMapBirds(dt);if(frame%60===0){window.__mapLife={npcs:mapNpcs.length,birds:mapBirds.length,decor:mapDecor};}}catch(e){window.__mapLifeErr=String(e&&e.message||e);}\n  try{if(G.running)mmoTick();}catch(e){}",
        "loop_mmo",
    )

    HTML.write_text(text)
    print(f"Updated {HTML} ({HTML.stat().st_size})")


if __name__ == "__main__":
    main()
