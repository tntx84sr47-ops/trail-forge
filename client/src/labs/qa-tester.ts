import { openQaMarker } from './qa-marker';
// Opt-in, local-only QA panel. No gameplay or save mutations.
const sections = {
  'Запуск и управление': ['Запуск без ошибок','Движение','Камера и прицел','Кнопки и касания'],
  'Мир и графика': ['Текстуры','Освещение и тени','LOD без исчезновений','Плавность'],
  'Предметы': ['Сумка','Добыча и подбор','Крафт','Строительство'],
  'Бой': ['Атака','Попадания','Захват','Анимации'],
  'Звук': ['Шаги','Инструменты','Окружение'],
  'Прогресс': ['Квесты','Сохранение','Повторный вход','Мультиплеер'],
} as const;
type Status = 'pass' | 'fail' | 'untested';
type Issue = { time: string; severity: string; description: string; diagnostics: Record<string, unknown>; image?: string };
type Session = { checks: Record<string, Status>; notes: string; issues?: Issue[] };
export function mountQaTester(build = 'unknown', diagnostics: () => Record<string, unknown> = () => ({}), captureFrame?: () => Promise<string>): (() => void) | undefined {
  if (new URLSearchParams(location.search).get('qa') !== '1') return;
  const key = 'tf.qa.v1.' + build;
  let session: Session = {checks:{},notes:''};
  try { const raw = localStorage.getItem(key); if(raw) { const parsed = JSON.parse(raw); if(parsed && typeof parsed.notes === 'string' && parsed.checks && typeof parsed.checks === 'object' && !Array.isArray(parsed.checks)) session = {...parsed,issues:Array.isArray(parsed.issues)?parsed.issues:[]}; } } catch { /* storage unavailable */ }
  const errors: string[] = [];
  const addError = (value: unknown) => { errors.push(String(value).slice(0,500)); if(errors.length > 30) errors.shift(); };
  const onError = (e: ErrorEvent) => addError(e.message);
  const onReject = (e: PromiseRejectionEvent) => addError(e.reason);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onReject);
  let frames: number[] = [], last = 0, raf = 0;
  const frame = (t: number) => { if(last && !document.hidden && t-last < 1000) {frames.push(t-last); if(frames.length > 180) frames.shift();} last=t; raf=requestAnimationFrame(frame); };
  raf=requestAnimationFrame(frame);
  const save = () => { try { localStorage.setItem(key, JSON.stringify(session)); return true; } catch { return false; } };
  const host = document.createElement('div');
  host.id = 'tf-qa-tester';
  host.style.cssText='position:fixed;top:calc(env(safe-area-inset-top, 0px) + 8px);right:calc(env(safe-area-inset-right, 0px) + 8px);z-index:2147483647;max-width:calc(100vw - 24px);';
  const root=host.attachShadow({mode:'open'});
  const style=document.createElement('style');
  style.textContent=':host{font:14px system-ui;color:#fff}button,select,textarea{font:inherit;color:inherit;background:#303b37;border:1px solid #8a9991;border-radius:6px;padding:7px}button{min-width:44px;min-height:44px;cursor:pointer}button[aria-pressed=true]{outline:2px solid white;background:#35694e}button[data-state=fail][aria-pressed=true]{background:#963b3b}section{box-sizing:border-box;width:min(350px,calc(100vw - 30px));max-height:calc(100dvh - 36px);overflow:auto;overscroll-behavior:contain;background:#17231f;padding:10px;border:1px solid #76877e;border-radius:10px}header,.line{display:flex;gap:5px;align-items:center;justify-content:space-between}.line{margin:5px 0}.line span{flex:1}textarea,select{box-sizing:border-box;width:100%;margin:6px 0}textarea{min-height:70px}p{margin:6px 0}';
  root.append(style);
  const button = (text: string, action: () => void) => {const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',action);return b;};
  const panel=document.createElement('section');panel.hidden=true;
  const toggle=button('QA',()=>{panel.hidden=!panel.hidden;toggle.hidden=!panel.hidden;});toggle.setAttribute('aria-label','Открыть режим тестировщика');
  const close=button('×',()=>{panel.hidden=true;toggle.hidden=false;});close.setAttribute('aria-label','Закрыть панель');
  const header=document.createElement('header');const title=document.createElement('strong');title.textContent='Trail Frontier QA';header.append(title,close);
  const summary=document.createElement('p');summary.setAttribute('aria-live','polite');
  const select=document.createElement('select');select.setAttribute('aria-label','Раздел тестирования');
  for(const name of Object.keys(sections)){const o=document.createElement('option');o.value=name;o.textContent=name;select.append(o);}
  const rows=document.createElement('div');
  const note=document.createElement('textarea');note.placeholder='Ошибка: действия, ожидание, результат';note.setAttribute('aria-label','Неожиданные ошибки');note.value=session.notes;note.addEventListener('input',()=>{session.notes=note.value;save();});
  const status=document.createElement('p');status.setAttribute('role','status');
  const severity=document.createElement('select');severity.setAttribute('aria-label','Серьёзность ошибки');
  for(const [id,label] of [['blocker','Блокирует игру'],['major','Серьёзная ошибка'],['minor','Небольшой дефект'],['suggestion','Предложение']]){const o=document.createElement('option');o.value=id;o.textContent=label;severity.append(o);}
  const issueCount=document.createElement('p');
  const refreshIssues=()=>{issueCount.textContent='Зарегистрировано проблем: '+(session.issues?.length??0);};
  const addIssue=button('Записать проблему',()=>{const description=note.value.trim();if(!description){status.textContent='Опишите проблему';return;}let snapshot:Record<string,unknown>={};try{snapshot=JSON.parse(JSON.stringify(diagnostics()));}catch{ /* optional snapshot */ }(session.issues??=[]).push({time:new Date().toISOString(),severity:severity.value,description,diagnostics:snapshot});note.value='';session.notes='';save();refreshIssues();status.textContent='Проблема записана';});
  refreshIssues();
  let markerClose: (()=>void)|undefined, markerBusy=false, disposed=false;
  const marker=button('✎ Маркер',()=>{if(markerBusy||markerClose&&document.getElementById('tf-qa-marker'))return;markerBusy=true;void(async()=>{
    let frame:string|undefined;
    try{frame=await captureFrame?.();}catch{ /* manual screenshot fallback */ }
    if(disposed){markerBusy=false;return;}
    let snapshot:Record<string,unknown>={};try{snapshot=JSON.parse(JSON.stringify(diagnostics()));}catch{}
    try{markerClose=openQaMarker((image,description)=>{(session.issues??=[]).push({time:new Date().toISOString(),severity:severity.value,description:description||'Визуальная отметка',diagnostics:snapshot,image});const persisted=save();refreshIssues();status.textContent=persisted?'Отметка сохранена':'Отметка в памяти — экспортируйте JSON до выхода';},frame);}catch{status.textContent='Маркер недоступен';}finally{markerBusy=false;}
  })();});
  const report=()=>{
    const checks=Object.entries(sections).flatMap(([group,items])=>items.map((name,i)=>({group,name,status:session.checks[group+':'+i]??'untested'})));
    const sorted=[...frames].sort((a,b)=>a-b);
    let extra: Record<string,unknown>={};try{extra=diagnostics();}catch{ /* optional diagnostics */ }
    return JSON.stringify({build,date:new Date().toISOString(),viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},device:navigator.userAgent,quality:new URLSearchParams(location.search).get('gfx'),fps:frames.length?Math.round(1000/(frames.reduce((a,b)=>a+b,0)/frames.length)):null,p95ms:sorted.length?Math.round(sorted[Math.ceil(sorted.length*.95)-1]*10)/10:null,diagnostics:extra,checks,issues:session.issues??[],notes:session.notes,errors:[...errors]},null,2);
  };
  const copy=button('Копировать',()=>{void (async()=>{try{await navigator.clipboard.writeText(report());status.textContent='Отчёт скопирован';}catch{status.textContent='Буфер недоступен — используйте экспорт';}})();});
  const download=button('JSON',()=>{const url=URL.createObjectURL(new Blob([report()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='trail-frontier-qa.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  function render(){rows.replaceChildren();const group=select.value as keyof typeof sections;const items=sections[group];if(!items)return;
    items.forEach((name,i)=>{const id=group+':'+i;const row=document.createElement('div');row.className='line';const label=document.createElement('span');label.textContent=name;row.append(label);
      for(const [s,glyph,caption] of [['pass','✓','Работает'],['fail','✕','Ошибка'],['untested','–','Не проверено']] as const){const b=button(glyph,()=>{session.checks[id]=s;save();render();});b.dataset.state=s;b.setAttribute('aria-label',name+': '+caption);b.setAttribute('aria-pressed',String((session.checks[id]??'untested')===s));row.append(b);}
      rows.append(row);
    });
    const all=Object.entries(sections).flatMap(([g,items])=>items.map((_,i)=>session.checks[g+':'+i]??'untested'));
    summary.textContent='✓ '+all.filter(s=>s==='pass').length+' / ✕ '+all.filter(s=>s==='fail').length+' / – '+all.filter(s=>s==='untested').length;
  }
  select.addEventListener('change',render);
  panel.append(header,summary,select,rows,note,severity,addIssue,issueCount,marker,copy,download,status);root.append(toggle,panel);
  // Keep controls from leaking into document-level bubbling game input handlers.
  for(const name of ['pointerdown','pointerup','pointermove','touchstart','touchend','click','keydown','keyup','wheel','contextmenu'])host.addEventListener(name,e=>e.stopPropagation());
  document.body.append(host);render();
  return ()=>{disposed=true;markerClose?.();cancelAnimationFrame(raf);window.removeEventListener('error',onError);window.removeEventListener('unhandledrejection',onReject);host.remove();};
}
