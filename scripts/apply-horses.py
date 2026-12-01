#!/usr/bin/env python3
"""Wire TrailHorses: wild horse type, lasso UI, homestead tab, ride controls."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
SRC = ROOT / "maps/moontrail/horses.js"

html = INDEX.read_text(encoding="utf-8")
src = SRC.read_text(encoding="utf-8")

CSS = r"""
/* === Trail Horses UX === */
#horseLassoUI{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:35;width:min(420px,90vw);padding:14px 16px;border-radius:14px;background:rgba(8,14,12,.88);border:1px solid rgba(232,197,106,.45);display:none;pointer-events:none}
#horseLassoUI.show{display:block;animation:sciFade .25s ease both}
#horseLassoUI .hl-title{font:700 16px Oswald,Impact,sans-serif;color:#f3e6c0;margin:0 0 10px;text-align:center}
#horseLassoUI .hl-bar{position:relative;height:22px;border-radius:8px;background:rgba(255,255,255,.08);border:1px solid rgba(220,229,203,.25);overflow:hidden}
#horseLassoUI .hl-green{position:absolute;top:0;bottom:0;background:linear-gradient(180deg,rgba(90,180,90,.55),rgba(60,140,70,.35));border-left:1px solid rgba(180,255,180,.4);border-right:1px solid rgba(180,255,180,.4)}
#horseLassoUI .hl-mark{position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;background:#f3e6c0;box-shadow:0 0 8px #e8c56a}
#horseLassoUI .hl-meta,#horseLassoUI .hl-hint{font:600 12px Rubik,system-ui,sans-serif;color:#c8d0c0;text-align:center;margin-top:8px}
#horseLassoUI .hl-hint{color:#9fb08e;font-weight:500}
#horseRideHUD{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 118px);transform:translateX(-50%);z-index:6;min-width:220px;padding:10px 14px;border-radius:12px;background:rgba(8,14,12,.82);border:1px solid rgba(232,197,106,.35);color:#dce5cb;font:600 12px Rubik,system-ui,sans-serif;display:none;text-align:center;pointer-events:none}
#horseRideHUD.show{display:block}
#horseRideHUD b{font:700 15px Oswald,sans-serif;color:#f3e6c0}
#horseRideHUD .hr-bar{height:8px;border-radius:4px;background:rgba(255,255,255,.1);margin:6px 0;overflow:hidden}
#horseRideHUD .hr-bar>i{display:block;height:100%;background:linear-gradient(90deg,#7ab06a,#e8c56a)}
body.horse-riding #ammo,body.horse-riding #breath,body.horse-riding #bFire,body.horse-riding #bScope,body.horse-riding #bReload,body.horse-riding #bBreath,body.horse-riding #gearHotbar{opacity:.35;pointer-events:none}
.horse-card p{margin:4px 0 0}
"""

if "/* === Trail Horses UX === */" not in html:
    if "/* === Trail Gear UX === */" in html:
        html = html.replace("/* === Trail Gear UX === */", CSS + "\n/* === Trail Gear UX === */", 1)
    else:
        html = html.replace("</style>", CSS + "\n</style>", 1)
    print("CSS ok")
else:
    print("CSS present")

# HUD nodes
if 'id="horseRideHUD"' not in html:
    html = html.replace(
        '<div id="gearHud" aria-hidden="true"></div>',
        '<div id="horseRideHUD" aria-hidden="true"></div>\n<div id="gearHud" aria-hidden="true"></div>',
        1,
    )
    print("ride HUD markup")
else:
    print("ride HUD present")

# Homestead tab
if 'data-hs-tab="horses"' not in html:
    html = html.replace(
        '<button type="button" class="hs-tab" data-hs-tab="gear">Снаряжение</button>\n    </div>',
        '<button type="button" class="hs-tab" data-hs-tab="gear">Снаряжение</button>\n'
        '      <button type="button" class="hs-tab" data-hs-tab="horses">Лошади</button>\n    </div>',
        1,
    )
    html = html.replace(
        '<div class="hs-pane" id="hsPaneGear" hidden></div>',
        '<div class="hs-pane" id="hsPaneGear" hidden></div>\n    <div class="hs-pane" id="hsPaneHorses" hidden></div>',
        1,
    )
    print("horses tab")
else:
    print("horses tab present")

# Tab map/labels
old_map = "const map={camp:'hsPaneCamp',science:'hsPaneScience',blueprints:'hsPaneBlueprints',discoveries:'hsPaneDiscoveries',gear:'hsPaneGear'};"
new_map = "const map={camp:'hsPaneCamp',science:'hsPaneScience',blueprints:'hsPaneBlueprints',discoveries:'hsPaneDiscoveries',gear:'hsPaneGear',horses:'hsPaneHorses'};"
if old_map in html:
    html = html.replace(old_map, new_map, 1)
    print("tab map")
elif "horses:'hsPaneHorses'" in html:
    print("tab map ok")
else:
    print("WARN tab map")

old_lab = "const labels=ru?{camp:'Усадьба',science:'Наука',blueprints:'Чертежи',discoveries:'Открытия',gear:'Снаряжение'}:{camp:'Homestead',science:'Science',blueprints:'Blueprints',discoveries:'Discoveries',gear:'Gear'};"
new_lab = "const labels=ru?{camp:'Усадьба',science:'Наука',blueprints:'Чертежи',discoveries:'Открытия',gear:'Снаряжение',horses:'Лошади'}:{camp:'Homestead',science:'Science',blueprints:'Blueprints',discoveries:'Discoveries',gear:'Gear',horses:'Horses'};"
if old_lab in html:
    html = html.replace(old_lab, new_lab, 1)
    print("tab labels")
elif "horses:'Лошади'" in html:
    print("tab labels ok")
else:
    print("WARN labels")

# setHsTab render hook
if "TrailHorses.renderPane" not in html:
    html = html.replace(
        "try{if(hsTab==='gear'&&window.TrailGear)TrailGear.renderPane();}catch(e){}",
        "try{if(hsTab==='gear'&&window.TrailGear)TrailGear.renderPane();}catch(e){}\n"
        "  try{if(hsTab==='horses'&&window.TrailHorses)TrailHorses.renderPane();}catch(e){}",
        1,
    )
    print("setHsTab horses")
else:
    print("setHsTab horses ok")

if "TrailHorses.ensure" not in html.split("function renderHomestead")[1][:500] if "function renderHomestead" in html else True:
    html = html.replace(
        "try{if(window.TrailGear){TrailGear.ensure();if(hsTab==='gear')TrailGear.renderPane();TrailGear.renderHud();}}catch(e){}",
        "try{if(window.TrailGear){TrailGear.ensure();if(hsTab==='gear')TrailGear.renderPane();TrailGear.renderHud();}}catch(e){}\n"
        "  try{if(window.TrailHorses){TrailHorses.ensure();if(hsTab==='horses')TrailHorses.renderPane();}}catch(e){}",
        1,
    )
    print("renderHomestead horses")
else:
    print("renderHomestead horses maybe ok")

# Add horse TYPE (after zebra line)
HORSE_TYPE = (
    "  horse:{name:'Лошадь',low:'лошадь',acc:'лошадь',f:true,color:0x6a4020,belly:0xc4a078,muzzle:0x3a2818,legc:0x5a3820,"
    "len:1.95,bh:.9,bw:.58,legH:1.05,neck:.7,neckA:.45,head:[.58,.26,.22],ears:1.15,walk:1.08,run:7.4,pts:150,"
    "tail:'tuft',hoof:true,mane:'horse',wildMount:true},\n"
)
if "horse:{name:" not in html:
    html = html.replace(
        "  zebra:{name:'Зебра',low:'зебра',acc:'зебру',f:true,color:0xf2efe6,belly:0xf2efe6,muzzle:0x222222,legc:0xf2efe6,len:1.9,bh:.88,bw:.56,legH:1,neck:.62,neckA:.5,head:[.62,.28,.24],ears:1.2,walk:1.05,run:6.7,pts:120,stripes:true,tail:'tuft',hoof:true,mane:'zebra'},\n",
        "  zebra:{name:'Зебра',low:'зебра',acc:'зебру',f:true,color:0xf2efe6,belly:0xf2efe6,muzzle:0x222222,legc:0xf2efe6,len:1.9,bh:.88,bw:.56,legH:1,neck:.62,neckA:.5,head:[.62,.28,.24],ears:1.2,walk:1.05,run:6.7,pts:120,stripes:true,tail:'tuft',hoof:true,mane:'zebra'},\n"
        + HORSE_TYPE,
        1,
    )
    print("TYPES horse")
else:
    print("TYPES horse present")

# HP / HERD / TROPHY
if "horse:140" not in html and "horse:" not in html[html.find("const HP="):html.find("const HP=")+200]:
    html = html.replace(
        "const HP={deer:100,boar:120,wolf:90,bear:280,moose:230,impala:80,zebra:140,buffalo:320,lion:240};",
        "const HP={deer:100,boar:120,wolf:90,bear:280,moose:230,impala:80,zebra:140,horse:160,buffalo:320,lion:240};",
        1,
    )
    print("HP horse")
else:
    # try alternate
    if ",horse:" not in html[html.find("const HP="):html.find("const HP=")+180]:
        print("WARN HP")
    else:
        print("HP ok")

if "horse:.25" not in html:
    html = html.replace(
        "const HERD={deer:.22,impala:.3,zebra:.3,buffalo:.22,boar:.12,wolf:.22,moose:0,bear:0,lion:.08};",
        "const HERD={deer:.22,impala:.3,zebra:.3,horse:.35,buffalo:.22,boar:.12,wolf:.22,moose:0,bear:0,lion:.08};",
        1,
    )
    print("HERD horse")
else:
    print("HERD ok")

if "zebra:{w:[200,380]}" in html and "horse:{w:" not in html:
    html = html.replace(
        "zebra:{w:[200,380]}",
        "zebra:{w:[200,380]},horse:{w:[280,480]}",
        1,
    )
    print("TROPHY horse")

# Moontrail animal weights — include horse
old_an = "animals:{deer:.34,boar:.28,wolf:.22,moose:.16}"
new_an = "animals:{deer:.28,boar:.22,wolf:.18,moose:.12,horse:.20}"
if old_an in html:
    html = html.replace(old_an, new_an, 1)
    print("moontrail animals")
elif "horse:.20" in html:
    print("moontrail animals ok")
else:
    print("WARN moontrail animals")

# Mane for horse in makeAnimal — look for mane:'lion' / mane handling
# Usually mane:'zebra' already draws something; horse mane key may need a branch.
# Grep-friendly soft patch: if (T.mane==='horse') treat like zebra mane without stripes — optional
if "mane==='horse'" not in html and "T.mane==='lion'" in html:
    # find a simple insertion point near mane lion
    pass

# Inline module
BEGIN, END = "/* ---- TrailHorses ---- */", "/* ---- end TrailHorses ---- */"
block = BEGIN + "\n" + src + "\n" + END
if BEGIN in html and END in html:
    a = html.find(BEGIN)
    b = html.find(END) + len(END)
    html = html[:a] + block + html[b:]
    print("re-inlined horses")
else:
    marker = "/* ---- end TrailGear ---- */"
    if marker in html:
        html = html.replace(marker, marker + "\n" + block, 1)
    else:
        html = html.replace("/* ---- end Moontrail Living World ---- */", "/* ---- end Moontrail Living World ---- */\n" + block, 1)
    print("inlined horses")

# Controls + tick
HOOKS = r"""
/* ---- TrailHorses controls ---- */
(function(){
  function horseKeyDown(e){
    if(!window.TrailHorses)return;
    const tag=(e.target&&e.target.tagName||'').toLowerCase();
    if(tag==='input'||tag==='textarea')return;
    const k=TrailHorses._keys;
    if(e.code==='KeyW')k.w=true;
    if(e.code==='KeyA')k.a=true;
    if(e.code==='KeyS')k.s=true;
    if(e.code==='KeyD')k.d=true;
    if(e.code==='KeyL'){e.preventDefault();TrailHorses.throwLasso();return;}
    if(e.code==='KeyX'){if(TrailHorses.isRiding()){e.preventDefault();TrailHorses.dismount();}return;}
    if((e.code==='Space'||e.code==='KeyF')&&TrailHorses.isStruggling()){e.preventDefault();TrailHorses.tug();return;}
  }
  function horseKeyUp(e){
    if(!window.TrailHorses)return;
    const k=TrailHorses._keys;
    if(e.code==='KeyW')k.w=false;
    if(e.code==='KeyA')k.a=false;
    if(e.code==='KeyS')k.s=false;
    if(e.code==='KeyD')k.d=false;
  }
  window.addEventListener('keydown',horseKeyDown);
  window.addEventListener('keyup',horseKeyUp);
  if(!window.__horseTickHooked){
    window.__horseTickHooked=true;
    setInterval(function(){
      try{if(window.TrailHorses)TrailHorses.tick(0.2,{running:!!(typeof G!=='undefined'&&G&&G.running)});}catch(err){}
    },200);
    try{TrailHorses.ensure();}catch(e){}
  }
})();
/* ---- end TrailHorses controls ---- */
"""

if "/* ---- TrailHorses controls ---- */" in html:
    a = html.find("/* ---- TrailHorses controls ---- */")
    b = html.find("/* ---- end TrailHorses controls ---- */") + len("/* ---- end TrailHorses controls ---- */")
    html = html[:a] + HOOKS + html[b:]
    print("controls refreshed")
else:
    if "/* ---- end TrailGear controls ---- */" in html:
        html = html.replace("/* ---- end TrailGear controls ---- */", "/* ---- end TrailGear controls ---- */\n" + HOOKS, 1)
        print("controls after gear")
    else:
        html = html.replace("applyLang();ensureWeek();", HOOKS + "\napplyLang();ensureWeek();", 1)
        print("controls before applyLang")

# hitAnimal: do not score-kill horse as normal capture if using darts — still allow, but prefer lasso message
# Soft: when horse dies from dart, also grant to stable chance — skip, keep lasso primary

# HANDOFF
handoff = ROOT / "maps/moontrail/HANDOFF.md"
if handoff.exists():
    t = handoff.read_text(encoding="utf-8")
    if "TrailHorses" not in t:
        t += "\n\n## TrailHorses\n\n`horses.js` + `HORSES.md` — дикие лошади, лассо (ArcheAge), навыки животноводство/катание, езда WASD, труд усадьбы, мясо.\n"
        handoff.write_text(t, encoding="utf-8")
        print("HANDOFF")

INDEX.write_text(html, encoding="utf-8")
print("done", INDEX.stat().st_size)
