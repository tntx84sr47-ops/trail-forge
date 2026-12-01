#!/usr/bin/env python3
"""Wire Moontrail Preserve into Wild Trail: map entry, height, life, UX/UI."""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"
HEIGHT = ROOT / "maps" / "moontrail" / "height.js"
LIFE = ROOT / "maps" / "moontrail" / "life.js"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n--- missing ---\n{old[:280]}")
    return text.replace(old, new, 1)


def main() -> None:
    text = HTML.read_text("utf-8")
    if "id:'moontrail'" in text and "Moontrail UX" in text and "moontrailZoneTick" in text:
        print("Already fully applied.")
        return

    height_js = HEIGHT.read_text("utf-8")
    life_js = LIFE.read_text("utf-8")
    # Strip outer IIFE wrappers are fine — keep as-is

    # --- CSS: map picker + zone chip UX ---
    if "/* === Moontrail map UX === */" not in text:
        css = r"""
/* === Moontrail map UX === */
.mapr.featured{position:relative;border:1px solid rgba(232,197,106,.45);border-radius:14px;padding:14px;margin:12px 0;background:
  linear-gradient(135deg,rgba(20,36,28,.92),rgba(12,22,30,.88)),
  radial-gradient(800px 200px at 10% 0%,rgba(58,122,160,.25),transparent 60%);
  box-shadow:0 12px 40px rgba(0,0,0,.35);grid-template-columns:140px 1fr auto;gap:10px 14px;align-items:center}
.mapr.featured .mapthumb{grid-row:1 / span 4;width:140px;height:140px;border-radius:12px;object-fit:cover;border:1px solid rgba(232,197,106,.35);box-shadow:0 8px 24px rgba(0,0,0,.4)}
.mapr.featured h3{font-size:clamp(22px,4vw,28px);color:#f3e6c0}
.mapr.featured .mapbadge{display:inline-block;font:700 10px/1 Rubik,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#1a1408;background:linear-gradient(90deg,#e8c56a,#f0a24a);padding:4px 8px;border-radius:999px;margin-bottom:4px}
.mapr.featured .zonechips{display:flex;flex-wrap:wrap;gap:6px;grid-column:2;margin-top:2px}
.mapr.featured .zonechips span{font:600 11px Rubik,system-ui,sans-serif;color:#dce5cb;background:rgba(255,255,255,.06);border:1px solid rgba(220,229,203,.18);padding:4px 8px;border-radius:999px}
.mapr.featured .btn{grid-row:1 / span 4;align-self:center;min-width:110px;font-size:16px;padding:14px 18px;background:linear-gradient(180deg,#ff9a3a,#e86a18);border:none;color:#1a1008;font-weight:700}
@media (max-width:720px){
  .mapr.featured{grid-template-columns:1fr; }
  .mapr.featured .mapthumb{grid-row:auto;width:100%;height:160px}
  .mapr.featured .btn{grid-row:auto;width:100%}
}
#zoneToast .zchip{display:inline-block;margin-top:8px;font:600 11px Rubik,system-ui,sans-serif;color:#1a1408;background:rgba(232,197,106,.9);padding:3px 10px;border-radius:999px;letter-spacing:.04em}
#miniMap .mmlegend{position:absolute;left:6px;bottom:4px;right:6px;font:600 9px/1.2 Rubik,system-ui,sans-serif;color:#cfc7b0;opacity:.85;pointer-events:none}
#mtCompass{position:fixed;top:calc(env(safe-area-inset-top,0px) + 52px);right:calc(env(safe-area-inset-right,0px) + 12px);z-index:5;pointer-events:none;text-align:right;max-width:46vw}
#mtCompass[hidden]{display:none}
#mtCompass .mtz{font:700 13px Oswald,Impact,sans-serif;color:var(--mmo-gold);text-shadow:0 1px 6px #000;letter-spacing:.03em}
#mtCompass .mtp{font:500 11px Rubik,system-ui,sans-serif;color:#c8d0c0;opacity:.9}
"""
        text = must_replace(
            text,
            "/* === MMORPG-feel HUD === */",
            css + "\n/* === MMORPG-feel HUD === */",
            "css_moontrail",
        )

    # --- HTML: compass chip ---
    if 'id="mtCompass"' not in text:
        text = must_replace(
            text,
            '<div id="zoneToast" hidden></div>',
            '<div id="zoneToast" hidden></div>\n<div id="mtCompass" hidden><div class="mtz" id="mtZone"></div><div class="mtp" id="mtPoi"></div></div>',
            "html_compass",
        )

    # --- MAPS entry (after dania) ---
    if "id:'moontrail'" not in text:
        dania_end = (
            "grass:null,realMap:'/maps/dania-game.jpg',address:'1464 W Dixie Highway, Dania Beach, FL 33004',lat:26.035054,lon:-80.150167},"
        )
        moon = (
            "grass:null,realMap:'/maps/dania-game.jpg',address:'1464 W Dixie Highway, Dania Beach, FL 33004',lat:26.035054,lon:-80.150167},\n"
            "  {id:'moontrail',name:'Moontrail Preserve',need:0,"
            "desc:'Living catch sanctuary — Mirror Lake, Mistpine Ridge, Amber Meadows, Wolfcut Gorge.',\n"
            "   sky:0x7aa8c8,fog:[95,560],hemi:[0xf2f0e6,0x3f5344,.98],sun:[0xffe2b0,.88],"
            "ground:[0x4a7a48,0x6a8a52,0x3a5a34],amp:1.0,\n"
            "   trees:380,tree:'mixed',crown:[.32,.05,.34,.14,.22,.07],bush:[.26,.07,.4,.28],rock:0x7a7870,\n"
            "   animals:{deer:.34,boar:.28,wolf:.22,moose:.16},spawn:[80,240],rival:0,coin:1.2,alert:52,"
            "grass:[.28,.48,.36,.34,.3],realMap:'/maps/moontrail-ground.jpg',keepFoliage:true,"
            "featured:true,sanctuary:true},"
        )
        text = must_replace(text, dania_end, moon, "maps_entry")

    # --- i18n ---
    i18n_pairs = [
        (
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — реальная карта улиц и спутник вокруг вашего дома.',",
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — реальная карта улиц и спутник вокруг вашего дома.',"
            "'map.moontrail':'Заповедник «Лунный след»',"
            "'map.moontrail.d':'Живой заказник для отлова: озеро, ущелье, луга и туманный хребет. Не настоящий Dania Beach.',"
            "'map.moontrail.badge':'Сакральная зона','maps.featured':'Рекомендуем',",
        ),
        (
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — real streets and satellite ground around your home.',",
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — real streets and satellite ground around your home.',"
            "'map.moontrail':'Moontrail Preserve',"
            "'map.moontrail.d':'A living catch sanctuary: lake, gorge, meadows and mist pine ridge. Fictional — not Dania Beach.',"
            "'map.moontrail.badge':'Featured sanctuary','maps.featured':'Recommended',",
        ),
        (
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — calles reales y satélite alrededor de tu casa.',",
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — calles reales y satélite alrededor de tu casa.',"
            "'map.moontrail':'Reserva Sendero Lunar',"
            "'map.moontrail.d':'Santuario vivo de captura: lago, garganta, praderas y pinos en niebla.',"
            "'map.moontrail.badge':'Santuario','maps.featured':'Recomendado',",
        ),
        (
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — evinizin çevresinin gerçek haritası.',",
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — evinizin çevresinin gerçek haritası.',"
            "'map.moontrail':'Ay İzi Koruma Alanı',"
            "'map.moontrail.d':'Canlı yakalama alanı: göl, kanyon, çayırlar ve sisli çam sırtı.',"
            "'map.moontrail.badge':'Öne çıkan','maps.featured':'Önerilen',",
        ),
    ]
    for i, (a, b) in enumerate(i18n_pairs):
        if "'map.moontrail':" in text and text.count("'map.moontrail'") >= 4:
            break
        if a in text and "'map.moontrail'" not in text[text.find(a) : text.find(a) + 80]:
            text = must_replace(text, a, b, f"i18n_{i}")

    # Ensure all 4 langs if partial
    if text.count("'map.moontrail'") < 4:
        for i, (a, b) in enumerate(i18n_pairs):
            if a in text and "'map.moontrail'" not in text[max(0, text.find(a) - 20) : text.find(a) + 40]:
                text = text.replace(a, b, 1)

    # --- keepFoliage on realMap ---
    text = must_replace(
        text,
        "if(map.realMap){Q.ferns=0;Q.flowers=0;Q.grass=0;Q.patches=0;/* yard decor + lawn handled below */}",
        "if(map.realMap&&!map.keepFoliage){Q.ferns=0;Q.flowers=0;Q.grass=0;Q.patches=0;/* yard decor + lawn handled below */}",
        "keep_foliage_q",
    )
    # bushes skip
    if "if(map.realMap&&!map.keepFoliage){const bn=save.gfx" not in text:
        text = text.replace(
            "if(map.realMap){const bn=save.gfx==='low'?40:90,ltex=leafCardTex()",
            "if(map.realMap&&!map.keepFoliage){const bn=save.gfx==='low'?40:90,ltex=leafCardTex()",
            1,
        )
    # rocks skip
    text = text.replace(
        "if(map.realMap)return;\n  {const rt=rockTex()",
        "if(map.realMap&&!map.keepFoliage)return;\n  {const rt=rockTex()",
        1,
    )

    # --- inject scripts before MAPS or after Three ---
    if "MoontrailHeight" not in text:
        inject = (
            "\n/* ---- Moontrail Preserve (fictional sanctuary) ---- */\n"
            + height_js
            + "\n"
            + life_js
            + "\n/* ---- end Moontrail modules ---- */\n"
        )
        text = must_replace(
            text,
            "const MAPS=[",
            inject + "const MAPS=[",
            "inject_modules",
        )

    # --- Hraw override ---
    old_hraw = "function Hraw(x,z){return M.amp*(3*Math.sin(x*.018)*Math.cos(z*.022)+2.2*Math.sin(x*.047+1.3)*Math.sin(z*.041)+.9*Math.sin(x*.11+z*.09)+.3*Math.sin(x*.23+Math.cos(z*.19))*Math.cos(z*.21))+7*Math.exp(-(x*x+z*z)/900);}"
    new_hraw = (
        "function Hraw(x,z){"
        "if(M&&M.id==='moontrail'&&window.MoontrailHeight)return MoontrailHeight.moontrailHraw(x,z);"
        "return M.amp*(3*Math.sin(x*.018)*Math.cos(z*.022)+2.2*Math.sin(x*.047+1.3)*Math.sin(z*.041)+.9*Math.sin(x*.11+z*.09)+.3*Math.sin(x*.23+Math.cos(z*.19))*Math.cos(z*.21))+7*Math.exp(-(x*x+z*z)/900);}"
    )
    if "moontrailHraw" not in text.split("function Hraw")[1][:200]:
        text = must_replace(text, old_hraw, new_hraw, "hraw")

    # --- weather pool ---
    if "moontrail:{" not in text[text.find("const POOLS=") : text.find("const POOLS=") + 400]:
        text = must_replace(
            text,
            "dania:{clear:.45,fog:.15,rain:.25,storm:.15},",
            "dania:{clear:.45,fog:.15,rain:.25,storm:.15},\n  moontrail:{clear:.32,fog:.3,rain:.2,storm:.1,frost:.08},",
            "pools",
        )

    # --- buildWorld life hook ---
    if "MoontrailLife.buildMoontrailLife" not in text:
        text = must_replace(
            text,
            "try{buildMapBirds(world,rng);}catch(e){reportErr('Птицы',e);}\n"
            "    mapDecor={ok:true,map:map.id,npcs:mapNpcs.length,birds:mapBirds.length};",
            "try{buildMapBirds(world,rng);}catch(e){reportErr('Птицы',e);}\n"
            "    if(map.id==='moontrail'&&window.MoontrailLife){try{MoontrailLife.buildMoontrailLife(world,rng,SH);}catch(e){reportErr('Moontrail',e);}}\n"
            "    mapDecor={ok:true,map:map.id,npcs:mapNpcs.length,birds:mapBirds.length};",
            "life_hook",
        )

    # --- clear on dispose ---
    if "clearMoontrailLife" not in text:
        # find clearMapLife call site in disposeWorld
        if "function clearMapLife()" in text and "MoontrailLife.clear" not in text:
            text = must_replace(
                text,
                "function clearMapLife(){\n  mapNpcs.forEach(n=>{if(n.g&&n.g.parent)n.g.parent.remove(n.g);});mapNpcs=[];\n  mapBirds.forEach(b=>{if(b.g&&b.g.parent)b.g.parent.remove(b.g);});mapBirds=[];\n  mapDecor=null;\n}",
                "function clearMapLife(){\n  mapNpcs.forEach(n=>{if(n.g&&n.g.parent)n.g.parent.remove(n.g);});mapNpcs=[];\n  mapBirds.forEach(b=>{if(b.g&&b.g.parent)b.g.parent.remove(b.g);});mapBirds=[];\n  mapDecor=null;\n  if(window.MoontrailLife)try{MoontrailLife.clearMoontrailLife();}catch(e){}\n}",
                "clear_life",
            )

    # --- zone toast + compass + minimap (Moontrail UX) ---
    old_toast = """function mmoZoneToast(){
  const el=$('#zoneToast');if(!el)return;
  const name=M&&M.realMap?(LANG==='ru'?'Данья-Бич · Двор':'Dania Beach · Yard'):(mapName(M)||'Wild Trail');
  const sub=M&&M.address?M.address:(LANG==='ru'?'Зона отлова':'Capture grounds');
  el.innerHTML='<div class="zname">'+name+'</div><div class="zsub">'+sub+'</div>';
  el.hidden=false;el.classList.add('show');
  setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{el.hidden=true;},600);},2800);
}"""
    new_toast = """function mmoZoneToast(){
  const el=$('#zoneToast');if(!el)return;
  let name=mapName(M)||'Wild Trail', sub=(LANG==='ru'?'Зона отлова':'Capture grounds'), chip='';
  if(M&&M.id==='moontrail'){
    name=(LANG==='ru'?'Лунный след':'Moontrail Preserve');
    sub=(LANG==='ru'?'Живой заповедник отлова':'Living catch sanctuary');
    chip=(LANG==='ru'?'ВОЙДИТЕ В ЗАКАЗНИК':'ENTER THE SANCTUARY');
  }else if(M&&M.id==='dania'){
    name=(LANG==='ru'?'Данья-Бич · Двор':'Dania Beach · Yard');
    sub=M.address||sub;
  }
  el.innerHTML='<div class="zname">'+name+'</div><div class="zsub">'+sub+'</div>'+(chip?'<div class="zchip">'+chip+'</div>':'');
  el.hidden=false;el.classList.add('show');
  setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{el.hidden=true;},600);},3200);
}
/* Moontrail UX: zone compass while playing */
const MT_ZONE_NAMES={
  ru:{lodge:'Утёс Ложи',lake:'Зеркальное озеро',shore:'Берег озера',mistpine:'Хребет Туманных сосен',meadow:'Янтарные луга',gorge:'Ущелье Волчьего реза',marsh:'Серебряный марш',stagcrown:'Руины Короны Оленя',woodland:'Чаща следа'},
  en:{lodge:'Lodge Cliff',lake:'Mirror Lake',shore:'Lake Shore',mistpine:'Mistpine Ridge',meadow:'Amber Meadows',gorge:'Wolfcut Gorge',marsh:'Silverfen Marsh',stagcrown:'Stag Crown Ruins',woodland:'Trail Woods'}
};
const MT_POIS=[[0,0,'tower'],[18,-12,'hall'],[8,55,'lake'],[-20,-340,'shrine'],[340,50,'camp'],[-300,15,'bridge'],[300,300,'blind'],[280,-210,'arch']];
let MT_LAST_ZONE='';
function moontrailZoneName(z){
  const pack=MT_ZONE_NAMES[LANG]||MT_ZONE_NAMES.en;
  return pack[z]||pack.woodland;
}
function moontrailZoneTick(){
  const comp=$('#mtCompass');if(!comp)return;
  if(!G.running||!M||M.id!=='moontrail'||!window.MoontrailHeight){comp.hidden=true;return;}
  // approximate look target ~40m ahead
  const dist=42, lx=Math.sin(yaw)*dist, lz=Math.cos(yaw)*dist;
  const zid=MoontrailHeight.moontrailZone(lx,lz);
  const zname=moontrailZoneName(zid);
  $('#mtZone').textContent=zname;
  // nearest POI label
  let best=null,bd=1e9;
  MT_POIS.forEach(p=>{const d=Math.hypot(p[0]-lx,p[1]-lz);if(d<bd){bd=d;best=p;}});
  const poiLab={tower:{ru:'Вышка отлова',en:'Capture Tower'},hall:{ru:'Зал егерей',en:'Ranger Hall'},lake:{ru:'Обзор озера',en:'Lake Overlook'},shrine:{ru:'Лунный камень',en:'Moonstone'},camp:{ru:'Лагерь следопытов',en:'Tracker Camp'},bridge:{ru:'Верёвочный мост',en:'Rope Bridge'},blind:{ru:'Скрадок',en:'Capture Blind'},arch:{ru:'Арка Короны',en:'Crown Arch'}};
  const pl=best&&poiLab[best[2]]?(poiLab[best[2]][LANG]||poiLab[best[2]].en):'';
  $('#mtPoi').textContent=bd<90?pl:'';
  comp.hidden=false;
  if(zid&&zid!==MT_LAST_ZONE){
    MT_LAST_ZONE=zid;
    mmoLog((LANG==='ru'?'Зона: ':'Zone: ')+zname,'sys');
  }
}"""
    if "moontrailZoneTick" not in text:
        text = must_replace(text, old_toast, new_toast, "zone_toast_ux")

    # mmoShow / mmoHide compass
    text = text.replace(
        "function mmoShow(){document.body.classList.add('mmo-hud');\n  ['partyFrames','questTrack','miniMap','combatLog','xpBarWrap'].forEach(id=>{const el=$('#'+id);if(el)el.hidden=false;});\n  mmoRenderParty();mmoRenderQuest();mmoRenderXp();mmoZoneToast();mmoDrawMini();}",
        "function mmoShow(){document.body.classList.add('mmo-hud');\n  ['partyFrames','questTrack','miniMap','combatLog','xpBarWrap'].forEach(id=>{const el=$('#'+id);if(el)el.hidden=false;});\n  MT_LAST_ZONE='';mmoRenderParty();mmoRenderQuest();mmoRenderXp();mmoZoneToast();mmoDrawMini();moontrailZoneTick();}",
        1,
    )
    text = text.replace(
        "['partyFrames','targetFrame','questTrack','miniMap','combatLog','xpBarWrap','zoneToast'].forEach(id=>{const el=$('#'+id);if(el)el.hidden=true;});",
        "['partyFrames','targetFrame','questTrack','miniMap','combatLog','xpBarWrap','zoneToast','mtCompass'].forEach(id=>{const el=$('#'+id);if(el)el.hidden=true;});",
        1,
    )

    # mmoTick + life update
    if "moontrailZoneTick()" not in text[text.find("function mmoTick") : text.find("function mmoTick") + 250]:
        text = must_replace(
            text,
            "function mmoTick(){\n  if(!G.running)return;\n  mmoRenderParty();mmoRenderQuest();mmoUpdateTarget();mmoUpdatePlates();mmoDrawMini();\n  if(frame%45===0)mmoRenderXp();\n}",
            "function mmoTick(){\n  if(!G.running)return;\n  mmoRenderParty();mmoRenderQuest();mmoUpdateTarget();mmoUpdatePlates();mmoDrawMini();\n  if(frame%20===0)moontrailZoneTick();\n  if(window.MoontrailLife)try{MoontrailLife.updMoontrailLife(1/60);}catch(e){}\n  if(frame%45===0)mmoRenderXp();\n}",
            "mmo_tick",
        )

    # Enhanced minimap for moontrail
    old_mini = """function mmoDrawMini(){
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
}"""
    new_mini = """function mmoDrawMini(){
  const c=$('#miniMapCanvas');if(!c)return;
  const ctx=c.getContext('2d');const W=c.width,Hgt=c.height;
  ctx.fillStyle=M&&M.id==='moontrail'?'#14261f':'#1a2e24';ctx.fillRect(0,0,W,Hgt);
  // soft topo rings
  ctx.strokeStyle='rgba(232,197,106,.2)';ctx.lineWidth=1;
  for(let r=12;r<60;r+=12){ctx.beginPath();ctx.arc(W/2,Hgt/2,r,0,Math.PI*2);ctx.stroke();}
  const scale=M&&M.id==='moontrail'?0.22:1.6;
  function dot(x,z,col,r){const px=W/2+x*scale,py=Hgt/2+z*scale;if(px<-4||py<-4||px>W+4||py>Hgt+4)return;ctx.fillStyle=col;ctx.beginPath();ctx.arc(px,py,r||2.5,0,Math.PI*2);ctx.fill();}
  if(M&&M.id==='moontrail'){
    // zone washes
    const washes=[[0,90,'rgba(50,120,150,.35)',18],[0,-320,'rgba(30,80,50,.3)',22],[340,50,'rgba(160,160,60,.28)',20],[-340,20,'rgba(100,70,50,.3)',16],[300,300,'rgba(40,90,70,.3)',16],[280,-210,'rgba(120,110,80,.28)',10]];
    washes.forEach(w=>{const px=W/2+w[0]*scale,py=Hgt/2+w[1]*scale;ctx.fillStyle=w[2];ctx.beginPath();ctx.arc(px,py,w[3],0,Math.PI*2);ctx.fill();});
    // watchroad ring
    ctx.strokeStyle='rgba(180,140,80,.45)';ctx.lineWidth=1.2;ctx.beginPath();
    for(let a=0;a<=64;a++){const ang=a/64*Math.PI*2,rad=210,px=W/2+Math.cos(ang)*rad*scale,py=Hgt/2+(Math.sin(ang)*rad*0.9+25)*scale;if(a===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.stroke();
    MT_POIS.forEach(p=>dot(p[0],p[1],'#e8c56a',2));
  }
  // player
  dot(0,0,'#ff8a3a',3.5);
  // facing
  ctx.strokeStyle='#ff8a3a';ctx.beginPath();ctx.moveTo(W/2,Hgt/2);ctx.lineTo(W/2+Math.sin(yaw)*10,Hgt/2+Math.cos(yaw)*10);ctx.stroke();
  if(TRAIN.dog&&G.petTrain)dot(TRAIN.dog.x,TRAIN.dog.z,'#9dffb0',3);
  animals.forEach(a=>{if(!a.removed&&a.state!=='dead'&&Math.hypot(a.x,a.z)<(M&&M.id==='moontrail'?420:55))dot(a.x,a.z,'#d4452a',2);});
}"""
    if "watchroad ring" not in text:
        text = must_replace(text, old_mini, new_mini, "minimap")

    # --- renderMaps featured UX ---
    old_rm = """function renderMaps(){
  $('#trWallet').textContent=t('maps.have',{n:save.trophies});
  const list=$('#mapList');list.innerHTML='';
  MAPS.forEach(m=>{
    const open=save.maxTr>=m.need,sel=save.map===m.id;
    const row=document.createElement('div');row.className='mapr'+(open?'':' locked');
    const names=Object.keys(m.animals).map(k=>anLow(k)).join(', ');
    row.innerHTML='<h3>'+mapName(m)+'</h3>'+(m.address?'<p class="locaddr">'+m.address+'</p>':'')+'<p>'+t('map.'+m.id+'.d')+'</p><p>'+t('maps.animals',{a:names,c:num(m.coin)})+'</p>'+(open?'':'<div class="bar"><i style="width:'+Math.min(100,save.trophies/m.need*100)+'%"></i></div>');
    const b=document.createElement('button');b.className='btn';
    if(!open){b.textContent=t('maps.need',{n:m.need});b.disabled=true;}
    else if(sel){b.textContent=t('sel');b.disabled=true;}
    else{b.textContent=t('choose');b.addEventListener('click',()=>{save.map=m.id;persist();showScreen('menu');});}
    row.appendChild(b);list.appendChild(row);
  });
}"""
    new_rm = """function renderMaps(){
  $('#trWallet').textContent=t('maps.have',{n:save.trophies});
  const list=$('#mapList');list.innerHTML='';
  const ordered=[...MAPS].sort((a,b)=>(b.featured?1:0)-(a.featured?1:0));
  ordered.forEach(m=>{
    const open=save.maxTr>=m.need,sel=save.map===m.id;
    const row=document.createElement('div');row.className='mapr'+(open?'':' locked')+(m.featured?' featured':'');
    const names=Object.keys(m.animals).map(k=>anLow(k)).join(', ');
    if(m.featured&&m.realMap){
      const chips=LANG==='ru'
        ?['Озеро','Хребет','Луга','Ущелье','Марш','Руины']
        :['Lake','Ridge','Meadows','Gorge','Marsh','Ruins'];
      row.innerHTML='<img class="mapthumb" alt="" src="'+m.realMap+'"/>'
        +'<div><span class="mapbadge">'+(t('map.'+m.id+'.badge')||t('maps.featured'))+'</span>'
        +'<h3>'+mapName(m)+'</h3></div>'
        +'<p>'+t('map.'+m.id+'.d')+'</p>'
        +'<div class="zonechips">'+chips.map(c=>'<span>'+c+'</span>').join('')+'</div>'
        +'<p>'+t('maps.animals',{a:names,c:num(m.coin)})+'</p>';
    }else{
      row.innerHTML='<h3>'+mapName(m)+'</h3>'+(m.address?'<p class="locaddr">'+m.address+'</p>':'')+'<p>'+t('map.'+m.id+'.d')+'</p><p>'+t('maps.animals',{a:names,c:num(m.coin)})+'</p>'+(open?'':'<div class="bar"><i style="width:'+Math.min(100,save.trophies/m.need*100)+'%"></i></div>');
    }
    const b=document.createElement('button');b.className='btn';
    if(!open){b.textContent=t('maps.need',{n:m.need});b.disabled=true;}
    else if(sel){b.textContent=t('sel');b.disabled=true;}
    else{b.textContent=t('choose');b.addEventListener('click',()=>{save.map=m.id;persist();showScreen('menu');});}
    row.appendChild(b);list.appendChild(row);
  });
}"""
    if "ordered.forEach" not in text:
        text = must_replace(text, old_rm, new_rm, "render_maps")

    # menu loc: show sanctuary tagline when moontrail
    # skip — existing mapName/t works via i18n

    # Mark applied
    if "Moontrail UX" not in text:
        text = text.replace(
            "/* ---- end Moontrail modules ---- */",
            "/* ---- end Moontrail modules ---- */\n/* Moontrail UX wired */",
            1,
        )

    HTML.write_text(text, encoding="utf-8")
    print("Applied Moontrail map + UX to", HTML)


if __name__ == "__main__":
    main()
