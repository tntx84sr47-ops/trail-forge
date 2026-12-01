#!/usr/bin/env python3
"""Family / Classic / Funny Hardcore modes, beauty, missions, collections."""
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n{old[:220]}")
    return text.replace(old, new, 1)


CSS = r"""
/* === Family / modes / quests polish === */
.moderow{display:flex;flex-direction:column;gap:8px;margin:0 0 16px;max-width:420px}
.moderow .dlbl{font-size:14px;color:var(--moss-dim)}
.mseg{display:flex;gap:6px;flex-wrap:wrap}
.mseg button{flex:1;min-width:90px;font:600 14px/1 Oswald,Impact,sans-serif;padding:12px 10px;border-radius:10px;border:1.5px solid rgba(220,229,203,.3);background:transparent;color:var(--moss);cursor:pointer}
.mseg button.on{background:var(--blaze);border-color:var(--blaze);color:var(--blaze-ink);box-shadow:0 8px 20px rgba(255,106,19,.28)}
.mseg button[data-mode="family"].on{background:#3d9a6a;border-color:#3d9a6a;color:# Panf}
.mseg button[data-mode="family"].on{background:#2f8f62;border-color:#2f8f62;color:#f3fff6}
.mseg button[data-mode="hardcore"].on{background:#7a1f3d;border-color:#c44;color:#ffe6ea;animation:hcPulse 1.2s ease-in-out infinite}
@keyframes hcPulse{0%,100%{box-shadow:0 0 0 0 rgba(220,60,80,.35)}50%{box-shadow:0 0 0 6px rgba(220,60,80,.05)}}
.mhint{font-size:13px;color:var(--moss-dim);line-height:1.35;max-width:40ch}
.famrow{display:flex;gap:8px;align-items:center;margin:0 0 14px;max-width:420px;flex-wrap:wrap}
.famrow select,.famrow input{flex:1;min-width:120px;background:rgba(15,30,22,.65);border:1.5px solid rgba(220,229,203,.28);color:var(--moss);border-radius:10px;padding:12px 12px;font:500 15px Rubik,system-ui,sans-serif}
.famrow .btn{padding:12px 14px;min-height:44px}
.questchip{display:flex;gap:10px;align-items:flex-start;margin:0 0 16px;padding:12px 14px;border-radius:12px;background:rgba(255,106,19,.12);border:1px solid rgba(255,106,19,.35);max-width:420px}
.questchip b{display:block;font:600 16px/1.2 Oswald,Impact,sans-serif;margin-bottom:4px}
.questchip span{font-size:13px;color:var(--moss-dim);line-height:1.35}
.qlist{display:flex;flex-direction:column;gap:10px;margin:12px 0;max-width:640px}
.qcard{padding:14px 16px;border-radius:12px;border:1.5px solid rgba(220,229,203,.25);background:rgba(15,30,22,.55)}
.qcard.done{border-color:#3d9a6a;opacity:.85}
.qcard.active{border-color:var(--blaze)}
.qcard h3{margin:0 0 6px;font:600 18px/1.15 Oswald,Impact,sans-serif}
.qcard p{margin:0;font-size:13px;color:var(--moss-dim);line-height:1.4}
.qcard .qmeta{margin-top:8px;font-size:12px;color:var(--khaki)}
.albumgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin:12px 0}
.acard{border-radius:12px;border:1.5px solid rgba(220,229,203,.22);padding:12px;background:linear-gradient(160deg,rgba(40,60,48,.8),rgba(18,30,24,.9));min-height:110px}
.acard.lock{opacity:.45;filter:grayscale(.8)}
.acard b{display:block;font:600 15px Oswald,Impact,sans-serif;margin-bottom:4px}
.acard span{font-size:12px;color:var(--moss-dim)}
.seasonbadge{display:inline-block;font:600 12px Oswald,Impact,sans-serif;padding:4px 10px;border-radius:999px;background:rgba(220,229,203,.12);color:var(--khaki);margin:0 0 10px}
body.season-summer #atmos{background:
  radial-gradient(ellipse at 50% 12%,rgba(255,220,140,.22),transparent 40%),
  radial-gradient(ellipse at 50% 120%,rgba(8,16,12,.5),transparent 58%),
  radial-gradient(circle at 50% 50%,transparent 48%,rgba(8,14,11,.38) 100%)}
body.season-halloween #atmos{background:
  radial-gradient(ellipse at 50% 10%,rgba(255,140,60,.2),transparent 42%),
  radial-gradient(ellipse at 80% 20%,rgba(120,40,160,.12),transparent 35%),
  radial-gradient(circle at 50% 50%,transparent 45%,rgba(20,8,16,.5) 100%)}
body.season-ny #atmos{background:
  radial-gradient(ellipse at 50% 8%,rgba(180,220,255,.22),transparent 40%),
  radial-gradient(ellipse at 20% 30%,rgba(255,255,255,.08),transparent 30%),
  radial-gradient(circle at 50% 50%,transparent 48%,rgba(8,14,22,.48) 100%)}
body.mode-family .btn.primary{background:#2f8f62;border-color:#2f8f62;box-shadow:0 10px 28px rgba(47,143,98,.3)}
body.mode-hardcore .btn.primary{background:#a12848;border-color:#a12848;animation:hcPulse 1.4s ease-in-out infinite}
#hud .mission.family{background:rgba(47,143,98,.82)}
#hud .mission.hardcore{background:rgba(140,30,55,.88)}
.cm.cute{width:10px;height:10px;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.35)}
.snapflash{position:fixed;inset:0;z-index:8;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.75),rgba(255,255,255,0) 55%);opacity:0}
.snapflash.go{animation:snap .35s ease-out}
@keyframes snap{0%{opacity:1}100%{opacity:0}}
.famscore{font-size:13px;color:var(--moss-dim);margin:8px 0 0;max-width:420px}
"""

