#!/usr/bin/env python3
"""Wire Trail Science into index.html: CSS, HTML tabs, logic, UI render."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
SCIENCE = ROOT / "maps/moontrail/science.js"

html = INDEX.read_text(encoding="utf-8")
sci_src = SCIENCE.read_text(encoding="utf-8")

# --- 1. CSS ---
SCI_CSS = r"""
/* === Trail Science UX === */
#homestead .hs-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}
#homestead .hs-tab{appearance:none;border:1px solid rgba(232,197,106,.28);background:rgba(0,0,0,.28);color:#dce5cb;padding:8px 14px;border-radius:10px;font:700 13px Rubik,system-ui,sans-serif;cursor:pointer;letter-spacing:.02em}
#homestead .hs-tab.on{background:linear-gradient(180deg,#e8c56a,#c98a3a);color:#1a1208;border-color:transparent}
#homestead .hs-pane[hidden]{display:none}
#homestead .sci-cur{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
#homestead .sci-chip{border:1px solid rgba(232,197,106,.35);border-radius:12px;padding:10px 12px;background:linear-gradient(160deg,rgba(40,28,12,.75),rgba(10,18,14,.9));display:flex;flex-direction:column;gap:2px}
#homestead .sci-chip b{font:700 20px Oswald,Impact,sans-serif;color:#f3e6c0}
#homestead .sci-chip span{font:600 11px Rubik,system-ui,sans-serif;color:#9fb08e;text-transform:uppercase;letter-spacing:.06em}
#homestead .sci-wb{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding:12px;border-radius:12px;border:1px solid rgba(220,229,203,.2);background:rgba(0,0,0,.22)}
#homestead .sci-wb .wb-pips{display:flex;gap:6px}
#homestead .sci-wb .wb-pip{width:28px;height:28px;border-radius:8px;border:1px solid rgba(232,197,106,.4);display:grid;place-items:center;font:700 12px Oswald,sans-serif;color:#8a7a55;background:rgba(0,0,0,.35)}
#homestead .sci-wb .wb-pip.on{background:linear-gradient(180deg,#e8c56a,#b8782a);color:#1a1208;border-color:transparent;box-shadow:0 0 12px rgba(232,197,106,.35)}
#homestead .sci-branches{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
@media(max-width:900px){#homestead .sci-branches{grid-template-columns:1fr 1fr}#homestead .sci-cur{grid-template-columns:1fr}}
@media(max-width:520px){#homestead .sci-branches{grid-template-columns:1fr}}
#homestead .sci-branch{border-radius:14px;border:1px solid rgba(220,229,203,.18);background:rgba(0,0,0,.28);padding:10px;min-height:120px}
#homestead .sci-branch h4{margin:0 0 10px;font:700 14px Oswald,Impact,sans-serif;letter-spacing:.04em;display:flex;align-items:center;gap:8px}
#homestead .sci-branch h4 i{width:10px;height:10px;border-radius:50%;display:inline-block}
#homestead .sci-node{position:relative;margin:0 0 8px;padding:10px 10px 10px 12px;border-radius:10px;border:1px solid rgba(220,229,203,.16);background:rgba(12,18,14,.75);cursor:default;transition:border-color .2s,transform .15s}
#homestead .sci-node:hover{transform:translateY(-1px)}
#homestead .sci-node.learned{border-color:rgba(80,180,100,.55);background:linear-gradient(135deg,rgba(30,60,40,.55),rgba(12,18,14,.8))}
#homestead .sci-node.available{border-color:rgba(232,197,106,.65);box-shadow:0 0 0 1px rgba(232,197,106,.25);cursor:pointer}
#homestead .sci-node.locked{opacity:.55}
#homestead .sci-node .n-title{font:700 13px Rubik,system-ui,sans-serif;color:#f0ebe0;margin:0 0 4px;padding-right:72px;line-height:1.25}
#homestead .sci-node .n-meta{font:500 11px Rubik,system-ui,sans-serif;color:#9fb08e}
#homestead .sci-node .n-cost{margin-top:6px;font:600 11px Rubik,system-ui,sans-serif;color:#e8c56a}
#homestead .sci-node .n-rare{position:absolute;top:8px;right:8px;font:700 9px Rubik,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.05em;padding:2px 6px;border-radius:6px;background:rgba(8,12,10,.85);border:1px solid rgba(255,255,255,.12);max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#homestead .sci-node .n-rare.common{color:#c8d0c0}
#homestead .sci-node .n-rare.uncommon{color:#7ab06a}
#homestead .sci-node .n-rare.rare{color:#6aa0e8}
#homestead .sci-node .n-rare.very_rare{color:#c9a6ff}
#homestead .sci-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
#homestead .disc-list{display:flex;flex-direction:column;gap:8px}
#homestead .disc{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:start;padding:12px;border-radius:12px;border:1px solid rgba(220,229,203,.18);background:rgba(0,0,0,.25)}
#homestead .disc.done{border-color:rgba(232,197,106,.45);background:linear-gradient(135deg,rgba(40,28,12,.5),rgba(12,22,18,.7))}
#homestead .disc .stamp{width:42px;height:42px;border-radius:50%;border:2px dashed rgba(232,197,106,.5);display:grid;place-items:center;font:700 16px Oswald,sans-serif;color:#e8c56a}
#homestead .disc.done .stamp{background:rgba(232,197,106,.2);border-style:solid}
#homestead .disc h4{margin:0 0 4px;font:700 15px Oswald,Impact,sans-serif;color:#f3e6c0}
#homestead .disc p{margin:0;font:500 13px Rubik,system-ui,sans-serif;color:#c8d0c0}
#homestead .bp-list .craft{border-left:3px solid #c9a6ff}
#homestead .sci-intro{font:500 13px Rubik,system-ui,sans-serif;color:#c8d0c0;margin:0 0 12px;line-height:1.45}
"""

if "/* === Trail Science UX === */" not in html:
    html = html.replace("#hsToast.show{opacity:1}", "#hsToast.show{opacity:1}\n" + SCI_CSS)
    print("CSS inserted")
else:
    print("CSS already present")

# --- 2. HTML structure ---
OLD_HS = """<section class="screen" id="homestead" hidden>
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
</section>"""

NEW_HS = """<section class="screen" id="homestead" hidden>
  <div class="panel">
    <h2 id="hsTitle">Усадьба</h2>
    <div class="hs-banner" id="hsBanner"></div>
    <div class="hs-tabs" id="hsTabs" role="tablist">
      <button type="button" class="hs-tab on" data-hs-tab="camp">Усадьба</button>
      <button type="button" class="hs-tab" data-hs-tab="science">Наука</button>
      <button type="button" class="hs-tab" data-hs-tab="blueprints">Чертежи</button>
      <button type="button" class="hs-tab" data-hs-tab="discoveries">Открытия</button>
    </div>
    <div class="hs-pane" id="hsPaneCamp">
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
    </div>
    <div class="hs-pane" id="hsPaneScience" hidden>
      <p class="sci-intro" id="sciIntro"></p>
      <div class="sci-cur" id="sciCur"></div>
      <div class="sci-wb" id="sciWb"></div>
      <div class="sci-actions" id="sciActions"></div>
      <div class="sci-branches" id="sciTree"></div>
    </div>
    <div class="hs-pane" id="hsPaneBlueprints" hidden>
      <p class="sci-intro" id="bpIntro"></p>
      <div id="bpSamples" class="craft-list bp-list"></div>
      <div id="bpItems" class="craft-list bp-list"></div>
    </div>
    <div class="hs-pane" id="hsPaneDiscoveries" hidden>
      <p class="sci-intro" id="discIntro"></p>
      <div class="disc-list" id="discList"></div>
    </div>
    <button class="btn back" data-go="menu" data-i18n="back">Назад</button>
  </div>
</section>"""

if 'data-hs-tab="science"' not in html:
    if OLD_HS not in html:
        raise SystemExit("homestead HTML block not found")
    html = html.replace(OLD_HS, NEW_HS)
    print("HTML tabs inserted")
else:
    print("HTML tabs already present")

# --- 3. Inline science.js after Trailstead ---
MARKER = "/* Trailstead wired */"
if "root.TrailScience" not in html:
    block = "/* ---- Trail Science ---- */\n" + sci_src + "\n/* ---- end Trail Science ---- */\n"
    if MARKER not in html:
        raise SystemExit("Trailstead wired marker missing")
    html = html.replace(MARKER, block + MARKER)
    print("science.js inlined")
else:
    print("TrailScience already inlined")

# --- 4. Hook capture ---
OLD_CAP = "try{if(window.Trailstead)Trailstead.onCaptureSuccess(a.type);}catch(e){}"
NEW_CAP = "try{if(window.Trailstead)Trailstead.onCaptureSuccess(a.type);}catch(e){}try{if(window.TrailScience)TrailScience.onCapture(a.type,(typeof zoneName==='function'?zoneName():'')||'');}catch(e){}"
if "TrailScience.onCapture" not in html:
    if OLD_CAP not in html:
        raise SystemExit("capture hook missing")
    html = html.replace(OLD_CAP, NEW_CAP, 1)
    print("capture hook added")
else:
    print("capture hook ok")

# --- 5. Replace Trailstead UI section with tabbed + science render ---
UI_START = "/* ---------- Trailstead UI (Rust-like family homestead) ---------- */"
UI_END = "function renderMaps(){"

SCI_UI = r'''/* ---------- Trailstead UI (Rust-like family homestead) ---------- */
let hsTab='camp';
function setHsTab(tab){
  hsTab=tab||'camp';
  document.querySelectorAll('#hsTabs .hs-tab').forEach(b=>b.classList.toggle('on',b.dataset.hsTab===hsTab));
  const map={camp:'hsPaneCamp',science:'hsPaneScience',blueprints:'hsPaneBlueprints',discoveries:'hsPaneDiscoveries'};
  Object.keys(map).forEach(k=>{const el=$('#'+map[k]);if(el)el.hidden=k!==hsTab;});
  const ru=LANG==='ru';
  const tabs=$('#hsTabs');
  if(tabs){
    const labels=ru?{camp:'Усадьба',science:'Наука',blueprints:'Чертежи',discoveries:'Открытия'}:{camp:'Homestead',science:'Science',blueprints:'Blueprints',discoveries:'Discoveries'};
    tabs.querySelectorAll('.hs-tab').forEach(b=>{b.textContent=labels[b.dataset.hsTab]||b.dataset.hsTab;});
  }
}
function renderSciencePane(){
  if(!window.TrailScience)return;
  const ru=LANG==='ru';
  TrailScience.ensure();
  const sum=TrailScience.summary();
  $('#sciIntro').textContent=ru
    ?'Следовая наука: осколки открывают узлы дерева у верстака. Альтернатива — стол исследования и образцы с отлова.'
    :'Trail Science: shards unlock tech-tree nodes at the workbench. Or research field samples at the research table.';
  const cur=sum.currencies||{};
  $('#sciCur').innerHTML=
    '<div class="sci-chip"><b>'+(cur.trace_shard|0)+'</b><span>'+(ru?'Осколки':'Shards')+'</span></div>'+
    '<div class="sci-chip"><b>'+(cur.trace_page|0)+'</b><span>'+(ru?'Страницы':'Pages')+'</span></div>'+
    '<div class="sci-chip"><b>'+(cur.trace_tome|0)+'</b><span>'+(ru?'Тома':'Tomes')+'</span></div>';
  const wb=sum.workbench|0;
  let pips='';
  for(let i=1;i<=3;i++)pips+='<div class="wb-pip'+(wb>=i?' on':'')+'">'+i+'</div>';
  $('#sciWb').innerHTML='<div><b style="font:700 15px Oswald,sans-serif;color:#f3e6c0">'+(ru?'Верстак егеря':'Ranger workbench')+'</b><div style="font:500 12px Rubik,sans-serif;color:#9fb08e">'+(ru?'Тир ':'Tier ')+wb+'/3</div></div><div class="wb-pips">'+pips+'</div>';
  const acts=$('#sciActions');
  const next=wb<3?wb+1:0;
  let ab='';
  if(next){
    const costs=next===1?(ru?'80 дер. · 40 кам. · 50 лома · палатка':'80 wood · 40 stone · 50 scrap · tent')
      :next===2?(ru?'500 лома · 20 шкур · 5 страниц':'500 scrap · 20 hide · 5 pages')
      :(ru?'1250 лома · 40 смолы · 5 томов':'1250 scrap · 40 resin · 5 tomes');
    ab+='<button class="btn" id="sciBuildWb" type="button">'+(ru?'Собрать верстак ':'Build workbench ')+next+'</button><span style="font:500 12px Rubik,sans-serif;color:#9fb08e">'+costs+'</span>';
  }
  ab+='<button class="btn" id="sciConvert" type="button">'+(ru?'10 осколков → 1 страница':'10 shards → 1 page')+'</button>';
  acts.innerHTML=ab;
  const bWb=$('#sciBuildWb');
  if(bWb)bWb.addEventListener('click',()=>{
    const r=TrailScience.craftWorkbench(next);
    if(!r.ok){hsToast(ru?'Не хватает ресурсов или построек':'Need resources / buildings');return;}
    hsToast(ru?'Верстак '+r.workbench+' готов':'Workbench '+r.workbench+' ready');
    renderHomestead();
  });
  const bCv=$('#sciConvert');
  if(bCv)bCv.addEventListener('click',()=>{
    if(!TrailScience.convertShards().ok){hsToast(ru?'Нужно 10 осколков':'Need 10 shards');return;}
    hsToast(ru?'Страница получена':'Page crafted');renderHomestead();
  });
  const tree=$('#sciTree');
  tree.innerHTML=TrailScience.BRANCHES.map(br=>{
    const nodes=TrailScience.TREE.filter(n=>n.branch===br.id);
    const body=nodes.map(n=>{
      const learned=TrailScience.isLearned(n.id);
      const check=TrailScience.canUnlock(n);
      const cls=learned?'learned':(check.ok?'available':'locked');
      const cost=n.cost||{};
      const costTxt=[cost.trace_shard&&((ru?'осколк. ':'shards ')+cost.trace_shard),cost.trace_page&&((ru?'стр. ':'pages ')+cost.trace_page),cost.trace_tome&&((ru?'том ':'tomes ')+cost.trace_tome)].filter(Boolean).join(' · ')||'—';
      const tip=learned?(ru?'Изучено':'Learned'):(check.ok?(ru?'Открыть':'Unlock'):(check.reason==='wb'?(ru?'Нужен верстак '+n.tier:'Needs WB '+n.tier):(check.reason==='discovery'?(ru?'Нужно открытие':'Needs discovery'):(check.reason==='prereq'?(ru?'Сначала предки':'Prerequisites'):(ru?'Мало валюты':'Not enough currency')))));
      return '<div class="sci-node '+cls+'" data-node="'+n.id+'"><span class="n-rare '+n.rarity+'">'+n.rarity.replace('_',' ')+'</span><div class="n-title">'+(ru?n.ru:n.en)+'</div><div class="n-meta">T'+n.tier+' · '+tip+'</div>'+(learned?'':'<div class="n-cost">'+costTxt+'</div>')+'</div>';
    }).join('');
    return '<div class="sci-branch"><h4><i style="background:'+br.color+'"></i>'+(ru?br.ru:br.en)+'</h4>'+body+'</div>';
  }).join('');
  tree.querySelectorAll('.sci-node.available').forEach(el=>el.addEventListener('click',()=>{
    const r=TrailScience.unlock(el.dataset.node);
    if(!r.ok){hsToast(ru?'Нельзя открыть':'Cannot unlock');return;}
    hsToast((ru?'Изучено: ':'Learned: ')+(ru?r.node.ru:r.node.en));
    renderHomestead();
  }));
}
function renderBlueprintsPane(){
  if(!window.TrailScience)return;
  const ru=LANG==='ru';
  const sum=TrailScience.summary();
  $('#bpIntro').textContent=ru
    ?'Образцы с отлова исследуются за лом у стола исследования. Чертежи можно выучить в семейный архив.'
    :'Capture samples research for scrap at the research table. Blueprints go into the family archive.';
  const samples=$('#bpSamples');
  const sampleRows=TrailScience.RESEARCHABLE.filter(s=>sum.samples.indexOf(s.id)>=0);
  if(!sampleRows.length)samples.innerHTML='<p class="sci-intro">'+(ru?'Пока нет образцов — ловите волков и лосей.':'No samples yet — catch wolves and moose.')+'</p>';
  else samples.innerHTML='<h3 style="margin:0 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0">'+(ru?'Образцы':'Samples')+'</h3>'+sampleRows.map(s=>{
    const cost=TrailScience.RESEARCH_SCRAP[s.rarity]||40;
    const locked=!sum.researchUnlocked;
    return '<div class="craft"><div><b>'+(ru?s.ru:s.en)+'</b><p>'+(ru?'лом ':'scrap ')+cost+(locked?(ru?' · нужен стол исследования':' · needs research table'):'')+'</p></div><button class="btn" data-research="'+s.id+'" '+(locked?'disabled':'')+'>'+(ru?'Исследовать':'Research')+'</button></div>';
  }).join('');
  samples.querySelectorAll('[data-research]').forEach(b=>b.addEventListener('click',()=>{
    const r=TrailScience.research(b.dataset.research);
    if(!r.ok){hsToast(ru?(r.reason==='scrap'?'Мало лома':'Нельзя'):(r.reason==='scrap'?'Need scrap':'Cannot'));return;}
    hsToast((ru?'Исследовано: ':'Researched: ')+(ru?r.sample.ru:r.sample.en));
    renderHomestead();
  }));
  const bps=$('#bpItems');
  if(!sum.blueprints.length)bps.innerHTML='<p class="sci-intro" style="margin-top:12px">'+(ru?'Чертежей нет — исследуйте образцы.':'No blueprints — research samples.')+'</p>';
  else bps.innerHTML='<h3 style="margin:12px 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0">'+(ru?'Чертежи семьи':'Family blueprints')+'</h3>'+sum.blueprints.map(id=>{
    const nid=id.replace(/^bp_/,'');
    const node=TrailScience.nodeById(nid);
    const title=node?(ru?node.ru:node.en):nid;
    return '<div class="craft"><div><b>'+title+'</b><p>'+(ru?'Физический чертёж — выучить в архив':'Physical BP — learn into archive')+'</p></div><button class="btn" data-learnbp="'+id+'">'+(ru?'Выучить':'Learn')+'</button></div>';
  }).join('');
  bps.querySelectorAll('[data-learnbp]').forEach(b=>b.addEventListener('click',()=>{
    const r=TrailScience.learnBlueprint(b.dataset.learnbp);
    if(!r.ok)return;
    hsToast(ru?'Чертёж в архиве':'Blueprint archived');
    renderHomestead();
  }));
}
function renderDiscoveriesPane(){
  if(!window.TrailScience)return;
  const ru=LANG==='ru';
  const sum=TrailScience.summary();
  $('#discIntro').textContent=ru
    ?'Полевые открытия заповедника. Некоторые узлы дерева требуют штамп в журнале.'
    :'Field discoveries of the preserve. Some tech nodes need a journal stamp.';
  $('#discList').innerHTML=TrailScience.DISCOVERIES.map(d=>{
    const done=!!sum.discoveries && sum.discoveries.indexOf(d.id)>=0;
    return '<div class="disc'+(done?' done':'')+'"><div class="stamp">'+(done?'✓':'·')+'</div><div><h4>'+(ru?d.ru:d.en)+'</h4><p>'+(ru?d.desc.ru:d.desc.en)+'</p></div></div>';
  }).join('');
}
function renderHomestead(){
  if(!window.Trailstead)return;
  Trailstead.ensure();
  if(window.TrailScience)TrailScience.ensure();
  const ru=LANG==='ru';
  const s=Trailstead.summary();
  $('#hsTitle').textContent=ru?'Усадьба следа':'Trailstead';
  setHsTab(hsTab);
  const ban=$('#hsBanner');
  if(!s.claimed){
    ban.innerHTML='<h3>'+(ru?'Начни с нуля':'Start from nothing')+'</h3><p>'+(ru?'Как в Rust: выбери участок на Лунном следе, добывай ресурсы, строй лагерь, качай себя и питомцев. Семья делит склад.':'Like Rust: claim a Moontrail plot, gather, build, level yourself and pets. Family shares a stash.')+'</p>';
  }else{
    const pn=s.plot?(ru?s.plot.ru:s.plot.en):'—';
    let sciLine='';
    if(window.TrailScience){
      const sc=TrailScience.summary();
      sciLine=' · '+(ru?'наука':'science')+' WB'+(sc.workbench|0)+' · ✦'+(sc.currencies.trace_shard|0)+' / ▤'+(sc.currencies.trace_page|0)+' / ◎'+(sc.currencies.trace_tome|0);
    }
    ban.innerHTML='<h3>'+pn+'</h3><p>'+(ru?'Уровень усадьбы':'Homestead tier')+': <b>'+s.tier+'</b> · '+(ru?'День':'Day')+' '+s.day+' · '+(ru?'Постройки':'Built')+': '+(s.built.join(', ')||'—')+sciLine+'</p>';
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
  if(window.TrailScience){
    renderSciencePane();
    renderBlueprintsPane();
    renderDiscoveriesPane();
  }
}
document.addEventListener('DOMContentLoaded',()=>{});
(function bindHomesteadBtns(){
  const ready=()=>{
    const tabs=$('#hsTabs');
    if(tabs&&!tabs._hs){
      tabs._hs=1;
      tabs.querySelectorAll('.hs-tab').forEach(b=>b.addEventListener('click',()=>{setHsTab(b.dataset.hsTab);renderHomestead();}));
    }
    const g=$('#hsGather'), a=$('#hsStashIn'), b=$('#hsStashOut'), w=$('#hsWipe');
    if(!g||g._hs)return; g._hs=1;
    g.addEventListener('click',()=>{
      if(!window.Trailstead)return; const h=Trailstead.ensure();
      if(!h.claimed){hsToast(LANG==='ru'?'Сначала выбери участок':'Claim a plot first');return;}
      const p=Trailstead.PLOTS.find(x=>x.id===h.plotId); const out=Trailstead.gatherAt(p?p.zone:'woodland',1.2);
      try{if(window.TrailScience)TrailScience.onGather();}catch(e){}
      const parts=Object.keys(out||{}).map(k=>k+'+'+out[k]).join(' ');
      hsToast((LANG==='ru'?'Добыча: ':'Gathered: ')+parts); renderHomestead();
    });
    a.addEventListener('click',()=>{if(Trailstead.depositStash()){hsToast(LANG==='ru'?'Сложено в склад':'Stored in stash');renderHomestead();}else hsToast(LANG==='ru'?'Скрафти ящик запаса':'Craft a stash crate');});
    b.addEventListener('click',()=>{Trailstead.withdrawStash();hsToast(LANG==='ru'?'Забрано со склада':'Withdrew stash');renderHomestead();});
    w.addEventListener('click',()=>{if(!confirm(LANG==='ru'?'Сбросить усадьбу и начать с нуля?':'Wipe homestead and start from zero?'))return;Trailstead.wipe();if(window.TrailScience)TrailScience.hardWipeScience();renderHomestead();hsToast(LANG==='ru'?'Снова с нуля':'Back to zero');});
  };
  setTimeout(ready,0); setTimeout(ready,500);
})();

'''

if UI_START not in html or UI_END not in html:
    raise SystemExit("UI markers missing")

# Find and replace from UI_START through just before renderMaps
i0 = html.index(UI_START)
i1 = html.index(UI_END)
html = html[:i0] + SCI_UI + UI_END + html[i1 + len(UI_END) :]
print("Homestead UI replaced with science tabs")

INDEX.write_text(html, encoding="utf-8")
print("Wrote", INDEX)
