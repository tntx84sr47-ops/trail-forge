/**
 * In-game QA button (owner request): one tap -> pick what is wrong, add a note, copy a full report.
 * The report carries what the owner cannot type on a phone: build, player, tool, nearby NPCs with their work state,
 * a 20 s history of the nearest NPCs, auto-flagged teleports / air-work, console errors, and the standard TFREPORT pack.
 * Own DOM, own overlay; it does not use game.state.panel, so it never fights the window rules.
 */
import { buildReportCode, captureCanvasShot, copyText, downloadBlob, getErrorLogText } from '../bug-report';
import { openQaMarker } from '../labs/qa-marker';
import { getLocale } from '../i18n';
import type { Game } from '@shared/index.ts';

type Snap = { t: number; id: string; x: number; y: number; z: number; anim: string; task: string; target: string | null; workT: number | null; role: string };
type Flag = { t: number; kind: 'teleport' | 'air-work'; id: string; detail: string };

const CATS: { id: string; ru: string; en: string }[] = [
  { id: 'npc-air', ru: 'Рубит/работает по воздуху, сидит в воздухе', en: 'NPC works on thin air / sits on air' },
  { id: 'npc-tp', ru: 'Телепортируется, ведёт себя неестественно', en: 'NPC teleports / unnatural behaviour' },
  { id: 'sound', ru: 'Звук не соответствует действию или орудию', en: 'Sound does not match the action or tool' },
  { id: 'stuck', ru: 'Застрял в текстурах / в предмете', en: 'Stuck in a texture / object' },
  { id: 'unclear', ru: 'Непонятный предмет (что это? чёрный квадрат, трава-палки)', en: 'Unreadable object (what is it? black square, grass as sticks)' },
  { id: 'gfx', ru: 'Графика / модели / анимация', en: 'Graphics / models / animation' },
  { id: 'ctrl', ru: 'Управление / кнопки', en: 'Controls / buttons' },
  { id: 'other', ru: 'Другое', en: 'Other' },
];

const HIST_S = 20;
const TP_JUMP_M = 5;

