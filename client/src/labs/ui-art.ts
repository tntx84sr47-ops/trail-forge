/** Review the actual icon source at phone and desktop sizes. No gameplay, state or network. */
import {ART_ICONS,artIcon,type ArtIcon} from '../render/gfx/ui-art-icons';
export function mountUiArtLab(){
 const root=document.createElement('main');root.style.cssText='position:fixed;inset:0;z-index:99999;background:#15231f;color:#f0e4cc;overflow:auto;font:14px system-ui;padding:12px;box-sizing:border-box';
 const head=document.createElement('div');head.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px';
 const body=document.createElement('section');body.style.cssText='display:grid;gap:8px;max-width:1440px;margin:auto';
 root.append(head,body);document.body.append(root);
 document.getElementById('game-canvas')?.setAttribute('hidden','');document.getElementById('ui-root')?.setAttribute('hidden','');
 let mode:'sheet'|'storage'|'gear'|'quests'='sheet',size=48,desktop=false;
 const button=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.style.cssText='min-height:44px;padding:6px 12px;border:1px solid #a79a76;border-radius:8px;background:#2b4036;color:#f4e8ce';b.onclick=fn;head.append(b);};
 const names:Record<ArtIcon,string>={shield:'Защита',take:'Взять',freight:'Отправить',better:'Лучше',different:'Иное',locked:'Закрыто',broken:'Сломано',main:'Главный',side:'Побочный',done:'Готово',recap:'История',hero:'Снаряжение'};
 function card(id:ArtIcon,caption=names[id],s=size){
  const item=document.createElement('div');item.style.cssText='min-height:64px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px;padding:8px;border:1px solid #4a5d50;background:#23352f;border-radius:9px;color:#e1d4b4;text-align:center';
  item.innerHTML=artIcon(id,s);const label=document.createElement('span');label.textContent=caption;item.append(label);return item;
 }
 function render(){
  body.replaceChildren();body.style.gridTemplateColumns=mode==='sheet'?'repeat(auto-fit,minmax(100px,1fr))':mode==='gear'?'repeat(3,minmax(0,1fr))':'repeat(2,minmax(0,1fr))';
  body.style.maxWidth=desktop?'1100px':'956px';
  if(mode==='sheet')for(const k of Object.keys(ART_ICONS) as ArtIcon[])body.append(card(k));
  else if(mode==='storage'){body.append(card('take','Взять',64),card('freight','Отправить',64));}
  else if(mode==='gear'){const left=document.createElement('div'),right=document.createElement('div');left.style.display=right.style.display='grid';left.style.gap=right.style.gap='8px';left.append(card('better'),card('different'));right.append(card('locked'),card('broken'));body.append(left,card('hero','',desktop?160:112),right);}
  else for(const k of ['main','side','done','recap'] as const)body.append(card(k));
 }
 for(const k of ['sheet','storage','gear','quests'] as const)button(k,()=>{mode=k;render();});
 button('24 / 48 px',()=>{size=size===48?24:48;render();});
 button('Mac / iPhone',()=>{desktop=!desktop;render();});
 render();
}
