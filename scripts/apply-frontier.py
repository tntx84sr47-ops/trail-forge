#!/usr/bin/env python3
"""Wire TrailFrontier: labor, farms, trade packs, ward into index.html."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
SRC = ROOT / "maps/moontrail/frontier.js"

html = INDEX.read_text(encoding="utf-8")
src = SRC.read_text(encoding="utf-8")

CSS = r"""
/* === Trail Frontier UX === */
#frontierHud{position:fixed;right:calc(env(safe-area-inset-right,0px) + 12px);bottom:calc(env(safe-area-inset-bottom,0px) + 96px);z-index:6;width:min(170px,40vw);display:flex;flex-direction:column;gap:4px;pointer-events:none;font:600 10px Rubik,system-ui,sans-serif;color:#dce5cb;text-shadow:0 1px 2px #000}
#frontierHud .fv{position:relative;min-height:14px;padding:2px 6px;background:rgba(0,0,0,.45);border:1px solid rgba(232,197,106,.28);border-radius:6px;overflow:hidden}
#frontierHud .fv i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#c9a050,#e8c56a);opacity:.35}
#frontierHud .fv span{position:relative;z-index:1;margin-right:6px;opacity:.85}
#frontierHud .fv b{position:relative;z-index:1;float:right}
#frontierHud .fv.pack{border-color:rgba(120,180,220,.45);color:#b8d8f0}
#frontierHud .fv.ward{border-color:rgba(120,200,120,.4);color:#a8d8a0}
"""

if "/* === Trail Frontier UX === */" not in html:
    html = html.replace("/* === Trail Horses UX === */", CSS + "\n/* === Trail Horses UX === */", 1) if "/* === Trail Horses UX === */" in html else html.replace("</style>", CSS + "\n</style>", 1)
    print("CSS")
else:
    print("CSS present")

if 'id="frontierHud"' not in html:
    html = html.replace(
        '<div id="horseRideHUD" aria-hidden="true"></div>',
        '<div id="frontierHud" aria-hidden="true"></div>\n<div id="horseRideHUD" aria-hidden="true"></div>',
        1,
    )
    print("HUD")
else:
    print("HUD present")

if 'data-hs-tab="frontier"' not in html:
    html = html.replace(
        '<button type="button" class="hs-tab" data-hs-tab="horses">Лошади</button>\n    </div>',
        '<button type="button" class="hs-tab" data-hs-tab="horses">Лошади</button>\n'
        '      <button type="button" class="hs-tab" data-hs-tab="frontier">Рубеж</button>\n    </div>',
        1,
    )
    html = html.replace(
        '<div class="hs-pane" id="hsPaneHorses" hidden></div>',
        '<div class="hs-pane" id="hsPaneHorses" hidden></div>\n    <div class="hs-pane" id="hsPaneFrontier" hidden></div>',
        1,
    )
    print("tab")
else:
    print("tab present")

old_map = "const map={camp:'hsPaneCamp',science:'hsPaneScience',blueprints:'hsPaneBlueprints',discoveries:'hsPaneDiscoveries',gear:'hsPaneGear',horses:'hsPaneHorses'};"
new_map = "const map={camp:'hsPaneCamp',science:'hsPaneScience',blueprints:'hsPaneBlueprints',discoveries:'hsPaneDiscoveries',gear:'hsPaneGear',horses:'hsPaneHorses',frontier:'hsPaneFrontier'};"
if old_map in html:
    html = html.replace(old_map, new_map, 1)
    print("map")
elif "frontier:'hsPaneFrontier'" in html:
    print("map ok")
else:
    print("WARN map")

old_lab = "const labels=ru?{camp:'Усадьба',science:'Наука',blueprints:'Чертежи',discoveries:'Открытия',gear:'Снаряжение',horses:'Лошади'}:{camp:'Homestead',science:'Science',blueprints:'Blueprints',discoveries:'Discoveries',gear:'Gear',horses:'Horses'};"
new_lab = "const labels=ru?{camp:'Усадьба',science:'Наука',blueprints:'Чертежи',discoveries:'Открытия',gear:'Снаряжение',horses:'Лошади',frontier:'Рубеж'}:{camp:'Homestead',science:'Science',blueprints:'Blueprints',discoveries:'Discoveries',gear:'Gear',horses:'Horses',frontier:'Frontier'};"
if old_lab in html:
    html = html.replace(old_lab, new_lab, 1)
    print("labels")
elif "frontier:'Рубеж'" in html:
    print("labels ok")
else:
    print("WARN labels")

if "TrailFrontier.renderPane" not in html:
    html = html.replace(
        "try{if(hsTab==='horses'&&window.TrailHorses)TrailHorses.renderPane();}catch(e){}",
        "try{if(hsTab==='horses'&&window.TrailHorses)TrailHorses.renderPane();}catch(e){}\n"
        "  try{if(hsTab==='frontier'&&window.TrailFrontier)TrailFrontier.renderPane();}catch(e){}",
        1,
    )
    html = html.replace(
        "try{if(window.TrailHorses){TrailHorses.ensure();if(hsTab==='horses')TrailHorses.renderPane();}}catch(e){}",
        "try{if(window.TrailHorses){TrailHorses.ensure();if(hsTab==='horses')TrailHorses.renderPane();}}catch(e){}\n"
        "  try{if(window.TrailFrontier){TrailFrontier.ensure();if(hsTab==='frontier')TrailFrontier.renderPane();TrailFrontier.renderHud();}}catch(e){}",
        1,
    )
    print("render hooks")
else:
    print("render hooks present")

BEGIN, END = "/* ---- TrailFrontier ---- */", "/* ---- end TrailFrontier ---- */"
block = BEGIN + "\n" + src + "\n" + END
if BEGIN in html:
    a = html.find(BEGIN)
    b = html.find(END) + len(END)
    html = html[:a] + block + html[b:]
    print("re-inline")
else:
    html = html.replace("/* ---- end TrailHorses ---- */", "/* ---- end TrailHorses ---- */\n" + block, 1)
    print("inline")

HOOKS = r"""
/* ---- TrailFrontier controls ---- */
(function(){
  function frKey(e){
    if(!window.TrailFrontier)return;
    const tag=(e.target&&e.target.tagName||'').toLowerCase();
    if(tag==='input'||tag==='textarea')return;
    if(e.code==='KeyT'){
      // don't steal when typing; deliver pack
      if(TrailFrontier.carrying()){e.preventDefault();TrailFrontier.deliver({});}
    }
  }
  window.addEventListener('keydown',frKey);
  if(!window.__frontierTickHooked){
    window.__frontierTickHooked=true;
    setInterval(function(){
      try{
        if(!window.TrailFrontier)return;
        TrailFrontier.tick(0.2,{running:!!(typeof G!=='undefined'&&G&&G.running)});
        const fh=document.getElementById('frontierHud');
        if(fh){
          const running=!!(typeof G!=='undefined'&&G&&G.running);
          const onHs=!!(document.getElementById('homestead')&&!document.getElementById('homestead').hidden);
          fh.style.display=(running||onHs||TrailFrontier.carrying())?'flex':'none';
        }
      }catch(err){}
    },200);
    try{TrailFrontier.ensure();TrailFrontier.renderHud();}catch(e){}
  }
})();
/* ---- end TrailFrontier controls ---- */
"""

if "/* ---- TrailFrontier controls ---- */" in html:
    a = html.find("/* ---- TrailFrontier controls ---- */")
    b = html.find("/* ---- end TrailFrontier controls ---- */") + len("/* ---- end TrailFrontier controls ---- */")
    html = html[:a] + HOOKS + html[b:]
    print("controls refresh")
else:
    html = html.replace("/* ---- end TrailHorses controls ---- */", "/* ---- end TrailHorses controls ---- */\n" + HOOKS, 1)
    print("controls")

# Hook horse labor to spend a bit of frontier labor
if "TrailFrontier.spendLabor(2" not in html:
    # soft: in horses tickLabor after haul
    pass

handoff = ROOT / "maps/moontrail/HANDOFF.md"
if handoff.exists():
    t = handoff.read_text(encoding="utf-8")
    if "TrailFrontier" not in t:
        t += "\n\n## TrailFrontier (ArcheAge × Rust)\n\n`frontier.js` + `FRONTIER.md` — LT / грядки / тюки / оберег. Вкладка **Рубеж**. Клавиша `T` — доставка.\n"
        handoff.write_text(t, encoding="utf-8")
        print("HANDOFF")

INDEX.write_text(html, encoding="utf-8")
print("done", INDEX.stat().st_size)
