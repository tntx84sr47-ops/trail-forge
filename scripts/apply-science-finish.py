#!/usr/bin/env python3
"""Re-inline enhanced Trail Science + UI for queue/wipe/archive/hooks."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
SCIENCE = ROOT / "maps/moontrail/science.js"

html = INDEX.read_text(encoding="utf-8")
sci = SCIENCE.read_text(encoding="utf-8")

# --- 1. Replace Trail Science IIFE ---
start = html.find("/* ---- Trail Science ---- */")
end = html.find("/* ---- end Trail Science ---- */")
if start < 0 or end < 0:
    raise SystemExit("Trail Science markers missing")
end = end + len("/* ---- end Trail Science ---- */")
block = "/* ---- Trail Science ---- */\n" + sci + "\n/* ---- end Trail Science ---- */"
html = html[:start] + block + html[end:]
print("science.js re-inlined")

# --- 2. Archive + lookout meshes after research table block ---
marker = """    if (sci.researchUnlocked || (sci.learned && sci.learned.indexOf('research_table') >= 0)) {
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.7, 8), stone);
      table.position.set(0.4, 0.4, 2.4);
      g.add(table);
      const scroll = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.04, 0.35),
        new THREE.MeshLambertMaterial({ color: 0xe8d6a0, emissive: 0x332210 })
      );
      scroll.position.set(0.4, 0.78, 2.4);
      scroll.rotation.y = 0.3;
      g.add(scroll);
    }

    // flag"""

extra = """    if (sci.researchUnlocked || (sci.learned && sci.learned.indexOf('research_table') >= 0)) {
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.7, 8), stone);
      table.position.set(0.4, 0.4, 2.4);
      g.add(table);
      const scroll = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.04, 0.35),
        new THREE.MeshLambertMaterial({ color: 0xe8d6a0, emissive: 0x332210 })
      );
      scroll.position.set(0.4, 0.78, 2.4);
      scroll.rotation.y = 0.3;
      g.add(scroll);
    }
    if (h.built.indexOf('archive') >= 0) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.7), wood);
      arch.position.set(2.6, 0.75, 0.2);
      g.add(arch);
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.1, 0.75),
        new THREE.MeshLambertMaterial({ color: 0xc9a050 })
      );
      lid.position.set(2.6, 1.5, 0.2);
      g.add(lid);
    }
    if (h.built.indexOf('lookout') >= 0) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 4.5, 6), wood);
      pole.position.set(-3.2, 2.3, -2.2);
      g.add(pole);
      const platform = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.8), wood);
      platform.position.set(-3.2, 4.5, -2.2);
      g.add(platform);
    }

    // flag"""

if "built.indexOf('archive')" not in html:
    if marker not in html:
        raise SystemExit("research table marker missing for archive mesh")
    html = html.replace(marker, extra, 1)
    print("archive/lookout meshes added")
else:
    print("archive meshes already present")

# --- 3. HTML: craft queue + season buttons ---
if 'id="sciQueue"' not in html:
    html = html.replace(
        '<div class="sci-actions" id="sciActions"></div>\n      <div class="sci-branches" id="sciTree"></div>',
        '<div class="sci-actions" id="sciActions"></div>\n      <div id="sciQueue" class="craft-list" style="margin-bottom:12px"></div>\n'
        '      <h3 id="sciCraftTitle" style="margin:8px 0;font:700 16px Oswald,sans-serif;color:#f3e6c0"></h3>\n'
        '      <div id="sciCraftList" class="craft-list" style="margin-bottom:12px"></div>\n'
        '      <div class="sci-branches" id="sciTree"></div>\n'
        '      <div class="sci-actions" id="sciSeason" style="margin-top:14px"></div>',
        1,
    )
    print("queue/season HTML added")
else:
    print("queue HTML ok")

