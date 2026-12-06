/** Owner/investor QA overlay. Nothing is uploaded; export is always user-initiated. */
import { QA_ITEMS, normalizeQa, qaSummary, qaReport, qaMarkdown, type QaData, type QaStatus } from './qa-checklist-model.mjs';
import { captureCanvasShot, downloadBlob, copyText, buildReportCode } from '../bug-report';
declare const __TF_BUILD_SHA__: string;
declare const __TF_VERSION__: string;

const ENABLED = 'tf.ownerQa.enabled';
const STORAGE = 'tf.ownerQa.report.v1';
const STATUSES: readonly QaStatus[] = ['pass','fail','na','todo'];
function storageGet(key:string):string|null { try { return localStorage.getItem(key); } catch { return null; } }
function storageSet(key:string,value:string):void { try { localStorage.setItem(key,value); } catch { /* private mode */ } }
function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls='',value=''):HTMLElementTagNameMap[K] {
  const x=document.createElement(tag);if(cls)x.className=cls;if(value)x.textContent=value;return x;
}
function exportText(name:string,text:string,mime:string):void {
  downloadBlob(new Blob([text],{type:mime}),name);
}
function device():string{
  const ua=navigator.userAgent;
  const touch=navigator.maxTouchPoints||0;
  if(/iPhone/.test(ua))return 'iPhone · Safari/PWA';
  if(/iPad/.test(ua)||(navigator.platform==='MacIntel'&&touch>1))return 'iPad';
  if(/Macintosh/.test(ua))return 'Mac · Safari/desktop (chip manually)';
  if(/Android/.test(ua))return 'Android';
  return 'Desktop browser';
}
function qaCss():string { return [
  '#tf-owner-qa-toggle{position:fixed;top:max(6px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:8500;padding:4px 11px;border:1px solid #b6d4b8;border-radius:9px;background:#123425ee;color:#f4f6e9;font:700 12px system-ui;touch-action:manipulation;box-shadow:0 2px 8px #0008}',
  '#tf-owner-qa-overlay{position:fixed;inset:0;z-index:8600;background:#07110ce8;color:#edf7e9;font:13px/1.45 system-ui;padding:max(6px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));box-sizing:border-box;display:flex;justify-content:center;align-items:center;touch-action:pan-y}',
  '#tf-owner-qa-overlay[hidden]{display:none}',
  '#tf-owner-qa-dialog{width:min(800px,100%);max-height:100%;overflow:auto;overscroll-behavior:contain;border-radius:12px;background:#17271e;border:1px solid #6a876c;box-shadow:0 5px 24px #000b;padding:12px;box-sizing:border-box}',
  '#tf-owner-qa-dialog h2{font-size:18px;margin:0 0 4px}#tf-owner-qa-dialog h3{font-size:14px;margin:12px 0 6px}',
  '#tf-owner-qa-dialog button,#tf-owner-qa-dialog select{font:600 13px system-ui;min-height:34px;padding:5px 9px;background:#304a38;color:#fff;border:1px solid #607963;border-radius:7px;touch-action:manipulation}',
  '#tf-owner-qa-dialog button:focus-visible,#tf-owner-qa-dialog textarea:focus-visible,#tf-owner-qa-dialog input:focus-visible{outline:2px solid #f2d382}',
  '#tf-owner-qa-dialog button[aria-pressed=true]{background:#b8d79a;color:#12251a;border-color:#e4f2d1}',
  '#tf-owner-qa-dialog .tfqa-row{display:flex;gap:7px;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid #ffffff25}',
  '#tf-owner-qa-dialog .tfqa-label{flex:1;min-width:0}#tf-owner-qa-dialog .tfqa-buttons{display:flex;gap:3px;flex-shrink:0}',
  '#tf-owner-qa-dialog .tfqa-buttons button{min-width:34px}#tf-owner-qa-dialog .tfqa-toolbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
  '#tf-owner-qa-dialog textarea,#tf-owner-qa-dialog input{display:block;width:100%;box-sizing:border-box;margin:3px 0 7px;border-radius:6px;padding:6px;color:#f6f6f3;background:#0b1911;border:1px solid #657b64;font:13px system-ui}',
  '#tf-owner-qa-dialog textarea{min-height:45px;resize:vertical}#tf-owner-qa-dialog .tfqa-muted{color:#b1c5b3;font-size:11px}',
  '#tf-owner-qa-dialog .tfqa-inc{padding:5px 8px;background:#253c2d;margin:5px 0;border-radius:6px;border-left:3px solid #c8aa75}',
  '#tf-owner-qa-dialog .tfqa-meta{color:#a9bfab;font-size:11px}',
  '@media(max-height:500px){#tf-owner-qa-dialog h2{font-size:15px}#tf-owner-qa-dialog .tfqa-row{padding:3px 0}#tf-owner-qa-dialog button{min-height:30px}}'
].join('\n');}

