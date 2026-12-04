import {audioEngine} from './engine';
import {SOUND_NAMES,synthesize,type SoundName} from './bank';
import {DRY_FOLEY_NAMES,foleyMetrics} from './bank/foley';
import type {Sfx} from './sfx';
import type {Ambience} from './ambience';
const KEY='tf_audio_a2_reviews_v1';
type Review={vote:''|'👍'|'👎';note:string};
export function parseReviews(raw:string|null):Partial<Record<SoundName,Review>>{
  const result:Partial<Record<SoundName,Review>>={};try{const obj=raw?JSON.parse(raw):{};for(const n of SOUND_NAMES){const v=obj?.[n];if(v&&typeof v.note==='string'&&['','👍','👎'].includes(v.vote))result[n]={vote:v.vote,note:v.note.slice(0,180)};}}catch{/* invalid storage */}return result;
}
export function reviewReport(reviews:Partial<Record<SoundName,Review>>):string{
  return SOUND_NAMES.flatMap(n=>{const r=reviews[n];return r&&(r.vote||r.note.trim())?[`${n}: ${r.vote||'unrated'}: ${r.note.trim().replace(/\s+/g,' ')}`]:[];}).join('\n');
}
function readReviews(){try{return parseReviews(localStorage.getItem(KEY));}catch{return {};}}
/** Lab is deliberately English-only, per A2. Locale argument retained for A1 integration. */
export function mountAudioLab(_sfx:Sfx,ambience:Ambience,_locale:'ru'|'en'):void{
  const root=document.createElement('main');root.id='audio-lab';root.style.cssText='position:fixed;inset:0;z-index:2147483647;overflow:auto;background:#18261e;color:#f3e4cc;padding:16px;font:16px system-ui;touch-action:pan-y';
  const h=document.createElement('h1');h.textContent='Audio Lab — A2';root.append(h);
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Tap Play. Rate the sound after listening.';root.append(status);
  const reviews=readReviews();const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(reviews));}catch{/* private storage */}};
  let hardcore=false,weather:'clear'|'rain'|'storm'|'fog'='clear',tod=.5,water=true,volume=.25;
  const profile=()=>{const st=(window as unknown as {__tf?:{state?:{parental?:{profile?:string;hardcoreUnlocked?:boolean};familyMode?:boolean}}}).__tf?.state;return {adult:st?.parental?.profile==='adult',allowed:st?.parental?.profile==='adult'&&!!st.parental.hardcoreUnlocked&&!st.familyMode};};
  const button=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:44px;min-width:44px;background:#604727;border:1px solid #c8a366;color:#fff;border-radius:8px;margin:3px;padding:8px 12px;touch-action:manipulation';b.onclick=fn;return b;};
  const unlock=async()=>{await ambience.ensure();const p=profile();if(!p.allowed)hardcore=false;audioEngine.configure(volume,false,true,false,hardcore&&p.allowed,p.adult);};
  const toolbar=document.createElement('div');toolbar.style.cssText='position:sticky;top:-16px;background:#18261e;z-index:1;padding:8px 0;border-bottom:1px solid #526052';
  const tally=document.createElement('span');const update=()=>{let up=0,down=0;for(const r of Object.values(reviews)){if(r?.vote==='👍')up++;if(r?.vote==='👎')down++;}tally.textContent=` ${up} liked · ${down} disliked · ${up+down}/${SOUND_NAMES.length} rated`;};update();
  const mode=button('Family',()=>{if(!profile().allowed){status.textContent='Hardcore requires an unlocked adult profile in the game.';return;}hardcore=!hardcore;mode.textContent=hardcore?'Hardcore':'Family';void import('./a3-player').then(({a3Player})=>{const p=profile();a3Player.setPolicy({family:!hardcore||!p.allowed,adult:p.adult,hardcoreUnlocked:p.allowed,battery:false,muted:false});});void unlock();});
  toolbar.append(mode,button('Copy report',()=>{const report=reviewReport(reviews)+'\n\nT-32 metrics @24kHz (variant 0):\n'+DRY_FOLEY_NAMES.map(n=>{const m=foleyMetrics(synthesize(n as SoundName,0),24000);return n+': peak='+m.peak.toFixed(3)+' RMS='+m.rms.toFixed(3)+' flatness='+m.flatness.toFixed(3)+' tail='+m.tailDb.toFixed(1)+'dB';}).join('\n');const fallback=()=>{const box=document.createElement('textarea');box.value=report;box.readOnly=true;box.style.cssText='width:100%;height:160px';toolbar.append(box);box.focus();box.select();status.textContent='Select and copy the report.';};if(navigator.clipboard?.writeText)void navigator.clipboard.writeText(report).then(()=>{status.textContent='Report copied.';},fallback);else fallback();}),tally);root.append(toolbar);
  const presets=document.createElement('div');for(const [name,time,w] of [['Day',.5,'clear'],['Sunset',.76,'clear'],['Night',.95,'clear'],['Storm',.5,'storm']] as const)presets.append(button(name,()=>{tod=time;weather=w;void unlock().then(()=>{ambience.previewMusic(hardcore);});}));root.append(presets);
  const space=document.createElement('div');for(const [name,label] of [['field','Field'],['forest','Forest'],['water','Lake'],['inside','Indoors']] as const)space.append(button(label,()=>{void unlock().then(()=>{ambience.setEnvironment(name);status.textContent=label;});}));root.append(space);
  const range=document.createElement('input');range.type='range';range.min='0';range.max='.25';range.step='.01';range.value='.25';range.setAttribute('aria-label','Volume');range.oninput=()=>{volume=Number(range.value);audioEngine.setMaster(volume);};root.append(range);
  const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=true;check.onchange=()=>{water=check.checked;};label.append(check,'Near water');root.append(label);
  window.setInterval(()=>ambience.sync({mapId:'florida',weather,timeOfDay:tod,season:'wet',nearWater:water}),250);
  for(const name of SOUND_NAMES){
    const row=document.createElement('section');row.style.cssText='border-bottom:1px solid #526052;padding:9px 0';const title=document.createElement('code');title.textContent=name;row.append(title);
    const controls=document.createElement('div');controls.style.cssText='display:flex;align-items:center;gap:4px';
    const current=reviews[name]??{vote:'',note:''};
    const play=button('Play',()=>{
      // A single preview must not wait for three unrelated ambience-bed buffers.
      // Report success only when WebAudio actually schedules the selected source.
      status.textContent='Preparing '+name+'…';
      void (async()=>{
        await audioEngine.ensure();
        const p=profile();
        if(!p.allowed)hardcore=false;
        if(((name==='animal-wolf'||name==='music-pad-tension')&&!hardcore)||(name==='low-hp-heartbeat'&&!p.adult)){
          status.textContent='Restricted to an eligible adult profile.';return;
        }
        audioEngine.configure(volume,false,true,false,hardcore&&p.allowed,p.adult);
        if(audioEngine.ctx?.state!=='running'){status.textContent='Audio unavailable: tap again to unlock.';return;}
        const buffer=await audioEngine.prepare(name);
        if(!buffer){status.textContent='Could not prepare '+name+'.';return;}
        status.textContent=audioEngine.play(name)?name:'Could not start '+name+'. Try again.';
      })().catch(err=>{status.textContent='Audio preview error: '+(err instanceof Error?err.message:String(err));});
    });
    const vote=(value:'👍'|'👎')=>{current.vote=current.vote===value?'':value;reviews[name]=current;save();up.setAttribute('aria-pressed',String(current.vote==='👍'));down.setAttribute('aria-pressed',String(current.vote==='👎'));up.style.background=current.vote==='👍'?'#396c44':'#604727';down.style.background=current.vote==='👎'?'#8b4340':'#604727';update();};
    const up=button('👍',()=>vote('👍')),down=button('👎',()=>vote('👎'));up.setAttribute('aria-label',`Like ${name}`);down.setAttribute('aria-label',`Dislike ${name}`);up.setAttribute('aria-pressed',String(current.vote==='👍'));down.setAttribute('aria-pressed',String(current.vote==='👎'));if(current.vote==='👍')up.style.background='#396c44';if(current.vote==='👎')down.style.background='#8b4340';
    const note=document.createElement('input');note.type='text';note.maxLength=180;note.placeholder='Short note';note.value=current.note;note.setAttribute('aria-label',`Note for ${name}`);note.style.cssText='display:block;box-sizing:border-box;width:100%;min-height:44px;margin:4px 0;font-size:16px;color:#fff;background:#26362b;border:1px solid #75836d;border-radius:6px;padding:8px';note.oninput=()=>{current.note=note.value;reviews[name]=current;save();};controls.append(play,up,down);row.append(controls,note);root.append(row);
  }
  document.body.append(root);
  void Promise.all([import('./a3-lab'),import('./a3-player')]).then(([lab,{a3Player}])=>lab.mountA3Lab(root,async()=>{await unlock();const p=profile();a3Player.setPolicy({family:!hardcore||!p.allowed,adult:p.adult,hardcoreUnlocked:p.allowed,battery:false,muted:false});}));
}
