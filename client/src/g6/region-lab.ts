import {REGION_IDS,PROFILES,regionModel,setRegionState,type RegionId} from './region-model';
interface RegionLabView {stats(): {ready:boolean;cards:number;decals:number;drawCallsEstimate:number;trianglesUpper:number}}
/** Dev-only in-game panel; caller must gate import behind ?regionlab=1. Not a quest editor. */
export function mountRegionLab(view:RegionLabView, position:()=>{x:number;z:number;mapId:'moontrail'|'florida'},calls:()=>number):()=>void {
 const host=document.createElement('div');host.setAttribute('aria-label','G6 region lab');host.style.cssText='position:fixed;left:max(12px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));z-index:2000;padding:10px;max-width:min(330px,44vw);background:#202331e8;color:#fff4d9;border:1px solid #afa08c;border-radius:12px;font:12px system-ui;display:grid;gap:6px;touch-action:manipulation';
 const title=document.createElement('strong');title.textContent='G6 / Region lab';host.append(title);
 const select=document.createElement('select');select.style.cssText='min-height:34px;font:inherit';for(const id of REGION_IDS){const o=document.createElement('option');o.value=id;o.textContent=PROFILES[id].ru;select.append(o);}host.append(select);
 const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:5px';host.append(row);const range=document.createElement('input');range.type='range';range.min='0';range.max='1';range.step='.005';range.value='0';range.setAttribute('aria-label','Clearing progress');range.style.cssText='width:100%;height:32px';host.append(range);
 const stat=document.createElement('output');stat.style.cssText='font:11px monospace;white-space:pre-line';host.append(stat);let selected:RegionId='crossroads',playing=false;
 const button=(label:string,action:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:32px;padding:4px 8px;border-radius:6px;font:inherit';b.addEventListener('click',action);row.append(b);};
 const place=()=>{selected=select.value as RegionId;const p=position();regionModel.reset();regionModel.configure(p.mapId,[{id:selected,x:p.x,z:p.z,radius:48,lanternX:p.x-12,lanternZ:p.z,mapId:p.mapId}]);setRegionState(selected,'murk',0);range.value='0';playing=false;};
 const change=(s:'murk'|'clear')=>{playing=false;setRegionState(selected,s,s==='murk'?0:1);range.value=s==='murk'?'0':'1';};
 button('Хмарь',()=>change('murk'));button('Очищено',()=>change('clear'));button('18 s',()=>{setRegionState(selected,'murk',0);setRegionState(selected,'clearing');playing=true;});button('Перецентрировать',place);
 select.addEventListener('change',place);range.addEventListener('input',()=>{playing=false;setRegionState(selected,'clearing',Number(range.value));});
 const saved=regionModel.definitions.map(b=>({...b})),map=regionModel.mapId,states=REGION_IDS.map(id=>[id,regionModel.status(id)] as const);place();document.body.append(host);
 const timer=window.setInterval(()=>{const st=regionModel.status(selected),v=view.stats();if(playing&&st){range.value=String(st.progress);if(st.state==='clear')playing=false;}stat.textContent=`${st?.state??'-'}  ${Math.round((st?.progress??0)*100)}%\nGPU cards ${v.cards} / decals ${v.decals}\nLayer calls estimate ${v.drawCallsEstimate}; whole frame ${calls()}\nTexture ${v.ready?'ready':'loading / error'}`;},150);
 return ()=>{clearInterval(timer);host.remove();regionModel.reset();regionModel.configure(map,saved);for(const [id,state] of states)if(state)setRegionState(id,state.state,state.progress);};
}