# CSS for queue progress
if "sci-qbar" not in html:
    html = html.replace(
        "#homestead .sci-branch{background:linear-gradient(180deg,rgba(20,28,22,.9),rgba(0,0,0,.35));box-shadow:inset 0 1px 0 rgba(232,197,106,.08)}",
        "#homestead .sci-branch{background:linear-gradient(180deg,rgba(20,28,22,.9),rgba(0,0,0,.35));box-shadow:inset 0 1px 0 rgba(232,197,106,.08)}\n"
        "#homestead .sci-qbar{height:6px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:6px}\n"
        "#homestead .sci-qbar>i{display:block;height:100%;background:linear-gradient(90deg,#e8c56a,#c98a3a);width:0%}",
        1,
    )
    print("queue CSS added")

# --- 4. Zone + profile hooks ---
if "TrailScience.onZone" not in html:
    old = "const zname=moontrailZoneName(zid);\n  $('#mtZone').textContent=zname;"
    new = "const zname=moontrailZoneName(zid);\n  $('#mtZone').textContent=zname;\n  if(zid&&zid!==MT_LAST_ZONE){try{if(window.TrailScience)TrailScience.onZone(zid);}catch(e){}}"
    if old not in html:
        raise SystemExit("zone tick hook point missing")
    html = html.replace(old, new, 1)
    print("onZone hooked")
else:
    print("onZone ok")

if "TrailScience.onProfilePlayed" not in html:
    old = "function endGame(){\n  try{onModeRoundEnd();}catch(e){reportErr('Family end',e);}stopRound();"
    new = "function endGame(){\n  try{onModeRoundEnd();}catch(e){reportErr('Family end',e);}try{if(window.TrailScience)TrailScience.onProfilePlayed(save&&save.name);}catch(e){}stopRound();"
    if old not in html:
        raise SystemExit("endGame hook missing")
    html = html.replace(old, new, 1)
    print("onProfilePlayed hooked")
else:
    print("profile hook ok")

# Pause craft queue when leaving homestead screen — patch showScreen if present
if "TrailScience.setQueuePaused" not in html:
    # add near bindHomestead interval instead
    pass

# --- 5. Replace UI render functions: inject extras into renderSciencePane via marker ---
# Replace renderSciencePane through end of bindHomestead with expanded version

UI_START = "function renderSciencePane(){"
UI_END = "function renderMaps(){"

i0 = html.find(UI_START)
i1 = html.find(UI_END)
if i0 < 0 or i1 < 0:
    raise SystemExit("UI render markers missing")

# Keep renderHomestead etc but we'll replace from renderSciencePane to renderMaps
# Find start of "function renderSciencePane" — actually keep hsToast and setHsTab before it

