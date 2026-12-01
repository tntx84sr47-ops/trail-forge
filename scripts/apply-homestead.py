#!/usr/bin/env python3
"""Wire Trailstead (Rust-like family homestead) into Wild Trail + Moontrail."""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"
HS = ROOT / "maps" / "moontrail" / "homestead.js"


def must(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"FAIL {label}:\n{old[:220]}")
    return text.replace(old, new, 1)


def main() -> None:
    text = HTML.read_text("utf-8")
    if "Trailstead wired" in text and "id=\"homestead\"" in text:
        # refresh JS module body
        pass
    else:
        pass

    hs_js = HS.read_text("utf-8")

    # --- inject / refresh module after Moontrail ---
    marker_end = "/* ---- end Moontrail modules ---- */"
    if "/* ---- Trailstead homestead ---- */" in text:
        a = text.find("/* ---- Trailstead homestead ---- */")
        b = text.find("/* ---- end Trailstead ---- */")
        if a < 0 or b < 0:
            raise SystemExit("broken Trailstead markers")
        b += len("/* ---- end Trailstead ---- */")
        text = text[:a] + "/* ---- Trailstead homestead ---- */\n" + hs_js + "\n/* ---- end Trailstead ---- */" + text[b:]
    else:
        text = must(
            text,
            marker_end,
            marker_end + "\n/* ---- Trailstead homestead ---- */\n" + hs_js + "\n/* ---- end Trailstead ---- */",
            "inject_hs",
        )

    # --- CSS ---
    if "/* === Trailstead UX === */" not in text:
        css = r"""
/* === Trailstead UX === */
#homestead .hs-grid{display:grid;gap:12px;max-width:560px}
#homestead .hs-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
#homestead .hs-stat{background:rgba(0,0,0,.28);border:1px solid rgba(232,197,106,.28);border-radius:10px;padding:8px;text-align:center}
#homestead .hs-stat b{display:block;font:700 18px Oswald,Impact,sans-serif;color:#e8c56a}
#homestead .hs-stat span{font-size:11px;color:#c8d0c0}
#homestead .hs-inv{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
#homestead .hs-res{background:rgba(255,255,255,.05);border-radius:8px;padding:8px;font-size:13px}
#homestead .hs-res em{float:right;font-style:normal;color:#e8c56a;font-weight:700}
#homestead .plots{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#homestead .plot{border:1px solid rgba(220,229,203,.22);border-radius:12px;padding:12px;background:rgba(0,0,0,.22);text-align:left;cursor:pointer;color:inherit;font:inherit}
#homestead .plot:hover{border-color:#e8c56a}
#homestead .plot.on{border-color:#ff8a3a;box-shadow:0 0 0 1px #ff8a3a}
#homestead .plot small{display:block;color:#9fb08e;margin-top:4px}
#homestead .craft-list{display:flex;flex-direction:column;gap:8px}
#homestead .craft{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:10px;border-radius:10px;background:rgba(0,0,0,.25);border:1px solid rgba(220,229,203,.15)}
#homestead .craft p{margin:0;font-size:13px;color:#c8d0c0}
#homestead .hs-banner{border:1px solid rgba(232,197,106,.4);border-radius:14px;padding:14px;background:linear-gradient(135deg,rgba(40,28,12,.7),rgba(12,22,18,.85));margin-bottom:12px}
#homestead .hs-banner h3{margin:0 0 6px;font:700 22px Oswald,Impact,sans-serif;color:#f3e6c0}
.family-actions{grid-template-columns:1fr 1fr 1fr}
@media(max-width:520px){.family-actions{grid-template-columns:1fr}#homestead .hs-stats,#homestead .hs-inv,#homestead .plots{grid-template-columns:1fr 1fr}}
#hsToast{position:fixed;left:50%;bottom:18%;transform:translateX(-50%);z-index:8;background:rgba(8,14,12,.88);border:1px solid rgba(232,197,106,.45);color:#f3efe4;padding:10px 16px;border-radius:10px;font:600 14px Rubik,system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .3s}
#hsToast.show{opacity:1}
"""
        text = must(text, "/* === Moontrail map UX === */", css + "\n/* === Moontrail map UX === */", "css")

    # --- HTML toast + screen ---
    if 'id="hsToast"' not in text:
        text = must(
            text,
            '<div id="mtCompass" hidden>',
            '<div id="hsToast" hidden></div>\n<div id="mtCompass" hidden>',
            "hs_toast",
        )

    if 'id="homestead"' not in text:
        screen = r"""
<section class="screen" id="homestead" hidden>
  <div class="panel">
    <h2 id="hsTitle">Усадьба</h2>
    <div class="hs-banner" id="hsBanner"></div>
    <div class="hs-grid">
      <div id="hsClaimBlock"></div>
      <div id="hsSkills" class="hs-stats"></div>
      <h3 id="hsInvTitle">Ресурсы</h3>
      <div id="hsInv" class="hs-inv"></div>
      <h3 id="hsCraftTitle">Крафт</h3>
      <div id="hsCraft" class="craft-list"></div>
      <div class="nrow" style="gap:8px;flex-wrap:wrap;margin-top:8px">
        <button class="btn" id="hsGather" type="button">Собрать у участка</button>
        <button class="btn" id="hsStashIn" type="button">В склад</button>
        <button class="btn" id="hsStashOut" type="button">Со склада</button>
        <button class="btn" id="hsWipe" type="button">С нуля</button>
      </div>
    </div>
    <button class="btn back" data-go="menu" data-i18n="back">Назад</button>
  </div>
</section>
"""
        # insert before settings or after album
        if 'id="album"' in text:
            # after album section closing - find pets or settings
            anchor = '<section class="screen" id="settings"'
            if anchor not in text:
                anchor = '<section class="screen" id="help"'
            text = must(text, anchor, screen + "\n" + anchor, "screen")
        else:
            raise SystemExit("no settings/album anchor")

    # --- menu button ---
    if 'id="bHomestead"' not in text:
        text = must(
            text,
            '<button class="btn fam-btn pets" id="bPets"',
            '<button class="btn fam-btn" id="bHomestead" type="button"><span data-i18n="menu.homestead">Усадьба</span><small data-i18n="menu.homestead.hint">Как в Rust · с нуля</small></button>\n'
            '      <button class="btn fam-btn pets" id="bPets"',
            "menu_btn",
        )

    # --- save default ---
    if "homestead:null" not in text.split("let save=")[1][:500]:
        text = must(
            text,
            "album:null,pets:{",
            "album:null,homestead:null,pets:{",
            "save_field",
        )

    # --- i18n RU/EN (minimal; ES/TR fallback to EN via missing keys) ---
    if "'menu.homestead'" not in text:
        text = must(
            text,
            "'menu.pets':'Питомцы','menu.pets.hint':'Во дворе на карте',",
            "'menu.homestead':'Усадьба','menu.homestead.hint':'С нуля · участок · крафт',"
            "'menu.pets':'Питомцы','menu.pets.hint':'Во дворе на карте',",
            "i18n_ru",
        )
        text = must(
            text,
            "'menu.pets':'Pets','menu.pets.hint':'On the yard map',",
            "'menu.homestead':'Homestead','menu.homestead.hint':'From zero · claim · craft',"
            "'menu.pets':'Pets','menu.pets.hint':'On the yard map',",
            "i18n_en",
        )

    # --- ensureTrailstead on load ---
    if "ensureTrailsteadSave" not in text:
        text = must(
            text,
            "function persist(){save.ts=Date.now();",
            "function ensureTrailsteadSave(){if(window.Trailstead)Trailstead.ensure();}\n"
            "function persist(){ensureTrailsteadSave();save.ts=Date.now();",
            "ensure_save",
        )

    # --- showScreen hook ---
    if "if(id==='homestead')renderHomestead();" not in text:
        text = must(
            text,
            "if(id==='maps')renderMaps();",
            "if(id==='maps')renderMaps();\n  if(id==='homestead')renderHomestead();",
            "show_hs",
        )

    # --- click handler ---
    if "bHomestead" not in text[text.find("$('#bMaps'") : text.find("$('#bMaps'") + 800]:
        # add near bPets listener
        if "$('#bHomestead')" not in text:
            if "$('#bPets').addEventListener" in text:
                text = must(
                    text,
                    "$('#bPets').addEventListener",
                    "$('#bHomestead').addEventListener('click',()=>{if(save.map!=='moontrail'){save.map='moontrail';persist();}showScreen('homestead');});\n$('#bPets').addEventListener",
                    "click_hs",
                )
            else:
                text = must(
                    text,
                    "$('#bMaps').addEventListener('click',()=>showScreen('maps'));",
                    "$('#bMaps').addEventListener('click',()=>showScreen('maps'));\n"
                    "$('#bHomestead').addEventListener('click',()=>{if(save.map!=='moontrail'){save.map='moontrail';persist();}showScreen('homestead');});",
                    "click_hs2",
                )

    # --- UI + hooks functions before renderMaps ---
    if "function renderHomestead()" not in text:
        ui = r"""
/* ---------- Trailstead UI (Rust-like family homestead) ---------- */
function hsToast(msg){
  const el=$('#hsToast');if(!el)return;
  el.textContent=msg;el.hidden=false;el.classList.add('show');
  setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{el.hidden=true;},300);},2200);
}
function renderHomestead(){
  if(!window.Trailstead)return;
  Trailstead.ensure();
  const ru=LANG==='ru';
  const s=Trailstead.summary();
  $('#hsTitle').textContent=ru?'Усадьба следа':'Trailstead';
  const ban=$('#hsBanner');
  if(!s.claimed){
    ban.innerHTML='<h3>'+(ru?'Начни с нуля':'Start from nothing')+'</h3><p>'+(ru?'Как в Rust: выбери участок на Лунном следе, добывай ресурсы, строй лагерь, качай себя и питомцев. Семья делит склад.':'Like Rust: claim a Moontrail plot, gather, build, level yourself and pets. Family shares a stash.')+'</p>';
  }else{
    const pn=s.plot?(ru?s.plot.ru:s.plot.en):'—';
    ban.innerHTML='<h3>'+pn+'</h3><p>'+(ru?'Уровень усадьбы':'Homestead tier')+': <b>'+s.tier+'</b> · '+(ru?'День':'Day')+' '+s.day+' · '+(ru?'Постройки':'Built')+': '+(s.built.join(', ')||'—')+'</p>';
  }
  const claim=$('#hsClaimBlock');
  if(!s.claimed){
    claim.innerHTML='<h3>'+(ru?'Выбери место':'Choose a plot')+'</h3><div class="plots">'+Trailstead.PLOTS.map(p=>'<button class="plot" data-plot="'+p.id+'"><b>'+(ru?p.ru:p.en)+'</b><small>'+(ru?'риск ':'risk ')+p.risk+'/3</small></button>').join('')+'</div>';
    claim.querySelectorAll('.plot').forEach(btn=>btn.addEventListener('click',()=>{
      Trailstead.claim(btn.dataset.plot);
      if(typeof buildWorld==='function'){try{buildWorld(mapById('moontrail'));}catch(e){}}
      hsToast(ru?'Участок занят. Добывай и строй.':'Plot claimed. Gather and build.');
      renderHomestead();
    }));
  }else claim.innerHTML='';
  const sk=$('#hsSkills');
  const labels=ru?{capture:'Отлов',gather:'Добыча',craft:'Крафт',petcare:'Питомцы'}:{capture:'Capture',gather:'Gather',craft:'Craft',petcare:'Pets'};
  sk.innerHTML=Object.keys(labels).map(k=>'<div class="hs-stat"><b>'+s.skills[k]+'</b><span>'+labels[k]+'</span></div>').join('');
  const resLab=ru?{wood:'Дерево',stone:'Камень',fiber:'Волокно',resin:'Смола',scrap:'Металл',bait:'Приманка',water:'Вода',hide:'Шкура'}:{wood:'Wood',stone:'Stone',fiber:'Fiber',resin:'Resin',scrap:'Scrap',bait:'Bait',water:'Water',hide:'Hide'};
  $('#hsInvTitle').textContent=ru?'Карманы':'Pockets';
  $('#hsInv').innerHTML=Trailstead.RES.map(k=>'<div class="hs-res">'+resLab[k]+'<em>'+(s.inv[k]|0)+'</em></div>').join('');
  $('#hsCraftTitle').textContent=ru?'Верстак':'Crafting';
  const craft=$('#hsCraft');
  craft.innerHTML=Trailstead.RECIPES.map(r=>{
    const locked=s.tier<(r.unlockTier||0);
    const need=Object.keys(r.need).map(k=>resLab[k]+' '+r.need[k]).join(', ');
    const title=ru?r.ru:r.en; const tip=ru?r.tip.ru:r.tip.en;
    return '<div class="craft"><div><b>'+title+'</b><p>'+tip+' · '+need+(locked?(ru?' · нужен тир ':' · needs tier ')+r.unlockTier:'')+'</p></div><button class="btn" data-craft="'+r.id+'" '+(locked?'disabled':'')+'>'+(ru?'Скрафтить':'Craft')+'</button></div>';
  }).join('');
  craft.querySelectorAll('[data-craft]').forEach(b=>b.addEventListener('click',()=>{
    const res=Trailstead.craft(b.dataset.craft);
    if(!res.ok){hsToast(ru?(res.err==='need'?'Не хватает ресурсов':'Пока недоступно'):(res.err==='need'?'Need more resources':'Locked'));return;}
    hsToast((ru?'Готово: ':'Crafted: ')+(ru?res.recipe.ru:res.recipe.en));
    renderHomestead();
  }));
  $('#hsGather').textContent=ru?'Собрать у участка':'Gather at plot';
  $('#hsStashIn').textContent=ru?'В семейный склад':'To family stash';
  $('#hsStashOut').textContent=ru?'Со склада':'From stash';
  $('#hsWipe').textContent=ru?'Начать с нуля':'Wipe · start over';
}
document.addEventListener('DOMContentLoaded',()=>{});
(function bindHomesteadBtns(){
  const ready=()=>{
    const g=$('#hsGather'), a=$('#hsStashIn'), b=$('#hsStashOut'), w=$('#hsWipe');
    if(!g||g._hs)return; g._hs=1;
    g.addEventListener('click',()=>{
      if(!window.Trailstead)return; const h=Trailstead.ensure();
      if(!h.claimed){hsToast(LANG==='ru'?'Сначала выбери участок':'Claim a plot first');return;}
      const p=Trailstead.PLOTS.find(x=>x.id===h.plotId); const out=Trailstead.gatherAt(p?p.zone:'woodland',1.2);
      const parts=Object.keys(out||{}).map(k=>k+'+'+out[k]).join(' ');
      hsToast((LANG==='ru'?'Добыча: ':'Gathered: ')+parts); renderHomestead();
    });
    a.addEventListener('click',()=>{if(Trailstead.depositStash()){hsToast(LANG==='ru'?'Сложено в склад':'Stored in stash');renderHomestead();}else hsToast(LANG==='ru'?'Скрафти ящик запаса':'Craft a stash crate');});
    b.addEventListener('click',()=>{Trailstead.withdrawStash();hsToast(LANG==='ru'?'Забрано со склада':'Withdrew stash');renderHomestead();});
    w.addEventListener('click',()=>{if(!confirm(LANG==='ru'?'Сбросить усадьбу и начать с нуля?':'Wipe homestead and start from zero?'))return;Trailstead.wipe();renderHomestead();hsToast(LANG==='ru'?'Снова с нуля':'Back to zero');});
  };
  setTimeout(ready,0); setTimeout(ready,500);
})();
"""
        text = must(text, "function renderMaps(){", ui + "\nfunction renderMaps(){", "ui_fn")

    # --- rebuild camp after moontrail life ---
    if "Trailstead.rebuildCamp" not in text:
        text = must(
            text,
            "try{if(window.MoontrailLife)MoontrailLife.buildMoontrailLife(world,rng,SH);}catch(e){reportErr('Moontrail',e);}",
            "try{if(window.MoontrailLife)MoontrailLife.buildMoontrailLife(world,rng,SH);}catch(e){reportErr('Moontrail',e);}\n"
            "      try{if(window.Trailstead){Trailstead.ensure();Trailstead.rebuildCamp();}}catch(e){reportErr('Усадьба',e);}",
            "camp_hook",
        )

    # --- capture success hook ---
    if "Trailstead.onCaptureSuccess" not in text:
        # after G.kills++ line with album unlock
        needle = "try{unlockAlbum('animals',a.type,anName(a.type));}catch(e){}"
        if needle in text:
            text = must(
                text,
                needle,
                needle + "try{if(window.Trailstead)Trailstead.onCaptureSuccess(a.type);}catch(e){}",
                "capture_hook",
            )

    # --- gather key G in round on moontrail ---
    if "Trailstead.tryHarvestNode" not in text:
        old_k = "else if(e.code==='KeyR'){reload();}"
        new_k = "else if(e.code==='KeyG'&&G.running&&M&&M.id==='moontrail'&&window.Trailstead){const r=Trailstead.tryHarvestNode();if(r){hsToast((LANG==='ru'?'Добыча':'Gather')+'');mmoLog((LANG==='ru'?'Добыча ресурсов':'Resource gather'),'loot');}}\n  else if(e.code==='KeyR'){reload();}"
        if old_k in text:
            text = text.replace(old_k, new_k, 1)
        else:
            print("WARN key_g skipped")

    # --- mmoTick upd homestead ---
    if "Trailstead.upd" not in text:
        text = must(
            text,
            "if(window.MoontrailLife)try{MoontrailLife.updMoontrailLife(1/60);}catch(e){}",
            "if(window.MoontrailLife)try{MoontrailLife.updMoontrailLife(1/60);}catch(e){}\n"
            "  if(window.Trailstead)try{Trailstead.upd(1/60);}catch(e){}",
            "upd_hs",
        )

    # --- clear on dispose ---
    if "Trailstead.clearCamp" not in text:
        old_clear = "function clearMapLife(){\n  mapNpcs.forEach(n=>{if(n.g&&n.g.parent)n.g.parent.remove(n.g);});mapNpcs=[];\n  mapBirds.forEach(b=>{if(b.g&&b.g.parent)b.g.parent.remove(b.g);});mapBirds=[];\n  mapDecor=null;\n}"
        new_clear = "function clearMapLife(){\n  mapNpcs.forEach(n=>{if(n.g&&n.g.parent)n.g.parent.remove(n.g);});mapNpcs=[];\n  mapBirds.forEach(b=>{if(b.g&&b.g.parent)b.g.parent.remove(b.g);});mapBirds=[];\n  mapDecor=null;\n  if(window.MoontrailLife)try{MoontrailLife.clearMoontrailLife();}catch(e){}\n  if(window.Trailstead)try{Trailstead.clearCamp();}catch(e){}\n}"
        if old_clear in text:
            text = text.replace(old_clear, new_clear, 1)
        elif "Trailstead.clearCamp" not in text:
            print("WARN clear_hs skipped")

    if "Trailstead wired" not in text:
        text = text.replace(
            "/* ---- end Trailstead ---- */",
            "/* ---- end Trailstead ---- */\n/* Trailstead wired */",
            1,
        )

    HTML.write_text(text, encoding="utf-8")
    print("Trailstead applied")


if __name__ == "__main__":
    main()
