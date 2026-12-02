import {audioEngine} from './engine';
import {SOUND_NAMES} from './bank';
import type {Sfx} from './sfx';
import type {Ambience} from './ambience';
/** The caller supplies the real locale via client/src/i18n.getLocale(). */
export function mountAudioLab(sfx:Sfx,ambience:Ambience,locale:'ru'|'en'):void{
  const tr=(en:string,ru:string)=>locale==='ru'?ru:en;
  const root=document.createElement('main');root.id='audio-lab';root.style.cssText='position:fixed;inset:0;z-index:2147483647;overflow:auto;background:#18261e;color:#f3e4cc;padding:16px;font:16px system-ui;touch-action:pan-y';
  const h=document.createElement('h1');h.textContent=tr('Audio laboratory','Аудиолаборатория');root.append(h);
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent=tr('Tap Play to unlock audio.','Нажмите «Играть», чтобы включить звук.');root.append(status);
  let hardcore=false,weather:'clear'|'rain'|'storm'|'fog'='clear',tod=.5,water=true,volume=.25;
  const button=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:44px;background:#604727;border:1px solid #c8a366;color:#fff;border-radius:8px;margin:4px;padding:8px 14px';b.onclick=fn;return b;};
  const unlock=async()=>{await ambience.ensure();audioEngine.configure(volume,false,true,false,hardcore);};
  const mode=button(tr('Family (lab)','Семейный (лаборатория)'),()=>{hardcore=!hardcore;mode.textContent=hardcore?tr('Hardcore (lab)','Хардкор (лаборатория)'):tr('Family (lab)','Семейный (лаборатория)');void unlock();});root.append(mode);
  const presets=document.createElement('div');
  for(const [name,rus,time,w]of [['Day','День',.5,'clear'],['Sunset','Закат',.76,'clear'],['Night','Ночь',.95,'clear'],['Storm','Шторм',.5,'storm']] as const)presets.append(button(tr(name,rus),()=>{tod=time;weather=w;void unlock().then(()=>{ambience.previewMusic(hardcore);});}));root.append(presets);
  const space=document.createElement('div');
  for(const [name,en,rus] of [['field','Field','Поле'],['forest','Forest','Лес'],['water','Lake','Озеро'],['inside','Indoors','В доме']] as const)space.append(button(tr(en,rus),()=>{void unlock().then(()=>{ambience.setEnvironment(name);status.textContent=tr(en,rus);});}));
  root.append(space);
  const range=document.createElement('input');range.type='range';range.min='0';range.max='.25';range.step='.01';range.value='.25';range.setAttribute('aria-label',tr('Volume','Громкость'));range.oninput=()=>{volume=Number(range.value);audioEngine.setMaster(volume);};root.append(range);
  const label=document.createElement('label');const check=document.createElement('input');check.type='checkbox';check.checked=true;check.onchange=()=>{water=check.checked;};label.append(check,tr('Near water','У воды'));root.append(label);
  window.setInterval(()=>ambience.sync({mapId:'florida',weather,timeOfDay:tod,season:'wet',nearWater:water}),250);
  for(const name of SOUND_NAMES){const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #526052;gap:6px';const span=document.createElement('code');span.textContent=name;row.append(span,button(tr('Play','Играть'),()=>{void unlock().then(()=>{sfx.play(name);status.textContent=name==='animal-wolf'&&!hardcore?tr('Hardcore only','Только хардкор'):name;});}));root.append(row);}
  document.body.append(root);
}
