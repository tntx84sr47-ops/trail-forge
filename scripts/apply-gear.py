#!/usr/bin/env python3
"""Wire TrailGear into index.html: CSS, HUD, homestead tab, hooks, inline module."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
GEAR = ROOT / "maps/moontrail/gear.js"

html = INDEX.read_text(encoding="utf-8")
gear_src = GEAR.read_text(encoding="utf-8")

GEAR_CSS = r"""
/* === Trail Gear UX === */
#gearHud{position:fixed;left:calc(env(safe-area-inset-left,0px) + 12px);bottom:calc(env(safe-area-inset-bottom,0px) + 96px);z-index:6;width:min(180px,42vw);display:flex;flex-direction:column;gap:4px;pointer-events:none;font:600 10px Rubik,system-ui,sans-serif;color:#dce5cb;text-shadow:0 1px 2px #000}
#gearHud .gv{position:relative;height:12px;background:rgba(0,0,0,.45);border:1px solid rgba(220,229,203,.2);border-radius:4px;overflow:hidden}
#gearHud .gv span{position:absolute;left:4px;top:0;line-height:12px;z-index:1;font-size:9px;letter-spacing:.04em}
#gearHud .gv b{position:absolute;right:4px;top:0;line-height:12px;z-index:1;font-size:9px}
#gearHud .gv i{display:block;height:100%;width:0;transition:width .2s}
#gearHud .gv-armor{margin-top:2px;opacity:.85}
#gearHotbar{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 52px);transform:translateX(-50%);z-index:6;display:flex;gap:6px;pointer-events:auto}
#gearHotbar .gh-slot{width:54px;height:54px;border-radius:10px;border:1px solid rgba(232,197,106,.35);background:rgba(8,14,12,.78);color:#dce5cb;padding:4px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;cursor:pointer;position:relative;box-shadow:inset 0 0 0 2px var(--gc,transparent)}
#gearHotbar .gh-slot.on{border-color:#e8c56a;box-shadow:0 0 0 1px #e8c56a,inset 0 0 0 2px var(--gc,transparent)}
#gearHotbar .gh-slot em{position:absolute;top:3px;left:5px;font:700 10px Oswald,sans-serif;color:#e8c56a}
#gearHotbar .gh-slot span{font:600 9px Rubik,sans-serif;text-align:center;line-height:1.1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#gearOverlay{position:fixed;inset:0;z-index:40;background:rgba(4,8,6,.72);display:none;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(4px)}
#gearOverlay.show{display:flex}
#gearOverlay .gear-panel{width:min(920px,100%);max-height:min(88vh,820px);overflow:auto;background:linear-gradient(160deg,rgba(18,24,20,.96),rgba(8,12,10,.98));border:1px solid rgba(232,197,106,.35);border-radius:16px;padding:16px 18px}
#gearOverlay .gear-panel h3{margin:0 0 10px;font:700 22px Oswald,Impact,sans-serif;color:#f3e6c0}
.gear-grid{display:grid;grid-template-columns:1.1fr .9fr;gap:14px}
@media(max-width:720px){.gear-grid{grid-template-columns:1fr}}
.gear-doll{display:grid;grid-template-columns:1fr 1fr;gap:8px;position:relative;padding:12px;border-radius:14px;border:1px solid rgba(220,229,203,.16);background:rgba(0,0,0,.25)}
.doll-silhouette{position:absolute;left:50%;top:50%;width:70px;height:160px;transform:translate(-50%,-50%);border-radius:36px 36px 20px 20px;background:linear-gradient(180deg,rgba(212,160,112,.25),rgba(90,70,50,.2));pointer-events:none;border:1px dashed rgba(232,197,106,.2)}
.gear-slot{appearance:none;text-align:left;border:1px solid rgba(220,229,203,.2);background:rgba(0,0,0,.35);color:#dce5cb;border-radius:10px;padding:8px 10px;cursor:pointer;position:relative;overflow:hidden;min-height:54px;font:inherit}
.gear-slot.filled{border-color:rgba(232,197,106,.45);box-shadow:inset 3px 0 0 var(--gc,#e8c56a)}
.gear-slot .gs-name{display:block;font:600 10px Rubik,sans-serif;color:#9fb08e;text-transform:uppercase;letter-spacing:.05em}
.gear-slot .gs-item{display:block;font:700 13px Rubik,sans-serif;color:#f0ebe0;margin-top:2px}
.gear-slot .gs-bar{position:absolute;left:0;bottom:0;height:3px;background:linear-gradient(90deg,#2faf5a,#e8c56a)}
.gear-bag{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px}
.gear-bag-item{appearance:none;border:1px solid rgba(220,229,203,.18);background:rgba(0,0,0,.3);color:#dce5cb;border-radius:8px;padding:8px;text-align:left;cursor:pointer;font:600 12px Rubik,sans-serif;border-left:3px solid var(--gc,#888)}
.gear-bag-item:hover,.gear-slot:hover{border-color:#e8c56a}
.gear-mods{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.gear-mods b{width:100%;font:700 14px Oswald,sans-serif;color:#f3e6c0}
.gear-mods span{font:600 11px Rubik,sans-serif;padding:4px 8px;border-radius:999px;background:rgba(232,197,106,.12);border:1px solid rgba(232,197,106,.25);color:#e8c56a}
.gear-keys{font:500 12px Rubik,sans-serif;color:#9fb08e;line-height:1.5;margin-top:10px}
.gear-keys kbd{display:inline-block;padding:1px 6px;border-radius:4px;border:1px solid rgba(220,229,203,.3);background:rgba(0,0,0,.4);color:#f3e6c0;font:700 11px Oswald,sans-serif}
.gear-empty{color:#9fb08e;font:500 13px Rubik,sans-serif}
.gear-vitals-row{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:12px}
@media(max-width:700px){.gear-vitals-row{grid-template-columns:repeat(3,1fr)}}
.gear-craft-layout{display:grid;grid-template-columns:1fr 1.1fr;gap:14px}
@media(max-width:800px){.gear-craft-layout{grid-template-columns:1fr}}
.gear-worn-list{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px}
.gear-mannequin{width:100%;height:220px;border-radius:12px;border:1px solid rgba(220,229,203,.16);background:radial-gradient(ellipse at 50% 30%,rgba(60,80,70,.35),rgba(8,12,10,.9));overflow:hidden;margin-bottom:8px}
body.menu-open #gearHud,body.menu-open #gearHotbar{opacity:.25}
#homestead .gear-worn-list .gear-slot{width:100%}
"""

if "/* === Trail Gear UX === */" not in html:
    anchor = "/* === Trailstead UX === */"
    if anchor in html:
        html = html.replace(anchor, GEAR_CSS + "\n" + anchor, 1)
        print("CSS inserted")
    else:
        html = html.replace("</style>", GEAR_CSS + "\n</style>", 1)
        print("CSS appended before </style>")
else:
    print("CSS already present")

# HUD + overlay markup before </body>
HUD = """
<div id="gearHud" aria-hidden="true"></div>
<div id="gearHotbar" aria-label="hotbar"></div>
<div id="gearOverlay" aria-hidden="true">
  <div class="gear-panel">
    <h3 id="gearOverlayTitle">Снаряжение</h3>
    <div id="gearOverlayBody"></div>
    <button type="button" class="btn" id="gearOverlayClose" style="margin-top:12px">Tab · OK</button>
  </div>
</div>
"""

if 'id="gearHud"' not in html:
    html = html.replace("</body>", HUD + "\n</body>", 1)
    print("HUD markup inserted")
else:
    print("HUD markup present")

# Homestead tab
if 'data-hs-tab="gear"' not in html:
    html = html.replace(
        '<button type="button" class="hs-tab" data-hs-tab="discoveries">Открытия</button>\n    </div>',
        '<button type="button" class="hs-tab" data-hs-tab="discoveries">Открытия</button>\n'
        '      <button type="button" class="hs-tab" data-hs-tab="gear">Снаряжение</button>\n    </div>',
        1,
    )
    html = html.replace(
        """    <div class="hs-pane" id="hsPaneDiscoveries" hidden>
      <p class="sci-intro" id="discIntro"></p>
      <div class="disc-list" id="discList"></div>
    </div>
    <button class="btn back" data-go="menu" data-i18n="back">Назад</button>""",
        """    <div class="hs-pane" id="hsPaneDiscoveries" hidden>
      <p class="sci-intro" id="discIntro"></p>
      <div class="disc-list" id="discList"></div>
    </div>
    <div class="hs-pane" id="hsPaneGear" hidden></div>
    <button class="btn back" data-go="menu" data-i18n="back">Назад</button>""",
        1,
    )
    print("Homestead gear tab inserted")
else:
    print("Homestead gear tab present")

# Inline module
BEGIN = "/* ---- TrailGear ---- */"
END = "/* ---- end TrailGear ---- */"
block = BEGIN + "\n" + gear_src + "\n" + END
if BEGIN in html and END in html:
    a = html.find(BEGIN)
    b = html.find(END) + len(END)
    html = html[:a] + block + html[b:]
    print("TrailGear re-inlined")
else:
    # after living world or science
    marker = "/* ---- end Moontrail Living World ---- */"
    if marker in html:
        html = html.replace(marker, marker + "\n" + block, 1)
    else:
        html = html.replace("</script>\n</body>", block + "\n</script>\n</body>", 1)
    print("TrailGear inlined")

# Ensure bone/cloth on homestead inv blank via small patch near Trailstead if possible — handled in gear craft via inv keys

# Patch setHsTab map + labels
old_map = "const map={camp:'hsPaneCamp',science:'hsPaneScience',blueprints:'hsPaneBlueprints',discoveries:'hsPaneDiscoveries'};"
new_map = "const map={camp:'hsPaneCamp',science:'hsPaneScience',blueprints:'hsPaneBlueprints',discoveries:'hsPaneDiscoveries',gear:'hsPaneGear'};"
if old_map in html:
    html = html.replace(old_map, new_map, 1)
    print("hs tab map patched")
elif "gear:'hsPaneGear'" in html:
    print("hs tab map already has gear")
else:
    print("WARN: hs tab map not found")

old_labels = "const labels=ru?{camp:'Усадьба',science:'Наука',blueprints:'Чертежи',discoveries:'Открытия'}:{camp:'Homestead',science:'Science',blueprints:'Blueprints',discoveries:'Discoveries'};"
new_labels = "const labels=ru?{camp:'Усадьба',science:'Наука',blueprints:'Чертежи',discoveries:'Открытия',gear:'Снаряжение'}:{camp:'Homestead',science:'Science',blueprints:'Blueprints',discoveries:'Discoveries',gear:'Gear'};"
if old_labels in html:
    html = html.replace(old_labels, new_labels, 1)
    print("hs labels patched")
elif "gear:'Снаряжение'" in html:
    print("hs labels already have gear")
else:
    print("WARN: hs labels not found")

# renderHomestead calls gear pane
if "TrailGear.renderPane" not in html:
    # after setHsTab / when rendering homestead
    needle = "function renderHomestead(){"
    if needle in html:
        # find a good insert near end of renderHomestead science calls — add after function start a gear ensure
        html = html.replace(
            needle,
            needle + "\n  try{if(window.TrailGear){TrailGear.ensure();if(hsTab==='gear')TrailGear.renderPane();TrailGear.renderHud();}}catch(e){}\n",
            1,
        )
        print("renderHomestead gear hook")
    # also when switching tabs
    if "function setHsTab(tab){" in html and "TrailGear.renderPane()" not in html.split("function setHsTab")[1][:800]:
        html = html.replace(
            "Object.keys(map).forEach(k=>{const el=$('#'+map[k]);if(el)el.hidden=k!==hsTab;});",
            "Object.keys(map).forEach(k=>{const el=$('#'+map[k]);if(el)el.hidden=k!==hsTab;});\n  try{if(hsTab==='gear'&&window.TrailGear)TrailGear.renderPane();}catch(e){}",
            1,
        )
        print("setHsTab gear render")
else:
    print("renderHomestead gear already hooked")

# Charge damage hook
OLD_ATK = "if(isHardcore()){G.score=Math.max(0,G.score-80);feed(hcTaunt(),'riv');}else{G.score=Math.max(0,G.score-150);feed(t('f.attack',{a:anName(a.type)}),'bad');}G.kick+=.09;rifleKick=1.6;"
NEW_ATK = """if(window.TrailGear){const raw=isHardcore()?80:150;const r=TrailGear.applyChargeDamage(raw);G.score=Math.max(0,G.score-(r.scoreLoss||raw));feed(t('f.attack',{a:anName(a.type)})+(LANG==='ru'?' · броня −'+Math.round(r.soft||0)+'% · HP '+Math.round(r.hp):' · armor -'+Math.round(r.soft||0)+'% · HP '+Math.round(r.hp)),'bad');if(r.downed){feed(LANG==='ru'?'Нокдаун — раунд сорван':'Downed — round broken','bad');}}else if(isHardcore()){G.score=Math.max(0,G.score-80);feed(hcTaunt(),'riv');}else{G.score=Math.max(0,G.score-150);feed(t('f.attack',{a:anName(a.type)}),'bad');}G.kick+=.09;rifleKick=1.6;"""
if OLD_ATK in html:
    html = html.replace(OLD_ATK, NEW_ATK, 1)
    print("charge damage hooked")
elif "TrailGear.applyChargeDamage" in html:
    print("charge damage already hooked")
else:
    print("WARN: charge attack line not found")

# Key handlers + tick + sway mobility
HOOKS = r"""
/* ---- TrailGear controls ---- */
(function(){
  const GEAR_HB=6;
  function gearKey(e){
    if(!window.TrailGear)return;
    const tag=(e.target&&e.target.tagName||'').toLowerCase();
    if(tag==='input'||tag==='textarea')return;
    if(e.code==='Tab'){e.preventDefault();TrailGear.toggleInv();const t=$('#gearOverlayTitle');if(t)t.textContent=LANG==='ru'?'Снаряжение':'Gear';return;}
    if(e.code==='Digit1'||e.code==='Digit2'||e.code==='Digit3'||e.code==='Digit4'||e.code==='Digit5'||e.code==='Digit6'){
      const i=+e.code.replace('Digit','')-1;TrailGear.selectHotbar(i);return;
    }
    if(e.code==='KeyF'){TrailGear.useHotbar();return;}
    if(e.code==='KeyQ'){const g=TrailGear.ensure();TrailGear.selectHotbar((g.activeHotbar+GEAR_HB-1)%GEAR_HB);}
  }
  window.addEventListener('keydown',gearKey);
  const close=$('#gearOverlayClose');
  if(close)close.addEventListener('click',()=>TrailGear.toggleInv(false));
  const ov=$('#gearOverlay');
  if(ov)ov.addEventListener('click',e=>{if(e.target===ov)TrailGear.toggleInv(false);});
  if(!window.__gearUpdHooked){
    window.__gearUpdHooked=true;
    setInterval(function(){
      try{
        if(!window.TrailGear)return;
        TrailGear.ensure();
        const running=!!(typeof G!=='undefined'&&G&&G.running);
        const holding=!!(typeof G!=='undefined'&&G&&G.holding);
        let nearWater=false,coldZone=false;
        try{
          if(typeof M!=='undefined'&&M&&M.id==='moontrail'){
            coldZone=true;
            if(typeof MoontrailLiving!=='undefined'&&MoontrailLiving.summary){
              const s=MoontrailLiving.summary();
              nearWater=!!(s&&s.water>0);
            }
          }
        }catch(err){}
        TrailGear.tick(0.2,{running:running,holdingBreath:holding,nearWater:nearWater,coldZone:coldZone});
        try{
          const m=TrailGear.modifiers();
          if(typeof G!=='undefined'&&G&&running){G._gearMobility=m.mobility;G._gearCapture=m.captureBonus||0;}
        }catch(err){}
        const gh=document.getElementById('gearHud'), hb=document.getElementById('gearHotbar');
        if(gh)gh.style.display=running?'flex':'none';
        if(hb)hb.style.display=running?'flex':'none';
      }catch(err){}
    },200);
    try{TrailGear.ensure();TrailGear.renderHud();}catch(e){}
  }
})();
/* ---- end TrailGear controls ---- */
"""

if "/* ---- TrailGear controls ---- */" in html:
    a = html.find("/* ---- TrailGear controls ---- */")
    b = html.find("/* ---- end TrailGear controls ---- */")
    if b > a:
        b += len("/* ---- end TrailGear controls ---- */")
        html = html[:a] + HOOKS + html[b:]
        print("controls re-hooked")
    else:
        print("WARN: controls end marker missing")
else:
    # before closing of main script — look for applyLang();ensureWeek
    if "applyLang();ensureWeek();" in html:
        html = html.replace("applyLang();ensureWeek();", HOOKS + "\napplyLang();ensureWeek();", 1)
        print("controls hooked before applyLang")
    else:
        html = html.replace("</script>\n</body>", HOOKS + "\n</script>\n</body>", 1)
        print("controls hooked near end")

# Capture bonus from gloves/boots into hitAnimal if possible
if "G._gearCapture" not in html or html.count("G._gearCapture") < 2:
    # soft: patch hitAnimal scoring — find a capture success line
    pass

# Add bone to homestead RES if present
if "const RES = ['wood', 'stone', 'fiber', 'resin', 'scrap', 'bait', 'water', 'hide'];" in html:
    html = html.replace(
        "const RES = ['wood', 'stone', 'fiber', 'resin', 'scrap', 'bait', 'water', 'hide'];",
        "const RES = ['wood', 'stone', 'fiber', 'resin', 'scrap', 'bait', 'water', 'hide', 'bone', 'cloth'];",
        1,
    )
    html = html.replace(
        "inv: { wood: 0, stone: 0, fiber: 0, resin: 0, scrap: 0, bait: 0, water: 0, hide: 0 },",
        "inv: { wood: 0, stone: 0, fiber: 0, resin: 0, scrap: 0, bait: 0, water: 0, hide: 0, bone: 0, cloth: 0 },",
        1,
    )
    print("homestead RES extended with bone/cloth")
else:
    # maybe already or minified differently
    if "'bone', 'cloth'" in html or '"bone","cloth"' in html:
        print("bone/cloth already in RES")
    else:
        print("WARN: could not extend RES (check homestead inline)")

# Also patch maps/moontrail/homestead.js source for merge sync
hs = (ROOT / "maps/moontrail/homestead.js").read_text(encoding="utf-8")
if "bone" not in hs.split("const RES")[1][:200]:
    hs = hs.replace(
        "const RES = ['wood', 'stone', 'fiber', 'resin', 'scrap', 'bait', 'water', 'hide'];",
        "const RES = ['wood', 'stone', 'fiber', 'resin', 'scrap', 'bait', 'water', 'hide', 'bone', 'cloth'];",
        1,
    )
    hs = hs.replace(
        "inv: { wood: 0, stone: 0, fiber: 0, resin: 0, scrap: 0, bait: 0, water: 0, hide: 0 },",
        "inv: { wood: 0, stone: 0, fiber: 0, resin: 0, scrap: 0, bait: 0, water: 0, hide: 0, bone: 0, cloth: 0 },",
        1,
    )
    (ROOT / "maps/moontrail/homestead.js").write_text(hs, encoding="utf-8")
    print("homestead.js RES updated")

# HANDOFF mention
handoff = ROOT / "maps/moontrail/HANDOFF.md"
if handoff.exists():
    txt = handoff.read_text(encoding="utf-8")
    if "TrailGear" not in txt:
        txt += "\n\n## TrailGear (снаряжение / бой)\n\nИсточник: `gear.js`, дизайн: `GEAR_COMBAT.md`. Вкладка Усадьба → Снаряжение. Tab в раунде. Хуки: charge → `applyChargeDamage`, vitals tick, hotbar 1–6.\n"
        handoff.write_text(txt, encoding="utf-8")
        print("HANDOFF updated")

INDEX.write_text(html, encoding="utf-8")
print("Wrote", INDEX, "bytes", INDEX.stat().st_size)
