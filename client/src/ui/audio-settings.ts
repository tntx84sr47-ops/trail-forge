import type {Game} from '@shared/types.ts';
import {inQuietHours} from '@shared/parental.ts';
import {getLocale} from '../i18n';
import {audioEngine} from '../audio/engine';
import {saveMix,type AudioMix} from '../audio/mix';
/** Inject into the real existing settings/menu container. The existing master/mute
 * fields remain authoritative in state.audio. Only the other buses are local prefs. */
export function mountAudioSettings(el:HTMLElement,game:Game):void{
  if(el.querySelector('[data-audio-settings]'))return;
  const old=el.querySelector<HTMLInputElement>('#vol');if(!old)return;
  const anchor=old.closest('label');if(!anchor)return;
  const locale=getLocale(),tr=(en:string,ru:string)=>locale==='ru'?ru:en;
  const section=document.createElement('section');section.dataset.audioSettings='1';section.style.cssText='display:grid;gap:10px;padding:12px;border:1px solid #a88348;border-radius:9px;background:#273022;color:#f3e4cc;';
  const title=document.createElement('strong');title.textContent=tr('Sound settings','Настройки звука');section.append(title);
  const mix=audioEngine.getMix();
  const updateMaster=(master:number,muted:boolean)=>{
    const s=game.state,q=inQuietHours(s.parental),v=Math.min(q?.25:1,Math.max(0,master));
    game.command({type:'setAudio',master:v,muted});audioEngine.configure(v,muted,q,s.batterySaver,s.parental.profile==='adult'&&s.parental.hardcoreUnlocked&&!s.familyMode);
  };
  const addRange=(name:string,value:number,onInput:(value:number)=>void,max=1)=>{
    const label=document.createElement('label');label.style.cssText='display:grid;grid-template-columns:1fr auto;align-items:center;gap:6px;';
    const span=document.createElement('span');span.textContent=name;const out=document.createElement('output');
    const input=document.createElement('input');input.type='range';input.min='0';input.max=String(max*100);input.step='1';input.value=String(Math.round(Math.min(max,value)*100));input.setAttribute('aria-label',name);input.style.cssText='grid-column:1/-1;width:100%;min-height:28px;accent-color:#bd9959;';
    out.value=input.value+'%';input.addEventListener('input',()=>{out.value=input.value+'%';onInput(Number(input.value)/100);});label.append(span,out,input);section.append(label);return input;
  };
  const master=addRange(tr('Master','Общая громкость'),game.state.audio.master,v=>updateMaster(v,game.state.audio.muted),inQuietHours(game.state.parental)?.45:1);
  const controls:readonly [keyof AudioMix,string,string][]=[['music','Music','Музыка'],['effects','Effects','Эффекты'],['ambience','Ambience','Окружение']];
  for(const [key,en,ru]of controls)addRange(tr(en,ru),mix[key],v=>{mix[key]=v;audioEngine.setMix(mix.effects,mix.music,mix.ambience);saveMix(mix);});
  const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;';
  const button=(s:string)=>{const b=document.createElement('button');b.type='button';b.textContent=s;b.style.cssText='flex:1;min-height:44px;padding:8px 12px;background:#69482b;border:1px solid #c6a267;border-radius:8px;color:#fff;';row.append(b);return b;};
  const mute=button('');const renderMute=()=>{mute.textContent=game.state.audio.muted?tr('Unmute','Включить звук'):tr('Mute','Без звука');mute.setAttribute('aria-pressed',String(game.state.audio.muted));};renderMute();
  mute.onclick=()=>{updateMaster(Number(master.value)/100,!game.state.audio.muted);renderMute();};
  const test=button(tr('Test sound','Проверить звук'));test.onclick=()=>{void audioEngine.ensure().then(()=>{updateMaster(Number(master.value)/100,game.state.audio.muted);audioEngine.play('ui-click');});};
  section.append(row);
  if(inQuietHours(game.state.parental)){const note=document.createElement('small');note.textContent=tr('Quiet hours: maximum 25%.','Тихие часы: максимум 25%.');section.append(note);}
  anchor.hidden=true;anchor.after(section);
}