export function installQaTester(parent: HTMLElement, game: Game, info: { sha: string; version: string }): () => void {
  const hist: Snap[] = [];
  const flags: Flag[] = [];
  const last = new Map<string, Snap>();
  const dist = (a: { x: number; z: number }, p: { x: number; z: number }) => Math.hypot(a.x - p.x, a.z - p.z);

  const sample = () => {
    const s = game.state;
    if (!s?.player) return;
    const p = s.player.position;
    const now = Date.now();
    for (const n of s.npcs ?? []) {
      if (dist(n, p) > 45) continue;
      const snap: Snap = { t: now, id: n.id, x: +n.x.toFixed(2), y: +n.y.toFixed(2), z: +n.z.toFixed(2), anim: n.anim, task: n.taskKind, target: n.taskTargetId, workT: n.workT ?? null, role: n.role };
      const prev = last.get(n.id);
      if (prev && now - prev.t < 1500) {
        const j = Math.hypot(snap.x - prev.x, snap.z - prev.z);
        if (j > TP_JUMP_M) flags.push({ t: now, kind: 'teleport', id: n.id, detail: `${j.toFixed(1)} m in ${now - prev.t} ms (${prev.x},${prev.z} -> ${snap.x},${snap.z}) task=${n.taskKind}` });
      }
      if (n.anim === 'work' && n.taskTargetId == null) flags.push({ t: now, kind: 'air-work', id: n.id, detail: `anim=work but no target, task=${n.taskKind} at ${snap.x},${snap.z}` });
      last.set(n.id, snap);
      hist.push(snap);
    }
    const cut = now - HIST_S * 1000;
    while (hist.length && hist[0]!.t < cut) hist.shift();
    while (flags.length > 40) flags.shift();
  };
  const timer = window.setInterval(sample, 500);

  const ru = () => getLocale() === 'ru';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'qaBtn';
  btn.textContent = 'QA';
  btn.setAttribute('aria-label', 'QA');
  btn.style.cssText = 'position:fixed;left:max(6px,env(safe-area-inset-left));top:60%;z-index:60;pointer-events:auto;min-width:44px;min-height:32px;padding:0 10px;border-radius:16px;border:1px solid rgba(255,255,255,.35);background:rgba(20,26,30,.72);color:#e8f0e0;font:700 12px system-ui;touch-action:manipulation;opacity:.8';
  const ov = document.createElement('div');
  ov.id = 'qaOverlay';
  ov.hidden = true;
  ov.style.cssText = 'position:fixed;inset:0;z-index:70;background:rgba(8,12,14,.86);color:#e8f0e0;font:14px system-ui;display:none;align-items:center;justify-content:center;touch-action:pan-y;pointer-events:auto';
  parent.append(btn, ov);

  const picked = new Set<string>();
  const checkItems = [
    ['start','Запуск и вход','Startup and login'],['move','Движение и камера','Movement and camera'],
    ['aim','Прицел и атака','Aim and attack'],['bag','Инвентарь','Inventory'],
    ['gather','Добыча и подбор','Gather and pickup'],['craft','Крафт и очередь','Craft and queue'],
    ['build','Строительство','Building'],['horse','Лошадь и груз','Horse and cargo'],
    ['npc','Поведение NPC','NPC behaviour'],['gfx','Графика и читаемость','Visual readability'],
    ['audio','Звуки','Audio'],['quest','Квесты и диалоги','Quests and dialogue'],
    ['save','Сохранение и вход заново','Save and rejoin'],['coop','Мультиплеер','Multiplayer'],
  ] as const;
  type Check = 'pass'|'fail'|'untested';
  type Mark = { image:string; note:string; report:string; time:string };
  const storageKey = 'tf.qa.unified.'+info.sha;
  let checks:Record<string,Check>={};
  let marks:Mark[]=[];
  let draft='';
  let markerClose:(()=>void)|undefined;
  let disposed=false, capturing=false;
  try {const v=JSON.parse(localStorage.getItem(storageKey)||'{}');
    if(v.checks&&typeof v.checks==='object') for(const [id] of checkItems) if(['pass','fail','untested'].includes(v.checks[id])) checks[id]=v.checks[id];
    if(Array.isArray(v.marks)) marks=v.marks.filter((m:Mark)=>typeof m?.image==='string'&&m.image.startsWith('data:image/jpeg;')&&typeof m.report==='string'&&typeof m.note==='string');
    if(typeof v.draft==='string')draft=v.draft;
  }catch{}
  const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify({checks,marks,draft}));return true;}catch{return false;}};
  const exportAll=(note:string)=>JSON.stringify({version:1,build:info.sha,checks:checkItems.map(([id])=>({id,status:checks[id]??'untested'})),marks,report:buildText(note)},null,2);

  const nearest = () => {
    const s = game.state;
    const p = s.player.position;
    return (s.npcs ?? []).map((n) => ({ n, d: dist(n, p) })).sort((a, b) => a.d - b.d).slice(0, 5);
  };
  const buildText = (note: string): string => {
    const s = game.state;
    const p = s.player.position;
    const cats = [...picked].map((id) => CATS.find((c) => c.id === id)?.en ?? id).join('; ') || '-';
    const lines: string[] = [];
    lines.push(`TF QA REPORT ${new Date().toISOString()}`);
    lines.push(`build ${info.sha} v${info.version} quality=${s.quality} screen=${window.innerWidth}x${window.innerHeight}@${(window.devicePixelRatio || 1).toFixed(1)}`);
    lines.push(`categories: ${cats}`);
    lines.push(`note: ${note.trim() || '-'}`);
    lines.push(`player: pos=${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} yaw=${s.player.yaw.toFixed(2)} anim=${s.player.anim} grounded=${s.player.grounded} mounted=${s.player.mounted} gathering=${s.player.work ? 'yes' : 'no'}`);
    lines.push('checklist: '+checkItems.map(([id])=>id+'='+ (checks[id]??'untested')).join('; '));
    lines.push('annotated images: '+marks.length);
    lines.push('nearest NPCs:');
    for (const { n, d } of nearest()) lines.push(`  ${n.id} ${n.role} ${n.profession} ${d.toFixed(1)} m anim=${n.anim} task=${n.taskKind} target=${n.taskTargetId ?? '-'} workT=${n.workT ?? '-'} job=${n.job} y=${n.y.toFixed(2)}`);
    lines.push(`auto flags (last session, newest last): ${flags.length ? '' : 'none'}`);
    for (const f of flags.slice(-12)) lines.push(`  +${((f.t - (hist[0]?.t ?? f.t)) / 1000).toFixed(0)}s ${f.kind} ${f.id}: ${f.detail}`);
    const ids = nearest().slice(0, 2).map((x) => x.n.id);
    for (const id of ids) {
      const h = hist.filter((x) => x.id === id);
      lines.push(`history ${id} (${h.length} samples / ${HIST_S}s): ` + h.map((x) => `${x.x},${x.z}:${x.anim}/${x.task}`).join(' | ').slice(0, 900));
    }
    const err = getErrorLogText();
    lines.push(`console tail: ${err ? err.split('\n').slice(-8).join(' // ').slice(0, 800) : 'empty'}`);
    lines.push(`TFREPORT ${buildReportCode({ buildSha: info.sha, version: info.version, quality: s.quality, screen: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1 }, state: s, note: note.slice(0, 300) }).code}`);
    return lines.join('\n');
  };

  const toast = (msg: string) => {
    const m = document.createElement('div');
    m.textContent = msg;
    m.style.cssText = 'position:fixed;left:50%;top:48px;transform:translateX(-50%);z-index:80;padding:8px 14px;border-radius:12px;background:#223;color:#fff;font:700 13px system-ui';
    parent.append(m);
    window.setTimeout(() => m.remove(), 1800);
  };
  const close = () => {
    ov.hidden = true;
    ov.style.display = 'none';
    ov.innerHTML = '';
  };
  const open = () => {
    if(disposed)return;
    const R = ru();
    ov.innerHTML = `<div style="width:min(560px,94vw);max-height:92vh;overflow:auto;background:#1b2428;border:1px solid #567;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px">
      <b>${R ? 'Что не так?' : 'What is wrong?'} · ${info.sha}</b>
      <div id="qaCats" style="display:flex;flex-wrap:wrap;gap:6px">${CATS.map((c) => `<button type="button" data-qc="${c.id}" style="min-height:40px;padding:0 10px;border-radius:10px;border:1px solid #678;background:#232d31;color:inherit;touch-action:manipulation">${R ? c.ru : c.en}</button>`).join('')}</div>
      <details open><summary style="min-height:44px;cursor:pointer">${R?'Чек-лист проверки':'Test checklist'}</summary><div id="qaChecks"></div></details>
      <textarea id="qaNote" rows="3" placeholder="${R ? 'Что именно видно/слышно (необязательно)' : 'What exactly (optional)'}" style="width:100%;border-radius:8px;border:1px solid #567;background:#10171a;color:inherit;padding:6px;font:14px system-ui"></textarea>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" data-qa="copy" style="flex:1;min-height:44px;border-radius:10px;border:0;background:#3a7d44;color:#fff;font-weight:700;touch-action:manipulation">${R ? 'Скопировать отчёт' : 'Copy report'}</button>
        <button type="button" data-qa="shot" style="min-height:44px;padding:0 12px;border-radius:10px;border:1px solid #678;background:#232d31;color:inherit;touch-action:manipulation">${R ? 'Скриншот' : 'Screenshot'}</button>
        <button type="button" data-qa="marker" style="min-height:44px">${R?'✎ Маркер':'✎ Mark'}</button>
        <button type="button" data-qa="export" style="min-height:44px">${R?'Все отчёты JSON':'Export all JSON'}</button>
        <button type="button" data-qa="close" style="min-height:44px;padding:0 12px;border-radius:10px;border:1px solid #678;background:#232d31;color:inherit;touch-action:manipulation">✕</button>
      </div></div>`;
    const checkRoot=ov.querySelector('#qaChecks')!;
    const markCount=document.createElement('p');markCount.textContent=(R?'Сохранено отметок: ':'Saved annotations: ')+marks.length;checkRoot.after(markCount);
    for(const [id,rus,eng] of checkItems){
      const row=document.createElement('div');row.style.cssText='display:flex;gap:4px;align-items:center;margin:4px 0';
      const label=document.createElement('span');label.textContent=R?rus:eng;label.style.flex='1';row.append(label);
      for(const [state,glyph,caption] of [['pass','✓',R?'Работает':'Pass'],['fail','✕',R?'Ошибка':'Fail'],['untested','–',R?'Не проверено':'Untested']] as const){
        const b=document.createElement('button');b.type='button';b.textContent=glyph;b.dataset.check=id;b.dataset.value=state;b.setAttribute('aria-label',label.textContent+': '+caption);b.style.cssText='min-width:44px;min-height:44px;border-radius:8px';
        b.setAttribute('aria-pressed',String((checks[id]??'untested')===state));if((checks[id]??'untested')===state)b.style.background=state==='fail'?'#943b3b':state==='pass'?'#35694e':'#555';row.append(b);
      }checkRoot.append(row);
    }
    const note=ov.querySelector('#qaNote') as HTMLTextAreaElement;note.value=draft;note.addEventListener('input',()=>{draft=note.value;persist();});
    for(const b of ov.querySelectorAll<HTMLElement>('[data-qc]'))if(picked.has(b.dataset.qc!))b.style.background='#6a5a1e';
    ov.hidden = false;
    ov.style.display = 'flex';
  };
  ov.addEventListener('click', async (e) => {
    const el = (e.target as HTMLElement).closest('button') as HTMLElement | null;
    if (!el) {
      if (e.target === ov) close();
      return;
    }
    const id=el.dataset.check;const value=el.dataset.value as Check|undefined;
    if(id&&value&&checkItems.some(x=>x[0]===id)&&['pass','fail','untested'].includes(value)){
      checks[id]=value;
      for(const b of ov.querySelectorAll<HTMLElement>('[data-check]'))if(b.dataset.check===id){const on=b.dataset.value===value;b.setAttribute('aria-pressed',String(on));b.style.background=on?(value==='fail'?'#943b3b':value==='pass'?'#35694e':'#555'):'';}
      if(!persist())toast(ru()?'Память заполнена — экспортируйте JSON':'Storage full — export JSON');
      return;
    }
    const c = el.dataset.qc;
    if (c) {
      if (picked.has(c)) picked.delete(c);
      else picked.add(c);
      el.style.background = picked.has(c) ? '#6a5a1e' : '#232d31';
      return;
    }
    const a = el.dataset.qa;
    if (a === 'close') close();
    else if(a==='export'){downloadBlob(new Blob([exportAll(draft)],{type:'application/json'}),'trail-frontier-qa-'+Date.now()+'.json');}
    else if(a==='marker'){
      if(capturing||document.getElementById('tf-qa-marker'))return;capturing=true;
      const report=buildText(draft);close();
      try{
        const cv=document.querySelector('#game-canvas') as HTMLCanvasElement|null;
        const shot=cv?await captureCanvasShot(cv,1280):null;
        if(disposed)return;
        markerClose=openQaMarker((image,note)=>{marks.push({image,note,report,time:new Date().toISOString()});const ok=persist();open();toast(ok?(ru()?'Отметка сохранена':'Annotation saved'):(ru()?'Память заполнена — экспортируйте JSON':'Storage full — export JSON'));},shot?.dataUrl);
      }catch{if(!disposed){open();toast(ru()?'Маркер недоступен':'Marker unavailable');}}
      finally{capturing=false;}
    }
    else if (a === 'copy') {
      const note = (ov.querySelector('#qaNote') as HTMLTextAreaElement).value;
      const ok = await copyText(buildText(note));
      toast(ok ? (ru() ? 'Отчёт скопирован — вставь в чат' : 'Report copied — paste it in chat') : ru() ? 'Не удалось скопировать' : 'Copy failed');
    } else if (a === 'shot') {
      const cv = document.querySelector('#game-canvas') as HTMLCanvasElement | null;
      const shot = cv ? await captureCanvasShot(cv) : null;
      if (shot) downloadBlob(shot.blob, `trail-frontier-qa-${Date.now()}.jpg`);
    }
  });
  for(const name of ['pointerdown','pointerup','pointermove','touchstart','touchend','touchmove','keydown','keyup','wheel','contextmenu'])ov.addEventListener(name,e=>e.stopPropagation());
  btn.addEventListener('click', () => (ov.hidden ? open() : close()));
  return () => {
    disposed=true;markerClose?.();
    window.clearInterval(timer);
    btn.remove();
    ov.remove();
  };
}
