#!/usr/bin/env python3
"""Inline Moontrail Living World + hooks + keeper UI + native panel."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
SRC = ROOT / "maps/moontrail/living-world.js"

html = INDEX.read_text(encoding="utf-8")
src = SRC.read_text(encoding="utf-8")

# --- 1. Inline module ---
if "root.MoontrailLiving" not in html:
    marker = "/* ---- end Moontrail modules ---- */"
    if marker not in html:
        raise SystemExit("moontrail modules marker missing")
    block = "/* ---- Moontrail Living World ---- */\n" + src + "\n/* ---- end Moontrail Living World ---- */\n"
    html = html.replace(marker, block + marker, 1)
    print("living-world inlined")
else:
    # replace existing
    a = html.find("/* ---- Moontrail Living World ---- */")
    b = html.find("/* ---- end Moontrail Living World ---- */")
    if a >= 0 and b >= 0:
        b += len("/* ---- end Moontrail Living World ---- */")
        html = html[:a] + "/* ---- Moontrail Living World ---- */\n" + src + "\n/* ---- end Moontrail Living World ---- */" + html[b:]
        print("living-world replaced")
    else:
        print("MoontrailLiving present without markers — skip inline")

# --- 2. Fix buildMapNpcs clearing moontrail ---
old_clear_call = """function buildMapNpcs(world,rng,SH){
  clearMapLife();
  const styles=(M&&M.id==='moontrail')?["""
new_clear_call = """function buildMapNpcs(world,rng,SH){
  mapNpcs.forEach(n=>{if(n.g&&n.g.parent)n.g.parent.remove(n.g);});mapNpcs=[];
  // do not clear MoontrailLife / Trailstead / Living — only yard walkers
  if(M&&M.id==='moontrail'&&window.MoontrailLiving){
    // living natives replace decorative moontrail walkers
    return;
  }
  const styles=(M&&M.id==='moontrail')?["""
if "living natives replace" not in html:
    if old_clear_call not in html:
        raise SystemExit("buildMapNpcs start missing")
    html = html.replace(old_clear_call, new_clear_call, 1)
    print("buildMapNpcs fixed")
else:
    print("buildMapNpcs already fixed")

# clearMapLife should also clear living
if "MoontrailLiving.clear" not in html:
    old = "  if(window.Trailstead)try{Trailstead.clearCamp();}catch(e){}\n}"
    # only the clearMapLife one — first occurrence after clearMapLife
    idx = html.find("function clearMapLife()")
    if idx < 0:
        raise SystemExit("clearMapLife missing")
    chunk = html[idx:idx+500]
    if "MoontrailLiving" not in chunk:
        html = html[:idx] + chunk.replace(
            "  if(window.Trailstead)try{Trailstead.clearCamp();}catch(e){}\n}",
            "  if(window.Trailstead)try{Trailstead.clearCamp();}catch(e){}\n  if(window.MoontrailLiving)try{MoontrailLiving.clear();}catch(e){}\n}",
            1,
        ) + html[idx+500:]
        print("clearMapLife hooks Living")
    else:
        print("clearMapLife already has Living")
else:
    print("Living clear ok")

# --- 3. buildWorld hook ---
old_bw = """      try{if(window.MoontrailLife)MoontrailLife.buildMoontrailLife(world,rng,SH);}catch(e){reportErr('Moontrail',e);}
      try{if(window.Trailstead){Trailstead.ensure();Trailstead.rebuildCamp();}}catch(e){reportErr('Усадьба',e);}
      try{buildMapNpcs(world,rng,SH);}catch(e){reportErr('NPC',e);}"""
new_bw = """      try{if(window.MoontrailLife)MoontrailLife.buildMoontrailLife(world,rng,SH);}catch(e){reportErr('Moontrail',e);}
      try{if(window.Trailstead){Trailstead.ensure();Trailstead.rebuildCamp();}}catch(e){reportErr('Усадьба',e);}
      try{if(window.MoontrailLiving)MoontrailLiving.build(world);}catch(e){reportErr('Living',e);}
      try{buildMapNpcs(world,rng,SH);}catch(e){reportErr('NPC',e);}"""
if "MoontrailLiving.build" not in html:
    if old_bw not in html:
        raise SystemExit("buildWorld moontrail block missing")
    html = html.replace(old_bw, new_bw, 1)
    print("buildWorld hooked")
else:
    print("buildWorld ok")

# --- 4. loop upd ---
if "MoontrailLiving.upd" not in html:
    old = "  if(window.MoontrailLife)try{MoontrailLife.updMoontrailLife(1/60);}catch(e){}\n  if(window.Trailstead)try{Trailstead.upd(1/60);}catch(e){}"
    new = "  if(window.MoontrailLife)try{MoontrailLife.updMoontrailLife(1/60);}catch(e){}\n  if(window.MoontrailLiving)try{MoontrailLiving.upd(1/60);}catch(e){}\n  if(window.Trailstead)try{Trailstead.upd(1/60);}catch(e){}"
    # also in main loop outside mmoTick
    if old in html:
        html = html.replace(old, new, 1)
        print("mmoTick living upd")
    old2 = "  try{updMapNpcs(dt);updMapBirds(dt);"
    new2 = "  try{if(window.MoontrailLiving)MoontrailLiving.upd(dt);}catch(e){}\n  try{updMapNpcs(dt);updMapBirds(dt);"
    if "MoontrailLiving.upd(dt)" not in html:
        if old2 not in html:
            raise SystemExit("main loop npc upd missing")
        html = html.replace(old2, new2, 1)
        print("main loop living upd")
    else:
        print("main loop ok")
else:
    print("upd hooks present")

# --- 5. KeyG gather aqua + event ---
old_g = """else if(e.code==='KeyG'&&G.running&&M&&M.id==='moontrail'&&window.Trailstead){const r=Trailstead.tryHarvestNode();if(r){hsToast((LANG==='ru'?'Добыча':'Gather')+'');mmoLog((LANG==='ru'?'Добыча ресурсов':'Resource gather'),'loot');}}"""
new_g = """else if(e.code==='KeyG'&&G.running&&M&&M.id==='moontrail'){let done=false;if(window.MoontrailLiving){const ev=MoontrailLiving.claimEvent();if(ev&&ev.ok){hsToast((LANG==='ru'?'Событие: ':'Event: ')+ev.name+' · '+Object.keys(ev.got).map(k=>k+'+'+ev.got[k]).join(' '));mmoLog(ev.name,'loot');done=true;}else{const a=MoontrailLiving.tryGatherAqua();if(a){hsToast((LANG==='ru'?'Вода: ':'Water: ')+a.res+'+'+a.amt);mmoLog(a.res,'loot');done=true;}}}if(!done&&window.Trailstead){const r=Trailstead.tryHarvestNode();if(r){hsToast((LANG==='ru'?'Добыча':'Gather')+'');mmoLog((LANG==='ru'?'Добыча ресурсов':'Resource gather'),'loot');}try{if(window.TrailScience)TrailScience.onGather();}catch(err){}}}"""
if "tryGatherAqua" not in html:
    if old_g not in html:
        # softer search
        if "KeyG'&&G.running&&M&&M.id==='moontrail'" in html:
            import re
            html2, n = re.subn(
                r"else if\(e\.code==='KeyG'&&G\.running&&M&&M\.id==='moontrail'[^;]+;\}",
                new_g.replace("else if", "else if", 1),
                html,
                count=1,
            )
            if n:
                html = html2
                print("KeyG replaced via regex")
            else:
                raise SystemExit("KeyG regex failed")
        else:
            raise SystemExit("KeyG missing")
    else:
        html = html.replace(old_g, new_g, 1)
        print("KeyG hooked")
else:
    print("KeyG ok")

# --- 6. Extend Trailstead RES for aquatic ---
if "'fish'" not in html.split("const RES = [")[1][:200]:
    html = html.replace(
        "const RES = ['wood', 'stone', 'fiber', 'resin', 'scrap', 'bait', 'water', 'hide'];",
        "const RES = ['wood', 'stone', 'fiber', 'resin', 'scrap', 'bait', 'water', 'hide', 'fish', 'clay', 'shell'];",
        1,
    )
    html = html.replace(
        "inv: { wood: 0, stone: 0, fiber: 0, resin: 0, scrap: 0, bait: 0, water: 0, hide: 0 },",
        "inv: { wood: 0, stone: 0, fiber: 0, resin: 0, scrap: 0, bait: 0, water: 0, hide: 0, fish: 0, clay: 0, shell: 0 },",
        1,
    )
    print("RES extended")
else:
    print("RES ok")

# --- 7. HTML: native interact bar + keeper panel bits ---
if 'id="nativeBar"' not in html:
    html = html.replace(
        '<div id="hsToast" hidden></div>',
        '<div id="hsToast" hidden></div>\n'
        '<div id="nativeBar" hidden></div>\n'
        '<div id="eventBanner" hidden></div>',
        1,
    )
    print("nativeBar html")
else:
    print("nativeBar exists")

CSS = """
#nativeBar{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 88px);transform:translateX(-50%);z-index:6;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:min(96vw,520px);background:rgba(8,14,12,.88);border:1px solid rgba(232,197,106,.45);border-radius:14px;padding:10px 12px;color:#f3efe4;font:600 13px Rubik,system-ui,sans-serif}
#nativeBar[hidden]{display:none}
#nativeBar .nb-title{width:100%;text-align:center;font:700 14px Oswald,Impact,sans-serif;color:#e8c56a;margin:0 0 4px}
#nativeBar .btn{min-width:100px}
#eventBanner{position:fixed;top:calc(env(safe-area-inset-top,0px) + 56px);left:50%;transform:translateX(-50%);z-index:6;background:linear-gradient(90deg,rgba(40,28,12,.92),rgba(12,22,30,.9));border:1px solid rgba(232,197,106,.5);color:#f3e6c0;padding:8px 14px;border-radius:10px;font:700 13px Oswald,sans-serif;pointer-events:none}
#eventBanner[hidden]{display:none}
#keeperBox{margin-top:14px;padding:12px;border-radius:12px;border:1px solid rgba(232,197,106,.35);background:rgba(0,0,0,.25)}
#keeperBox h3{margin:0 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0}
#keeperBox label{display:flex;align-items:center;gap:8px;margin:6px 0;font:500 13px Rubik,sans-serif;color:#dce5cb}
#keeperBox input[type=number]{width:72px;background:rgba(0,0,0,.35);border:1px solid rgba(220,229,203,.25);color:#f3efe4;border-radius:8px;padding:4px 6px}
"""
if "#nativeBar{" not in html:
    html = html.replace("#hsToast.show{opacity:1}", "#hsToast.show{opacity:1}\n" + CSS, 1)
    print("living CSS")
else:
    print("CSS ok")

# Keeper box in settings
if 'id="keeperBox"' not in html:
    html = html.replace(
        '<p class="flabel" data-i18n="set.credits"></p>',
        '<div id="keeperBox"></div>\n    <p class="flabel" data-i18n="set.credits"></p>',
        1,
    )
    print("keeperBox html")

# --- 8. JS UI helpers before Trailstead UI ---
UI_JS = r'''
/* ---------- Moontrail Living UI (natives + keeper + events) ---------- */
function renderKeeperBox(){
  const box=$('#keeperBox');if(!box||!window.MoontrailLiving)return;
  const ru=LANG==='ru';
  const k=MoontrailLiving.keeperEnsure();
  box.innerHTML='<h3>'+(ru?'Хранитель заповедника':'Preserve Keeper')+'</h3>'
    +'<p class="sci-intro" style="margin:0 0 8px">'+(ru?'Настройки только для владельца сейва: события, дроп, туземцы.':'Owner-only: events, drops, natives.')+'</p>'
    +'<label><input type="checkbox" id="kEv" '+(k.eventsEnabled?'checked':'')+'> '+(ru?'События мира':'World events')+'</label>'
    +'<label><input type="checkbox" id="kNv" '+(k.nativesEnabled?'checked':'')+'> '+(ru?'Туземцы и деревни':'Natives & villages')+'</label>'
    +'<label>'+(ru?'Интервал событий (сек)':'Event interval (sec)')+' <input type="number" id="kInt" min="20" max="600" value="'+(k.eventIntervalSec|0)+'"></label>'
    +'<label>'+(ru?'Рейтинг дропа 1–5':'Drop rating 1–5')+' <input type="number" id="kRate" min="1" max="5" value="'+(k.dropRating|0)+'"></label>'
    +'<label>'+(ru?'Найм (сек)':'Hire (sec)')+' <input type="number" id="kHire" min="10" max="300" value="'+(k.hireDurationSec|0)+'"></label>'
    +'<div class="nrow" style="gap:8px;margin-top:8px;flex-wrap:wrap">'
    +Object.keys(k.enabledEvents||{}).map(id=>'<label style="margin:0"><input type="checkbox" data-kev="'+id+'" '+(k.enabledEvents[id]?'checked':'')+'> '+id+'</label>').join('')
    +'</div>'
    +'<button class="btn" id="kSave" type="button" style="margin-top:10px">'+(ru?'Сохранить':'Save')+'</button>'
    +'<button class="btn" id="kForce" type="button" style="margin-top:10px">'+(ru?'Форс. событие':'Force event')+'</button>';
  $('#kSave').onclick=()=>{
    k.eventsEnabled=$('#kEv').checked;k.nativesEnabled=$('#kNv').checked;
    k.eventIntervalSec=+$('#kInt').value||75;k.dropRating=Math.max(1,Math.min(5,+$('#kRate').value||2));
    k.hireDurationSec=+$('#kHire').value||50;
    box.querySelectorAll('[data-kev]').forEach(el=>{k.enabledEvents[el.dataset.kev]=el.checked;});
    if(typeof persist==='function')persist();
    hsToast(ru?'Хранитель сохранён':'Keeper saved');
  };
  $('#kForce').onclick=()=>{
    if(!(M&&M.id==='moontrail')){hsToast(ru?'Нужен Лунный след':'Need Moontrail');return;}
    const ev=MoontrailLiving.forceEvent();
    hsToast(ev?(ru?'Событие: ':'Event: ')+ev.name:(ru?'Нет':'None'));
  };
}
function updNativeBar(){
  const bar=$('#nativeBar');const ban=$('#eventBanner');
  if(!bar)return;
  if(!G.running||!M||M.id!=='moontrail'||!window.MoontrailLiving){bar.hidden=true;if(ban)ban.hidden=true;return;}
  const sum=MoontrailLiving.summary();
  if(ban){
    if(sum.event){ban.hidden=false;ban.textContent=(LANG==='ru'?'Событие':'Event')+': '+sum.event.name+' · R'+sum.event.rating+' · G';}
    else ban.hidden=true;
  }
  const p=sum.prompt;
  if(!p){bar.hidden=true;return;}
  bar.hidden=false;
  const ru=LANG==='ru';
  bar.innerHTML='<div class="nb-title">'+(p.village||'')+' · '+(p.hostile?(ru?'враждебны':'hostile'):p.state)+' · T'+(p.tier|0)+'</div>'
    +'<button class="btn" id="nbTrade">'+(ru?'Торговать':'Trade')+'</button>'
    +'<button class="btn" id="nbHire">'+(ru?'Нанять':'Hire')+'</button>'
    +'<button class="btn" id="nbRaid">'+(ru?'Силой':'Raid')+'</button>';
  $('#nbTrade').onclick=()=>{const r=MoontrailLiving.tryInteract('trade');if(!r.ok){hsToast(ru?(r.reason==='need'?'Нужен scrap/fish/bait':r.reason==='hostile'?'Враждебны':'Нельзя'):'Cannot');return;}hsToast(ru?'Обмен':'Trade');};
  $('#nbHire').onclick=()=>{const r=MoontrailLiving.tryInteract('hire');if(!r.ok){hsToast(ru?(r.reason==='need'?'Нужны ресурсы деревни':'Нельзя'):'Cannot');return;}hsToast((ru?'Нанят на ':'Hired ')+r.sec+'s');};
  $('#nbRaid').onclick=()=>{const r=MoontrailLiving.tryInteract('raid');if(!r.ok){hsToast(ru?'Нельзя':'Cannot');return;}hsToast(ru?'Ограблено':'Raided');};
}
const _prevRenderSettings=typeof renderSettings==='function'?renderSettings:null;
// patch showScreen to refresh keeper / hide bars
'''

if "renderKeeperBox" not in html:
    # insert before Trailstead UI or after hsToast function
    marker = "function hsToast(msg){"
    if marker in html:
        # insert AFTER hsToast block — find Trailstead UI marker
        m2 = "/* ---------- Trailstead UI"
        if m2 in html:
            html = html.replace(m2, UI_JS + m2, 1)
            print("Living UI inserted")
        else:
            raise SystemExit("Trailstead UI marker missing")
    else:
        raise SystemExit("hsToast missing")
else:
    print("Living UI exists")

# Hook renderSettings / showScreen
if "renderKeeperBox()" not in html.split("function showScreen")[1][:800] if "function showScreen" in html else "":
    # find showScreen and add calls
    import re
    # After showScreen sets screen, if settings call renderKeeperBox
    if "renderKeeperBox()" not in html:
        # add to applyLang end or showScreen
        pass

# Patch showScreen
ss = html.find("function showScreen(")
if ss >= 0 and "renderKeeperBox()" not in html[ss:ss+1200]:
    # look for typical pattern showScreen body ending - inject after screen shown
    # Find: if(id==='settings')
    if "id==='settings'" in html[ss:ss+2000]:
        html = html.replace(
            "if(id==='settings')",
            "if(id==='settings'){try{renderKeeperBox();}catch(e){}",
            1,
        )
        # fix brace - might break. Better unique replace
        print("WARN settings inject may need check")
    # safer: append to existing settings render
    pass

# Find renderSettings or settings open via showScreen('settings')
# Simpler: call renderKeeperBox from applyLang and when opening settings via data-go
if "renderKeeperBox()" not in html:
    html = html.replace(
        "applyLang();ensureWeek();",
        "applyLang();try{renderKeeperBox();}catch(e){}ensureWeek();",
        1,
    )
    print("keeper on boot")

# updNativeBar in mmoTick
if "updNativeBar()" not in html:
    html = html.replace(
        "if(window.Trailstead)try{Trailstead.upd(1/60);}catch(e){}",
        "if(window.Trailstead)try{Trailstead.upd(1/60);}catch(e){}\n  try{updNativeBar();}catch(e){}",
        1,
    )
    print("updNativeBar in mmoTick")

# Fix settings inject if broken
# Search for broken pattern
if "if(id==='settings'){try{renderKeeperBox();}catch(e){}" in html:
    # need to close brace properly - read context
    i = html.find("if(id==='settings'){try{renderKeeperBox();}catch(e){}")
    print("settings context:", repr(html[i:i+120]))
    # If original was if(id==='settings') something without brace, we broke it
    # Revert to safer form
    html = html.replace(
        "if(id==='settings'){try{renderKeeperBox();}catch(e){}",
        "if(id==='settings')try{renderKeeperBox();}catch(e){}\nif(id==='settings'",
        1,
    )
    print("settings inject normalized")

# Also when showScreen homestead etc - hide native bar via mmoTick already

# Homestead inv labels for new res
html = html.replace(
    "const resLab=ru?{wood:'Дерево',stone:'Камень',fiber:'Волокно',resin:'Смола',scrap:'Металл',bait:'Приманка',water:'Вода',hide:'Шкура'}:{wood:'Wood',stone:'Stone',fiber:'Fiber',resin:'Resin',scrap:'Scrap',bait:'Bait',water:'Water',hide:'Hide'};",
    "const resLab=ru?{wood:'Дерево',stone:'Камень',fiber:'Волокно',resin:'Смола',scrap:'Металл',bait:'Приманка',water:'Вода',hide:'Шкура',fish:'Рыба',clay:'Глина',shell:'Ракушка'}:{wood:'Wood',stone:'Stone',fiber:'Fiber',resin:'Resin',scrap:'Scrap',bait:'Bait',water:'Water',hide:'Hide',fish:'Fish',clay:'Clay',shell:'Shell'};",
    1,
)

INDEX.write_text(html, encoding="utf-8")
print("Wrote", INDEX.stat().st_size)