# Fix typo in CSS - I accidentally left "# Panf" - clean it in the string
CSS = CSS.replace(".mseg button[data-mode=\"family\"].on{background:#3d9a6a;border-color:#3d9a6a;color:# Panf}\n", "")


HELPERS = r"""
/* ---------- Family / Classic / Funny Hardcore + quests + collections ---------- */
const MODES={
  family:{id:'family',rival:.55,sway:.7,wind:.85,time:75,photo:true,blood:false,charge:false,label:'Family'},
  classic:{id:'classic',rival:1,sway:1,wind:1,time:90,photo:false,blood:null,charge:true,label:'Classic'},
  hardcore:{id:'hardcore',rival:1.55,sway:2.35,wind:1.85,time:100,photo:false,blood:true,charge:true,funny:true,label:'Hardcore'}
};
const modeOf=()=>MODES[save.mode]||MODES.classic;
const isFamily=()=>modeOf().id==='family';
const isHardcore=()=>modeOf().id==='hardcore';
const HC_TAUNT_RU=['Жена уже ведёт!','Соперник хихикает в рацию','Винтовка: «я шучу»','Ветер из Dixie Hwy мстит','Прицел чихнул. Извините.'];
const HC_TAUNT_EN=['Your rival just winked','Scope caught a sneeze','Dixie Hwy wind says hi','Hardcore hugs harder','That shot owed alimony'];
function hcTaunt(){return (LANG==='ru'?HC_TAUNT_RU:HC_TAUNT_EN)[Math.floor(Math.random()*5)];}

const QUESTS=[
  {id:'welcome_home',mode:null,map:'dania',title:{ru:'Добро пожаловать домой',en:'Welcome home'},desc:{ru:'Сыграйте раунд у 1464 W Dixie Highway',en:'Play a round at 1464 W Dixie Highway'},need:{rounds:1},reward:{coins:40,cups:5}},
  {id:'family_snap',mode:'family',map:null,title:{ru:'Семейный кадр',en:'Family snapshot'},desc:{ru:'Сделайте 5 удачных фото животных в Family',en:'Take 5 successful animal photos in Family'},need:{photos:5},reward:{coins:60,cups:8}},
  {id:'deer_dixie',mode:null,map:'dania',title:{ru:'Олени у Dixie',en:'Deer on Dixie'},desc:{ru:'3 оленя за раунд (фото или трофей)',en:'Tag 3 deer in one round (photo or trophy)'},need:{deerRound:3},reward:{coins:70,cups:10}},
  {id:'couple_cups',mode:null,map:null,title:{ru:'Кубки для двоих',en:'Cups for two'},desc:{ru:'Оба профиля семьи сыграют по раунду',en:'Both family profiles each finish a round'},need:{bothPlay:1},reward:{coins:80,cups:12}},
  {id:'hard_laugh',mode:'hardcore',map:null,title:{ru:'Смешной хардкор',en:'Funny hardcore'},desc:{ru:'Наберите 250 очков в Hardcore и не злитесь',en:'Score 250 in Hardcore — and laugh'},need:{hcScore:250},reward:{coins:100,cups:15}},
  {id:'album_starter',mode:null,map:null,title:{ru:'Открытки двора',en:'Yard postcards'},desc:{ru:'Откройте 4 карточки в альбоме',en:'Unlock 4 cards in the album'},need:{album:4},reward:{coins:50,cups:7}},
  {id:'sunset_date',mode:null,map:'dania',title:{ru:'Свидание на закате',en:'Sunset date'},desc:{ru:'Выиграйте раунд на закате или на рассвете у дома',en:'Win a dawn/sunset round at home'},need:{winPretty:1},reward:{coins:90,cups:12}},
  {id:'boar_party',mode:null,map:null,title:{ru:'Кабанья вечеринка',en:'Boar party'},desc:{ru:'Отметьте 4 кабанов за один раунд',en:'Tag 4 boars in one round'},need:{boarRound:4},reward:{coins:75,cups:10}}
];
function qText(q,field){const o=q[field];return (o&&(o[LANG]||o.en||o.ru))||'';}
function ensureFamilySave(){
  if(!Array.isArray(save.family)||!save.family.length){
    save.family=[{id:'p1',name:LANG==='ru'?'Я':'Me',score:0,games:0,photos:0},{id:'p2',name:LANG==='ru'?'Жена':'Partner',score:0,games:0,photos:0}];
  }
  if(!save.familyId||!save.family.some(p=>p.id===save.familyId))save.familyId=save.family[0].id;
  if(!save.mode||!MODES[save.mode])save.mode='classic';
  if(!save.quests)save.quests={active:'welcome_home',done:{},progress:{}};
  if(!save.album)save.album={animals:{},postcards:{},seasons:{}};
  if(!save.quests.progress)save.quests.progress={};
}
function famPlayer(){ensureFamilySave();return save.family.find(p=>p.id===save.familyId)||save.family[0];}
function seasonId(){
  const m=new Date().getMonth()+1;
  if(m===10)return 'halloween';
  if(m===12||m===1)return 'ny';
  if(m>=6&&m<=9)return 'summer';
  return 'spring';
}
function applySeasonBeauty(){
  const s=seasonId();
  document.body.classList.remove('season-summer','season-halloween','season-ny','season-spring');
  document.body.classList.add('season-'+s);
  const badge=$('#seasonBadge');
  if(badge){const names={summer:{ru:'Лето во Флориде',en:'Florida summer'},halloween:{ru:'Хэллоуин у дома',en:'Halloween at home'},ny:{ru:'Новый год',en:'New Year lights'},spring:{ru:'Тёплый сезон',en:'Warm season'}};
    badge.textContent=(names[s]&&(names[s][LANG]||names[s].en))||s;}
  document.body.classList.remove('mode-family','mode-classic','mode-hardcore');
  document.body.classList.add('mode-'+(save.mode||'classic'));
}
function unlockAlbum(kind,key,label){
  ensureFamilySave();
  const bag=save.album[kind]||(save.album[kind]={});
  if(bag[key])return false;
  bag[key]={at:Date.now(),label:label||key};
  feed((LANG==='ru'?'В альбом: ':'Album: ')+(label||key),'good');
  return true;
}
function albumCount(){ensureFamilySave();let n=0;for(const k of['animals','postcards','seasons'])n+=Object.keys(save.album[k]||{}).length;return n;}
function questProgress(id,patch){
  ensureFamilySave();
  const p=save.quests.progress[id]||(save.quests.progress[id]={});
  Object.assign(p,patch);
  save.quests.progress[id]=p;
  const q=QUESTS.find(x=>x.id===id);if(!q||save.quests.done[id])return;
  const need=q.need,ok=Object.keys(need).every(k=>{
    if(k==='bothPlay')return (save.family||[]).filter(f=>(f.games||0)>0).length>=2;
    if(k==='album')return albumCount()>=need[k];
    return (p[k]||0)>=need[k];
  });
  if(ok)completeQuest(q);
}
function completeQuest(q){
  if(save.quests.done[q.id])return;
  save.quests.done[q.id]=Date.now();
  save.coins+=(q.reward&&q.reward.coins)||0;
  save.trophies=Math.max(0,(save.trophies||0)+((q.reward&&q.reward.cups)||0));
  save.maxTr=Math.max(save.maxTr||0,save.trophies);
  feed((LANG==='ru'?'Квест выполнен: ':'Quest done: ')+qText(q,'title'),'good');
  tone(880,.1,.12,'triangle');tone(1320,.14,.1,'triangle',.08);
  unlockAlbum('postcards',q.id,qText(q,'title'));
  // auto-activate next undone quest
  const next=QUESTS.find(x=>!save.quests.done[x.id]);
  if(next)save.quests.active=next.id;
  persist();renderQuestChip();renderQuests();renderAlbum();
}
function activeQuest(){ensureFamilySave();return QUESTS.find(q=>q.id===save.quests.active)||QUESTS.find(q=>!save.quests.done[q.id])||QUESTS[0];}
function renderModeSeg(){
  ensureFamilySave();
  const seg=$('#modeSeg');if(!seg)return;seg.innerHTML='';
  ['family','classic','hardcore'].forEach(id=>{
    const b=document.createElement('button');b.dataset.mode=id;b.textContent=t('mode.'+id);b.className=save.mode===id?'on':'';
    b.addEventListener('click',()=>{save.mode=id;persist();applySeasonBeauty();renderModeSeg();renderQuestChip();});
    seg.appendChild(b);
  });
  const h=$('#modeHint');if(h)h.textContent=t('mode.'+save.mode+'.h');
}
function renderFamilyUI(){
  ensureFamilySave();
  const sel=$('#famSel');if(!sel)return;
  sel.innerHTML='';
  save.family.forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.name;if(p.id===save.familyId)o.selected=true;sel.appendChild(o);});
  const fs=$('#famScore');
  if(fs){fs.textContent=save.family.map(p=>`${p.name}: ${p.score||0}`).join(' · ');}
}
function renderQuestChip(){
  ensureFamilySave();
  const box=$('#questChip');if(!box)return;
  const q=activeQuest();
  if(!q){box.hidden=true;return;}
  box.hidden=false;
  const prog=save.quests.progress[q.id]||{};
  const bits=Object.keys(q.need).map(k=>{
    if(k==='bothPlay'){const n=(save.family||[]).filter(f=>(f.games||0)>0).length;return `${n}/2`;}
    if(k==='album')return `${albumCount()}/${q.need[k]}`;
    return `${prog[k]||0}/${q.need[k]}`;
  }).join(' · ');
  box.innerHTML='<div><b>'+qText(q,'title')+'</b><span>'+qText(q,'desc')+'</span><span class="qmeta">'+bits+'</span></div>';
}
function renderQuests(){
  ensureFamilySave();
  const list=$('#questList');if(!list)return;list.innerHTML='';
  QUESTS.forEach(q=>{
    const done=!!save.quests.done[q.id],active=save.quests.active===q.id;
    const d=document.createElement('div');d.className='qcard'+(done?' done':'')+(active?' active':'');
    d.innerHTML='<h3>'+qText(q,'title')+(done?' ✓':'')+'</h3><p>'+qText(q,'desc')+'</p><div class="qmeta">'+(q.reward?('+'+q.reward.coins+' · +'+q.reward.cups+' '+(LANG==='ru'?'кубков':'cups')):'')+'</div>';
    if(!done){const b=document.createElement('button');b.className='btn';b.style.marginTop='10px';b.textContent=active?(LANG==='ru'?'Активный':'Active'):(LANG==='ru'?'Взять':'Take');
      b.disabled=active;b.addEventListener('click',()=>{save.quests.active=q.id;persist();renderQuests();renderQuestChip();});d.appendChild(b);}
    list.appendChild(d);
  });
}
function renderAlbum(){
  ensureFamilySave();
  const grid=$('#albumGrid');if(!grid)return;grid.innerHTML='';
  const items=[];
  for(const [k,v] of Object.entries(save.album.postcards||{}))items.push({lock:false,title:v.label||k,sub:LANG==='ru'?'открытка':'postcard'});
  for(const [k,v] of Object.entries(save.album.animals||{}))items.push({lock:false,title:v.label||anName(k),sub:LANG==='ru'?'животное':'animal'});
  for(const [k,v] of Object.entries(save.album.seasons||{}))items.push({lock:false,title:v.label||k,sub:LANG==='ru'?'сезон':'season'});
  // locked teasers
  ['deer','boar','wolf'].forEach(a=>{if(!(save.album.animals||{})[a])items.push({lock:true,title:anName(a),sub:LANG==='ru'?'ещё не открыто':'locked'});});
  if(!(save.album.postcards||{})['home'])items.push({lock:true,title:'1464 W Dixie Hwy',sub:LANG==='ru'?'домашняя открытка':'home postcard'});
  items.slice(0,16).forEach(it=>{
    const d=document.createElement('div');d.className='acard'+(it.lock?' lock':'');
    d.innerHTML='<b>'+it.title+'</b><span>'+it.sub+'</span>';grid.appendChild(d);
  });
}
function takeFamilyPhoto(){
  if(!G.running||G.bolt>0||G.reload>0)return;
  audio();G.ammo=Math.max(0,G.ammo); // camera doesn't spend ammo much
  G.shots++;G.bolt=.45;
  const fl=$('#snapflash');if(fl){fl.classList.remove('go');void fl.offsetWidth;fl.classList.add('go');}
  tone(1200,.04,.08,'triangle');tone(1800,.06,.06,'sine',.05);
  const res=castWithWind(adsOn?0:.02);
  if(res&&res.object&&res.object.userData.animal){
    const a=res.object.userData.animal;
    if(a.state==='dead'||a.removed)return;
    const dist=res.distance||80;
    const bonus=(a.type===G.target?2:1)*(adsOn?1.25:1)*(dist>120?1.2:1);
    const pts=Math.round(TYPES[a.type].pts*.55*bonus);
    G.score+=pts;G.hits++;G.kills++; // kills == tags in family
    G.photos=(G.photos||0)+1;
    G.roundDeer=(G.roundDeer||0)+(a.type==='deer'?1:0);
    G.roundBoar=(G.roundBoar||0)+(a.type==='boar'?1:0);
    feed((LANG==='ru'?'Снимок: ':'Snap: ')+anName(a.type)+' +'+pts,'good');
    popPts(pts);
    unlockAlbum('animals',a.type,anName(a.type));
    flee(a,6,true);
    const fp=famPlayer();fp.photos=(fp.photos||0)+1;
    questProgress('family_snap',{photos:(save.quests.progress.family_snap&&save.quests.progress.family_snap.photos||0)+1});
    if(a.type===G.target)G.beauty=Math.min(3,(G.beauty||0)+.15);
  }else feed(LANG==='ru'?'Пустой кадр — ищите зверя в прицеле':'Empty frame — find an animal in the scope','bad');
  renderAmmo();
}
function popPts(pts){const p=$('#pop');if(!p)return;const s=document.createElement('span');s.textContent='+'+pts;p.appendChild(s);setTimeout(()=>s.remove(),900);}
function onModeRoundStart(){
  ensureFamilySave();applySeasonBeauty();
  const md=modeOf();
  G.mode=md.id;G.photos=0;G.roundDeer=0;G.roundBoar=0;
  G.time=md.time;
  if(md.blood===false){G._bloodPrev=save.blood;save.blood=false;}
  else if(md.blood===true){G._bloodPrev=save.blood;save.blood=true;}
  const mis=$('#mission');
  if(mis){mis.classList.toggle('family',md.id==='family');mis.classList.toggle('hardcore',md.id==='hardcore');
    if(md.photo)mis.innerHTML=t('hud.mission.photo',{a:anLow(G.target)});}
  if(M.id==='dania')unlockAlbum('postcards','home','1464 W Dixie Highway');
  unlockAlbum('seasons',seasonId(),$('#seasonBadge')?$('#seasonBadge').textContent:seasonId());
  questProgress('welcome_home',{rounds:1});
  if(isHardcore())feed(hcTaunt(),'riv');
}
function onModeRoundEnd(){
  ensureFamilySave();
  if(G._bloodPrev!==undefined){save.blood=G._bloodPrev;delete G._bloodPrev;}
  const fp=famPlayer();
  fp.score=(fp.score||0)+G.score;fp.games=(fp.games||0)+1;
  if(G.photos)fp.photos=(fp.photos||0)+G.photos;
  if(M.id==='dania')questProgress('welcome_home',{rounds:(save.quests.progress.welcome_home&&save.quests.progress.welcome_home.rounds)||1});
  if(G.roundDeer>=3)questProgress('deer_dixie',{deerRound:G.roundDeer});
  if(G.roundBoar>=4)questProgress('boar_party',{boarRound:G.roundBoar});
  if(isHardcore()&&G.score>=250)questProgress('hard_laugh',{hcScore:G.score});
  questProgress('couple_cups',{bothPlay:1});
  questProgress('album_starter',{album:albumCount()});
  const win=G.score>G.rival;const pretty=G.cond&&(G.cond.time==='dawn'||G.cond.time==='sunset');
  if(win&&pretty&&M.id==='dania')questProgress('sunset_date',{winPretty:1});
  if(G.photos>=5||(save.quests.progress.family_snap&&(save.quests.progress.family_snap.photos||0)>=5))
    questProgress('family_snap',{photos:Math.max(5,(save.quests.progress.family_snap&&save.quests.progress.family_snap.photos)||G.photos||0)});
  persist();renderFamilyUI();renderQuestChip();renderAlbum();
}
"""