NEW_UI = r'''function renderSciencePane(){
  if(!window.TrailScience)return;
  const ru=LANG==='ru';
  TrailScience.ensure();
  const sum=TrailScience.summary();
  $('#sciIntro').textContent=ru
    ?'Следовая наука: осколки открывают узлы дерева у верстака. Альтернатива — стол исследования и образцы с отлова. Очередь крафта — до 3 слотов.'
    :'Trail Science: shards unlock tech-tree nodes at the workbench. Or research field samples. Craft queue holds up to 3 jobs.';
  const cur=sum.currencies||{};
  $('#sciCur').innerHTML=
    '<div class="sci-chip"><b>'+(cur.trace_shard|0)+'</b><span>'+(ru?'Осколки':'Shards')+'</span></div>'+
    '<div class="sci-chip"><b>'+(cur.trace_page|0)+'</b><span>'+(ru?'Страницы':'Pages')+'</span></div>'+
    '<div class="sci-chip"><b>'+(cur.trace_tome|0)+'</b><span>'+(ru?'Тома':'Tomes')+'</span></div>';
  const wb=sum.workbench|0;
  let pips='';
  for(let i=1;i<=3;i++)pips+='<div class="wb-pip'+(wb>=i?' on':'')+'">'+i+'</div>';
  const fx=sum.effects||{};
  $('#sciWb').innerHTML='<div><b style="font:700 15px Oswald,sans-serif;color:#f3e6c0">'+(ru?'Верстак егеря':'Ranger workbench')+'</b><div style="font:500 12px Rubik,sans-serif;color:#9fb08e">'+(ru?'Тир ':'Tier ')+wb+'/3 · '+(ru?'сезон':'season')+' '+(sum.season|1)+' · XP+'+(fx.captureBonus|0)+'</div></div><div class="wb-pips">'+pips+'</div>';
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
  ab+='<button class="btn" id="sciHowl" type="button">'+(ru?'Симул. вой ущелья':'Sim gorge howl')+'</button>';
  ab+='<button class="btn" id="sciRuins" type="button">'+(ru?'Сундук руин':'Ruins chest')+'</button>';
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
  const bHowl=$('#sciHowl');
  if(bHowl)bHowl.addEventListener('click',()=>{const o=TrailScience.rollPoiLoot('howl');hsToast(ru?'Вой: ':'Howl: '+'✦'+o.shards+' scrap+'+o.scrap);renderHomestead();});
  const bRuins=$('#sciRuins');
  if(bRuins)bRuins.addEventListener('click',()=>{const o=TrailScience.rollPoiLoot('ruins');hsToast(ru?'Руины: ':'Ruins: '+'✦'+o.shards);renderHomestead();});

  // craft queue
  const qel=$('#sciQueue');
  if(qel){
    if(!sum.craftQueue.length)qel.innerHTML='<p class="sci-intro">'+(ru?'Очередь крафта пуста':'Craft queue empty')+'</p>';
    else qel.innerHTML='<h3 style="margin:0 0 8px;font:700 15px Oswald,sans-serif;color:#f3e6c0">'+(ru?'Очередь':'Queue')+'</h3>'+sum.craftQueue.map((j,idx)=>{
      const pct=Math.max(0,Math.min(100,100*(1-(j.left/(j.total||1)))));
      const rec=TrailScience.SCIENCE_RECIPES.find(r=>r.id===j.id);
      const title=rec?(ru?rec.ru:rec.en):j.id;
      return '<div class="craft"><div><b>'+title+'</b><div class="sci-qbar"><i style="width:'+pct+'%"></i></div><p>'+Math.ceil(j.left)+'s'+(j.paused?(ru?' · пауза':' · paused'):'')+'</p></div><button class="btn" data-cancelq="'+idx+'">'+(ru?'Отмена':'Cancel')+'</button></div>';
    }).join('');
    qel.querySelectorAll('[data-cancelq]').forEach(b=>b.addEventListener('click',()=>{
      TrailScience.cancelCraft(+b.dataset.cancelq);hsToast(ru?'Крафт отменён':'Craft cancelled');renderHomestead();
    }));
  }

  // science craft list
  const ct=$('#sciCraftTitle');
  if(ct)ct.textContent=ru?'Крафт по науке':'Science crafting';
  const cl=$('#sciCraftList');
  if(cl){
    const unlocked=TrailScience.SCIENCE_RECIPES.filter(r=>TrailScience.isLearned(r.node));
    if(!unlocked.length)cl.innerHTML='<p class="sci-intro">'+(ru?'Откройте узлы дерева, чтобы крафтить':'Unlock tree nodes to craft')+'</p>';
    else cl.innerHTML=unlocked.map(r=>{
      const need=Object.keys(r.need).map(k=>k+' '+r.need[k]).join(', ');
      return '<div class="craft"><div><b>'+(ru?r.ru:r.en)+'</b><p>'+need+' · '+r.craftTime+'s</p></div><button class="btn" data-enq="'+r.id+'">'+(ru?'В очередь':'Queue')+'</button></div>';
    }).join('');
    cl.querySelectorAll('[data-enq]').forEach(b=>b.addEventListener('click',()=>{
      const r=TrailScience.enqueueCraft(b.dataset.enq);
      if(!r.ok){hsToast(ru?(r.reason==='need'?'Мало ресурсов':r.reason==='queue'?'Очередь полна':'Нельзя'):(r.reason==='need'?'Need resources':r.reason==='queue'?'Queue full':'Locked'));return;}
      hsToast(ru?'В очереди':'Queued');renderHomestead();
    }));
  }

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
    hsToast((ru?'Изучено: ':'Learned: ')+(ru?r.node.ru:r.node.en)+(r.salvaged?(ru?' · salvage!':' · salvage!'):''));
    renderHomestead();
  }));

  const season=$('#sciSeason');
  if(season){
    season.innerHTML='<button class="btn" id="sciSoft" type="button">'+(ru?'Мягкий wipe (знания остаются)':'Soft wipe (keep knowledge)')+'</button>'
      +'<button class="btn" id="sciHard" type="button">'+(ru?'Новый сезон (hard)':'New season (hard)')+'</button>';
    $('#sciSoft').addEventListener('click',()=>{
      if(!confirm(ru?'Мягкий wipe: знания и открытия сохранятся, ресурсы урежутся.':'Soft wipe: keep learned & discoveries, trim resources?'))return;
      TrailScience.softWipe();hsToast(ru?'Мягкий wipe':'Soft wipe');renderHomestead();
    });
    $('#sciHard').addEventListener('click',()=>{
      if(!confirm(ru?'Новый сезон: знания сбросятся. Чертежи → лом.':'New season: knowledge resets. BPs → scrap.'))return;
      const r=TrailScience.hardWipeScience({newSeason:true});
      hsToast((ru?'Сезон ':'Season ')+r.season+(r.scrapFromBp?' · scrap+'+r.scrapFromBp:''));
      renderHomestead();
    });
  }
}
function renderBlueprintsPane(){
  if(!window.TrailScience)return;
  const ru=LANG==='ru';
  const sum=TrailScience.summary();
  $('#bpIntro').textContent=ru
    ?'Образцы с отлова исследуются за лом. Чертежи можно выучить, скопировать (10 лома) или положить в архив.'
    :'Capture samples research for scrap. Blueprints: learn, copy (10 scrap), or archive.';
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
    if(!r.ok){hsToast(ru?(r.reason==='scrap'?'Мало лома':r.reason==='fail'?'Провал исследования':'Нельзя'):(r.reason==='scrap'?'Need scrap':r.reason==='fail'?'Research failed':'Cannot'));return;}
    hsToast((ru?'Исследовано: ':'Researched: ')+(ru?r.sample.ru:r.sample.en));
    renderHomestead();
  }));
  const bps=$('#bpItems');
  let htmlBp='';
  if(sum.blueprints.length){
    htmlBp+='<h3 style="margin:12px 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0">'+(ru?'Чертежи':'Blueprints')+'</h3>'+sum.blueprints.map(id=>{
      const nid=id.replace(/^bp_/,'');
      const node=TrailScience.nodeById(nid);
      const title=node?(ru?node.ru:node.en):nid;
      return '<div class="craft"><div><b>'+title+'</b><p>'+(ru?'Выучить или в архив':'Learn or archive')+'</p></div><button class="btn" data-learnbp="'+id+'">'+(ru?'Выучить':'Learn')+'</button>'+(sum.hasArchive?'<button class="btn" data-archbp="'+id+'">'+(ru?'В архив':'Archive')+'</button>':'')+'</div>';
    }).join('');
  }
  const copyable=sum.learned.filter(id=>id!=='campfire_basic'&&TrailScience.nodeById(id));
  if(copyable.length&&sum.researchUnlocked){
    htmlBp+='<h3 style="margin:12px 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0">'+(ru?'Копия чертежа (10 лома)':'Copy blueprint (10 scrap)')+'</h3>'+copyable.slice(0,12).map(id=>{
      const node=TrailScience.nodeById(id);
      return '<div class="craft"><div><b>'+(ru?node.ru:node.en)+'</b></div><button class="btn" data-copybp="'+id+'">'+(ru?'Скопировать':'Copy')+'</button></div>';
    }).join('');
  }
  if(sum.archive&&sum.archive.length){
    htmlBp+='<h3 style="margin:12px 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0">'+(ru?'Архив усадьбы':'Homestead archive')+'</h3>'+sum.archive.map(a=>{
      const id=a.id||a;
      const nid=String(id).replace(/^bp_/,'');
      const node=TrailScience.nodeById(nid);
      const title=a.kind==='tome'?(ru?'Том':'Tome'):(node?(ru?node.ru:node.en):nid);
      return '<div class="craft"><div><b>'+title+'</b></div>'+(a.kind!=='tome'?'<button class="btn" data-learnbp="'+id+'">'+(ru?'Выучить':'Learn')+'</button>':'')+'</div>';
    }).join('');
  }
  if(!htmlBp)htmlBp='<p class="sci-intro" style="margin-top:12px">'+(ru?'Чертежей нет — исследуйте образцы.':'No blueprints — research samples.')+'</p>';
  bps.innerHTML=htmlBp;
  bps.querySelectorAll('[data-learnbp]').forEach(b=>b.addEventListener('click',()=>{
    const r=TrailScience.learnBlueprint(b.dataset.learnbp);
    if(!r.ok)return;
    hsToast(ru?'Чертёж в архиве знаний':'Blueprint learned');
    renderHomestead();
  }));
  bps.querySelectorAll('[data-archbp]').forEach(b=>b.addEventListener('click',()=>{
    const r=TrailScience.archiveBlueprint(b.dataset.archbp);
    if(!r.ok){hsToast(ru?'Нужен склад II / архив':'Need Stash II / archive');return;}
    hsToast(ru?'В архиве':'Archived');renderHomestead();
  }));
  bps.querySelectorAll('[data-copybp]').forEach(b=>b.addEventListener('click',()=>{
    const r=TrailScience.copyBlueprint(b.dataset.copybp);
    if(!r.ok){hsToast(ru?'Нельзя скопировать':'Cannot copy');return;}
    hsToast(ru?'Копия готова':'Copy ready');renderHomestead();
  }));
}
function renderDiscoveriesPane(){
  if(!window.TrailScience)return;
  const ru=LANG==='ru';
  const sum=TrailScience.summary();
  $('#discIntro').textContent=ru
    ?'Полевые открытия заповедника. Soft wipe их сохраняет; hard wipe — сбрасывает.'
    :'Field discoveries. Soft wipe keeps them; hard wipe clears them.';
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
      sciLine=' · '+(ru?'наука':'science')+' WB'+(sc.workbench|0)+' · ✦'+(sc.currencies.trace_shard|0)+' / ▤'+(sc.currencies.trace_page|0)+' / ◎'+(sc.currencies.trace_tome|0)+' · S'+(sc.season|1);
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
    if(!window._sciQueueTick){
      window._sciQueueTick=setInterval(()=>{
        try{
          if(!window.TrailScience)return;
          const hs=$('#homestead');
          if(hs&&!hs.hidden){TrailScience.setQueuePaused(false);TrailScience.tick(0.25);const q=TrailScience.summary().craftQueue;if(q.length&&hsTab==='science'){/* soft refresh progress */const bar=document.querySelector('#sciQueue .sci-qbar>i');if(bar){const j=q[0];bar.style.width=(100*(1-(j.left/(j.total||1))))+'%';}}}
          else TrailScience.setQueuePaused(true);
        }catch(e){}
      },250);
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

html = html[:i0] + NEW_UI + UI_END + html[i1 + len(UI_END) :]
print("UI replaced with queue/wipe/archive")

INDEX.write_text(html, encoding="utf-8")
print("Wrote", INDEX, "size", INDEX.stat().st_size)