export function mountOwnerQa():void {
  if(document.getElementById('tf-owner-qa-toggle'))return;
  const sha=typeof __TF_BUILD_SHA__!=='undefined'?__TF_BUILD_SHA__:'dev';
  const storageKey=STORAGE+'.'+sha.slice(0,12);
  let state:QaData;
  try { state=normalizeQa(JSON.parse(storageGet(storageKey)||'{}')); }
  catch { state=normalizeQa({}); }
  let enabled=storageGet(ENABLED)==='1'||new URLSearchParams(location.search).get('qa')==='1';
  storageSet(ENABLED,enabled?'1':'0');
  const style=el('style');style.textContent=qaCss();document.head.append(style);
  const toggle=el('button','','QA');toggle.id='tf-owner-qa-toggle';toggle.type='button';toggle.hidden=!enabled;toggle.setAttribute('aria-label','Открыть тестировщик / Open QA');
  const overlay=el('div');overlay.id='tf-owner-qa-overlay';overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Trail Frontier QA');
  const dialog=el('div');dialog.id='tf-owner-qa-dialog';overlay.append(dialog);
  document.body.append(toggle,overlay);
  const persist=()=>storageSet(storageKey,JSON.stringify(state));
  const note=(text:string)=>{const p=dialog.querySelector<HTMLElement>('#tfqa-notice');if(p)p.textContent=text;};
  const meta=()=>{
    const q=(window as unknown as {__tf?:{state?:{quality?:string}}}).__tf?.state?.quality||'unknown';
    return {build:sha,platform:device(),viewport:innerWidth+'x'+innerHeight+'@'+(devicePixelRatio||1),quality:q};
  };
  const report=()=>qaReport(state,meta());
  const buildLegacy=()=>{
    const s=(window as unknown as {__tf?:{state?:unknown}}).__tf?.state||{};
    return buildReportCode({buildSha:sha,version:typeof __TF_VERSION__!=='undefined'?__TF_VERSION__:'unknown',
      quality:meta().quality,screen:{w:innerWidth,h:innerHeight,dpr:devicePixelRatio||1},state:s}).code;
  };
  function toolbar():void {
    const bar=el('div','tfqa-toolbar');
    const close=el('button','','✕ Закрыть');close.addEventListener('click',hide);bar.append(close);
    const copy=el('button','','Скопировать отчёт');copy.addEventListener('click',async()=>{
      const ok=await copyText(qaMarkdown(report())+'\n\n'+buildLegacy());
      note(ok?'Отчёт скопирован — отправь его команде':'Не удалось скопировать; сохрани файл');
    });bar.append(copy);
    const save=el('button','','Сохранить JSON');save.addEventListener('click',()=>{
      exportText('trail-frontier-QA-'+sha.slice(0,9)+'.json',JSON.stringify({report:report(),tfReport:buildLegacy()},null,2),'application/json');
      note('Файл сохранён на устройство, никуда не отправлен');
    });bar.append(save);
    const shot=el('button','','Скриншот мира');shot.addEventListener('click',async()=>{
      const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas');
      const result=canvas?await captureCanvasShot(canvas,1200):null;
      if(result){downloadBlob(result.blob,'trail-frontier-shot-'+sha.slice(0,9)+'.jpg');note('Кадр сохранён отдельно; если он пустой, сделай системный скриншот');}
      else note('Захват WebGL недоступен — сделай скриншот кнопками устройства');
    });bar.append(shot);
    dialog.append(bar);
  }
  function render():void{
    dialog.replaceChildren();
    const title=el('h2','','Trail Frontier · Тестировщик');dialog.append(title);
    const m=meta(),sum=qaSummary(state);
    const description=el('div','tfqa-meta','Сборка '+m.build.slice(0,12)+' · '+m.platform+' · '+m.viewport+' · '+m.quality);
    dialog.append(description);
    const progress=el('p','tfqa-muted','Проверено '+sum.checked+'/'+sum.total+' · ✓ '+sum.pass+' · ✕ '+sum.fail+' · — '+sum.na+' · ? '+sum.todo);
    dialog.append(progress);toolbar();
    const help=el('p','tfqa-muted','✓ работает · ✕ ошибка · — нет возможности проверить · ? ещё не проверял. Изменения сохраняются на этом устройстве.');
    dialog.append(help);
    let lastGroup='';
    for(const [id,group,ru,en] of QA_ITEMS){
      if(group!==lastGroup){dialog.append(el('h3','',group));lastGroup=group;}
      const row=el('div','tfqa-row');row.dataset.qaId=id;
      const label=el('div','tfqa-label',ru);label.title=en;row.append(label);
      const buttons=el('div','tfqa-buttons');for(const [status,glyph] of [['pass','✓'],['fail','✕'],['na','—'],['todo','?']] as const){
        const b=el('button','',glyph);b.type='button';b.dataset.status=status;b.setAttribute('aria-label',id+': '+status);
        b.setAttribute('aria-pressed',String(state.checks[id]===status));
        b.addEventListener('click',()=>{
          state.checks[id]=status;persist();
          for(const button of buttons.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.status===status));
          const s=qaSummary(state);progress.textContent='Проверено '+s.checked+'/'+s.total+' · ✓ '+s.pass+' · ✕ '+s.fail+' · — '+s.na+' · ? '+s.todo;
        });
        buttons.append(b);
      }
      row.append(buttons);dialog.append(row);
    }
    dialog.append(el('h3','','Неожиданные проблемы / Bug log'));
    const titleField=el('input');titleField.placeholder='Что произошло? Например: дверь не открывается';titleField.maxLength=160;
    const actual=el('textarea');actual.placeholder='Что получилось на самом деле?';actual.maxLength=1200;
    const expected=el('textarea');expected.placeholder='Как должно было работать?';expected.maxLength=600;
    const steps=el('textarea');steps.placeholder='Как повторить: 1… 2… 3…';steps.maxLength=1200;
    const severity=el('select');for(const [code,label] of [['medium','Средняя'],['low','Незначительная'],['high','Серьёзная'],['blocker','Блокер / вылет']] as const){
      const opt=el('option','',label);opt.value=code;severity.append(opt);
    }
    dialog.append(titleField,actual,expected,steps,severity);
    const add=el('button','','+ Добавить проблему');dialog.append(add);
    const issueList=el('div');dialog.append(issueList);
    const drawIssues=()=>{
      issueList.replaceChildren();
      state.unexpected.forEach((incident,i)=>{
        const row=el('div','tfqa-inc');
        const t=el('div','',String(i+1)+'. ['+incident.severity+'] '+incident.title);
        const del=el('button','','Удалить');del.addEventListener('click',()=>{state.unexpected.splice(i,1);persist();drawIssues();});
        row.append(t,del);issueList.append(row);
      });
    };
    add.addEventListener('click',()=>{
      const title=titleField.value.trim();if(!title){note('Сначала напиши, что произошло');titleField.focus();return;}
      state.unexpected.push({title,actual:actual.value,expected:expected.value,steps:steps.value,
       severity:severity.value as 'low'|'medium'|'high'|'blocker'});
      if(state.unexpected.length>40)state.unexpected.shift();
      persist();titleField.value='';actual.value='';expected.value='';steps.value='';drawIssues();note('Проблема записана');
    });drawIssues();
    dialog.append(el('h3','','Дополнительные заметки'));
    const notes=el('textarea');notes.placeholder='Что понравилось, что выглядит неправильно, что ожидал увидеть?';notes.value=state.notes;notes.maxLength=3000;
    notes.addEventListener('input',()=>{state.notes=notes.value;persist();});dialog.append(notes);
    const status=el('p','tfqa-muted','Отчёт не отправляется автоматически. Используй «Скопировать отчёт» или «Сохранить JSON».');
    status.id='tfqa-notice';dialog.append(status);
  }
  function hide():void{overlay.hidden=true;toggle.focus();}
  function show():void{enabled=true;toggle.hidden=false;storageSet(ENABLED,'1');
    // Leave the legacy Report panel so closing QA resumes the playable world.
    const host=(window as unknown as {__tf?:{state?:{panel?:string|null};command?:(cmd:unknown)=>void}}).__tf;
    if(host?.state?.panel==='report')host.command?.({type:'openPanel',panel:null});
    render();overlay.hidden=false;dialog.scrollTop=0;}
  toggle.addEventListener('pointerdown',(e)=>e.stopPropagation());
  toggle.addEventListener('pointerup',(e)=>e.stopPropagation());
  toggle.addEventListener('click',(e)=>{e.stopPropagation();overlay.hidden?show():hide();});
  overlay.addEventListener('pointerdown',e=>e.stopPropagation());
  overlay.addEventListener('pointerup',e=>e.stopPropagation());
  overlay.addEventListener('click',e=>e.stopPropagation());
  overlay.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});
  overlay.addEventListener('touchend',e=>e.stopPropagation(),{passive:true});
  document.addEventListener('keydown',e=>{if(!overlay.hidden&&e.key==='Escape'){e.stopImmediatePropagation();hide();}},true);
  window.addEventListener('tf:qa-open',show);
  if(new URLSearchParams(location.search).get('qa')==='1')show();
}