def main() -> None:
    text = HTML.read_text("utf-8")
    if "const MODES={" in text and "takeFamilyPhoto" in text:
        print("Family fun already applied")
        return

    # CSS
    if "/* === Family / modes / quests polish === */" not in text:
        text = must_replace(
            text,
            "@keyframes wp{from{opacity:.75}to{opacity:1}}",
            "@keyframes wp{from{opacity:.75}to{opacity:1}}\n" + CSS,
            "css",
        )

    # snap flash + season badge / mode UI / screens
    if 'id="snapflash"' not in text:
        text = must_replace(
            text,
            '<div id="flash"></div>',
            '<div id="flash"></div>\n<div id="snapflash" class="snapflash" aria-hidden="true"></div>',
            "snapflash",
        )

    if 'id="modeSeg"' not in text:
        text = must_replace(
            text,
            '<div class="diffrow"><span class="dlbl" data-i18n="diff.lbl"></span><div class="dseg" id="diffSeg"></div><span class="dhint" id="diffHint"></span></div>\n    <button class="btn primary" id="bPlay"',
            '<div class="moderow"><span class="dlbl" data-i18n="mode.lbl">Режим</span><div class="mseg" id="modeSeg"></div><span class="mhint" id="modeHint"></span></div>\n'
            '<div class="famrow"><select id="famSel" aria-label="Family profile"></select><input id="famName" maxlength="16" placeholder="Name"/><button class="btn" id="bFamSave" type="button">OK</button></div>\n'
            '<p class="famscore" id="famScore"></p>\n'
            '<span class="seasonbadge" id="seasonBadge"></span>\n'
            '<div class="questchip" id="questChip"></div>\n'
            '<div class="diffrow"><span class="dlbl" data-i18n="diff.lbl"></span><div class="dseg" id="diffSeg"></div><span class="dhint" id="diffHint"></span></div>\n    <button class="btn primary" id="bPlay"',
            "menu_modes",
        )

    if 'id="bQuests"' not in text:
        text = must_replace(
            text,
            '<div class="row"><button class="btn" id="bLeague" data-i18n="menu.league"></button><button class="btn" id="bSet" data-i18n="menu.settings"></button><button class="btn" id="bHelp" data-i18n="menu.help"></button></div>',
            '<div class="row"><button class="btn" id="bQuests" data-i18n="menu.quests">Квесты</button><button class="btn" id="bAlbum" data-i18n="menu.album">Альбом</button></div>\n'
            '<div class="row"><button class="btn" id="bLeague" data-i18n="menu.league"></button><button class="btn" id="bSet" data-i18n="menu.settings"></button><button class="btn" id="bHelp" data-i18n="menu.help"></button></div>',
            "menu_buttons",
        )

    if 'id="quests"' not in text:
        text = must_replace(
            text,
            '<section class="screen" id="help" hidden>',
            '<section class="screen" id="quests" hidden>\n'
            '  <div class="panel wide"><h2 data-i18n="quests.title">Квесты</h2>\n'
            '  <p class="lede" data-i18n="quests.lede">Миссии для семьи у дома и на охоте.</p>\n'
            '  <div class="qlist" id="questList"></div>\n'
            '  <button class="btn" data-go="menu" data-i18n="back">Назад</button></div>\n'
            '</section>\n'
            '<section class="screen" id="album" hidden>\n'
            '  <div class="panel wide"><h2 data-i18n="album.title">Альбом</h2>\n'
            '  <p class="lede" data-i18n="album.lede">Открытки двора, животные и сезоны.</p>\n'
            '  <div class="albumgrid" id="albumGrid"></div>\n'
            '  <button class="btn" data-go="menu" data-i18n="back">Назад</button></div>\n'
            '</section>\n'
            '<section class="screen" id="help" hidden>',
            "screens",
        )

    # i18n EN + RU keys (insert into en and ru blocks near menu.play)
    ru_ins = (
        "'mode.lbl':'Режим','mode.family':'Family','mode.classic':'Classic','mode.hardcore':'Hardcore',"
        "'mode.family.h':'Без крови: фотоохота, мягкий соперник, семейный счёт.',"
        "'mode.classic.h':'Обычная охотничья дуэль, как задумано.',"
        "'mode.hardcore.h':'Смешной хардкор для двоих: ветер злится, прицел шалит, соперник язвит.',"
        "'menu.quests':'Квесты','menu.album':'Альбом','quests.title':'Квесты','quests.lede':'Миссии для семьи у дома и на охоте.',"
        "'album.title':'Альбом','album.lede':'Открытки двора, животные и сезоны.',"
        "'hud.mission.photo':'Семейный кадр: сфотографируйте <b>{a}</b> (×2)',"
        "'back':'Назад',"
    )
    en_ins = (
        "'mode.lbl':'Mode','mode.family':'Family','mode.classic':'Classic','mode.hardcore':'Hardcore',"
        "'mode.family.h':'No blood: photo hunt, gentler rival, family score.',"
        "'mode.classic.h':'The classic hunting duel.',"
        "'mode.hardcore.h':'Funny hardcore for two: angry wind, sneaky scope, cheeky rival.',"
        "'menu.quests':'Quests','menu.album':'Album','quests.title':'Quests','quests.lede':'Family missions at home and in the field.',"
        "'album.title':'Album','album.lede':'Yard postcards, animals and seasons.',"
        "'hud.mission.photo':'Family snap: photograph <b>{a}</b> (×2)',"
        "'back':'Back',"
    )
    if "'mode.lbl':'Режим'" not in text:
        text = must_replace(
            text,
            "'menu.play':'Охотиться',",
            ru_ins + "'menu.play':'Охотиться',",
            "i18n_ru",
        )
    if "'mode.lbl':'Mode'" not in text:
        text = must_replace(
            text,
            "'menu.play':'Hunt',",
            en_ins + "'menu.play':'Hunt',",
            "i18n_en",
        )

    # save defaults
    if "mode:'classic'" not in text:
        text = must_replace(
            text,
            "map:'dania',weapons:['lesnik']",
            "map:'dania',mode:'classic',familyId:'p1',family:null,quests:null,album:null,weapons:['lesnik']",
            "save_defaults",
        )

    # helpers injection before startGame
    if "const MODES={" not in text:
        text = must_replace(
            text,
            "function startGame(){",
            HELPERS + "\nfunction startGame(){",
            "helpers",
        )

    # Hook startGame end - after G= assign time from mode and call onModeRoundStart
    text = must_replace(
        text,
        "G={running:true,time:90,score:0,rival:0,shots:0,hits:0,kills:0,ammo:magSize(),reserve:reserveSize(),reloadTot:1,bonus:0,beauty:0,streak:0,lastKill:999,heads:0,bolt:0,reload:0,kick:0,breath:1,winded:0,holding:false,scoped:false,target,rivalNext:7+Math.random()*4,popT:0};",
        "G={running:true,time:(modeOf().time||90),score:0,rival:0,shots:0,hits:0,kills:0,ammo:magSize(),reserve:reserveSize(),reloadTot:1,bonus:0,beauty:0,streak:0,lastKill:999,heads:0,bolt:0,reload:0,kick:0,breath:1,winded:0,holding:false,scoped:false,target,rivalNext:7+Math.random()*4,popT:0,photos:0,roundDeer:0,roundBoar:0};",
        "g_init",
    )
    text = must_replace(
        text,
        "feedEl.innerHTML='';renderAmmo();updLockHint();\n}",
        "feedEl.innerHTML='';renderAmmo();updLockHint();onModeRoundStart();\n}",
        "start_hook",
    )

    # endGame hook
    text = must_replace(
        text,
        "function endGame(){\n  stopRound();",
        "function endGame(){\n  try{onModeRoundEnd();}catch(e){reportErr('Family end',e);}stopRound();",
        "end_hook",
    )

    # Family photo overrides shoot
    text = must_replace(
        text,
        "function shoot(){\n  if(!G.running||G.bolt>0||G.reload>0||(SLOW&&SLOW.to))return;",
        "function shoot(){\n  if(!G.running||G.bolt>0||G.reload>0||(SLOW&&SLOW.to))return;\n  if(isFamily()){takeFamilyPhoto();return;}",
        "shoot_family",
    )

    # Soft charge/attack in family
    text = must_replace(
        text,
        "function charge(a){if(a.state==='dead'||a.state==='charge'||a.dying!==undefined)return;a.state='charge';a.startle=.25;a.wounded=a.wounded||false;if(G.running){feed(t('f.charge',{a:anName(a.type)}),'bad');tone(70,.5,.25,'sawtooth');}}",
        "function charge(a){if(a.state==='dead'||a.state==='charge'||a.dying!==undefined)return;if(isFamily()||!modeOf().charge){flee(a,8,true);if(G.running)feed(LANG==='ru'?'Зверь убежал — семейный режим':'Animal bolted — family mode','good');return;}a.state='charge';a.startle=.25;a.wounded=a.wounded||false;if(G.running){feed(t('f.charge',{a:anName(a.type)}),'bad');tone(70,.5,.25,'sawtooth');}}",
        "charge_family",
    )
    text = must_replace(
        text,
        "function attack(a){\n  G.score=Math.max(0,G.score-150);feed(t('f.attack',{a:anName(a.type)}),'bad');G.kick+=.09;rifleKick=1.6;",
        "function attack(a){\n  if(isFamily()){flee(a,10,true);feed(LANG==='ru'?'Только испуг — без урона':'Just a scare — no damage','good');return;}\n  if(isHardcore()){G.score=Math.max(0,G.score-80);feed(hcTaunt(),'riv');}else{G.score=Math.max(0,G.score-150);feed(t('f.attack',{a:anName(a.type)}),'bad');}G.kick+=.09;rifleKick=1.6;",
        "attack_modes",
    )

    # Rival pacing by mode + hardcore taunts
    text = must_replace(
        text,
        "    const D=diffK().k,lead=G.score-G.rival;\n"
        "    G.rivalNext=(7+Math.random()*6)/(.7+.3*D)*(lead>300?.78:1); // a rival who is far behind pushes harder\n"
        "    if(Math.random()<Math.min(.95,.55+.18*D)){\n"
        "      const t2=randType(),T=TYPES[t2];const d=(.55+M.rival*.12+Math.min(save.trophies,700)/700*.25)*(.75+.35*D);\n"
        "      const pts=Math.round(T.pts*(1+Math.random()*.5)*(1.4+Math.random()*.8)*(t2===G.target?2:1)*d);\n"
        "      G.rival+=pts;feed(t('f.rival',{a:anAcc(t2),p:pts}),'riv');",
        "    const D=diffK().k*modeOf().rival,lead=G.score-G.rival;\n"
        "    G.rivalNext=(7+Math.random()*6)/(.7+.3*D)*(lead>300?.78:1)*(isFamily()?1.25:.95);\n"
        "    if(Math.random()<Math.min(.95,.55+.18*D)){\n"
        "      const t2=randType(),T=TYPES[t2];const d=(.55+M.rival*.12+Math.min(save.trophies,700)/700*.25)*(.75+.35*D);\n"
        "      const pts=Math.round(T.pts*(1+Math.random()*.5)*(1.4+Math.random()*.8)*(t2===G.target?2:1)*d*(isFamily()?.7:1));\n"
        "      G.rival+=pts;feed(isHardcore()&&Math.random()<.45?hcTaunt():t('f.rival',{a:anAcc(t2),p:pts}),'riv');",
        "rival_modes",
    )

    # Camera sway / wind for modes
    text = must_replace(
        text,
        "  let mult=cur('stab')*W().sway;\n"
        "  if(G.running){if(G.winded>0)mult*=1.6;else if(G.holding&&G.breath>0)mult*=.15;}",
        "  let mult=cur('stab')*W().sway*modeOf().sway;\n"
        "  if(G.running&&isHardcore()){mult*=1+0.15*Math.sin(now*.004);if(Math.random()<dt*.04){G.kick+=.02;if(Math.random()<.3)feed(hcTaunt(),'riv');}}\n"
        "  if(G.running){if(G.winded>0)mult*=1.6;else if(G.holding&&G.breath>0)mult*=.15;}",
        "camera_modes",
    )

    # applyConditions wind factor
    text = must_replace(
        text,
        "  WIND={x:Math.cos(c.dir)*c.wind,z:Math.sin(c.dir)*c.wind};",
        "  const wMul=(typeof modeOf==='function'?modeOf().wind:1);WIND={x:Math.cos(c.dir)*c.wind*wMul,z:Math.sin(c.dir)*c.wind*wMul};",
        "wind_modes",
    )

    # Trophy tags also count deer/boar in classic
    text = must_replace(
        text,
        "    G.score+=pts;G.bonus+=sum;G.kills++;G.lastKill=G.time;if(zone==='head')G.heads++;",
        "    G.score+=pts;G.bonus+=sum;G.kills++;G.lastKill=G.time;if(zone==='head')G.heads++;"
        "G.roundDeer=(G.roundDeer||0)+(a.type==='deer'?1:0);G.roundBoar=(G.roundBoar||0)+(a.type==='boar'?1:0);"
        "try{unlockAlbum('animals',a.type,anName(a.type));}catch(e){}",
        "kill_album",
    )

    # Cute compass marks
    text = must_replace(
        text,
        "for(let i=0;i<18;i++){const d=document.createElement('i');d.className='cm';d.style.d",
        "for(let i=0;i<18;i++){const d=document.createElement('i');d.className='cm cute';d.style.d",
        "compass_cute",
    )

    # screens array + showScreen menu hooks + button handlers
    text = must_replace(
        text,
        "const screens=['menu','maps','arsenal','help','results','pause','hall','league','settings','reward'];",
        "const screens=['menu','maps','arsenal','help','results','pause','hall','league','settings','reward','quests','album'];",
        "screens_list",
    )

    text = must_replace(
        text,
        "  if(id==='menu'){renderDiff();$('#mCoins').textContent=save.coins;$('#mBest').textContent=save.best;$('#mTr').textContent=save.trophies;",
        "  if(id==='menu'){ensureFamilySave();renderModeSeg();renderFamilyUI();renderQuestChip();applySeasonBeauty();renderDiff();$('#mCoins').textContent=save.coins;$('#mBest').textContent=save.best;$('#mTr').textContent=save.trophies;",
        "menu_render",
    )

    if "if(id==='quests')renderQuests();" not in text:
        text = must_replace(
            text,
            "  if(id==='arsenal')renderArsenal();",
            "  if(id==='arsenal')renderArsenal();\n  if(id==='quests')renderQuests();\n  if(id==='album')renderAlbum();",
            "screen_render",
        )

    # Wire buttons after bPlay listener
    if "bQuests" not in text[text.find("$('#bPlay'") : text.find("$('#bPlay'") + 800]:
        text = must_replace(
            text,
            "$('#bPlay').addEventListener('click',startGame);",
            "$('#bPlay').addEventListener('click',startGame);\n"
            "$('#bQuests')&&$('#bQuests').addEventListener('click',()=>showScreen('quests'));\n"
            "$('#bAlbum')&&$('#bAlbum').addEventListener('click',()=>showScreen('album'));\n"
            "$('#famSel')&&$('#famSel').addEventListener('change',()=>{save.familyId=$('#famSel').value;persist();renderFamilyUI();});\n"
            "$('#bFamSave')&&$('#bFamSave').addEventListener('click',()=>{ensureFamilySave();const n=($('#famName').value||'').trim().slice(0,16);const p=famPlayer();if(n){p.name=n;persist();renderFamilyUI();$('#famName').value='';}});\n"
            "ensureFamilySave();applySeasonBeauty();",
            "btn_wire",
        )

    # Sharper real map anisotropy bump if present
    text = text.replace(
        "window.REALMAP_TEX.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());",
        "window.REALMAP_TEX.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());",
    )

    # Postcard light boost on dania / family
    if "POSTCARD_LIGHT" not in text:
        text = must_replace(
            text,
            "  hemi.intensity=M.hemi[2]*tm.li*(1-w.dark*.8);",
            "  hemi.intensity=M.hemi[2]*tm.li*(1-w.dark*.8)*(M.realMap?1.08:1)*(typeof isFamily==='function'&&isFamily()?1.05:1);",
            "postcard_light",
        )

    HTML.write_text(text)
    print(f"Wrote {HTML} ({HTML.stat().st_size})")


if __name__ == "__main__":
    main()
