import './mobile-safety.css';
import {layoutCombat,type CombatId,type Rect} from './mobile-combat-layout.mjs';
import {inspectMobileHud} from './mobile-hud-diagnostics';

const validIds=new Set<string>(['action','aim','fire','jump','crouch','party']);
const rect=(r:DOMRect):Rect=>({x:r.left,y:r.top,w:r.width,h:r.height});
const shown=(e:HTMLElement)=>!e.hidden&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().width>0;
const reserves=['.top-actions','#minimapWrap','#hotbar','#tutorial','#worldPrompt','#nativeBar','#gatherBar','.q1-foot','.q1-scene','.story-card','.story-prompt'];
/**
 * Opt-in candidate: attach only after existing HUD is mounted and after the
 * Lead's gesture fixes. No commands or event suppression. Does not persist
 * or overwrite the legacy custom layout; existing edit mode is authoritative.
 */
export function createMobileSafety(root:HTMLElement){
  const combat=root.querySelector<HTMLElement>('#combat');
  if(!combat)throw Error('mobile safety: missing combat');
  let disposed=false,lastSignature='',result:ReturnType<typeof layoutCombat>|null=null;
  const elements=Array.from(combat.querySelectorAll<HTMLElement>('.orb[data-btn]')).filter(e=>validIds.has(e.dataset.btn??''));
  const initialSize=new Map(elements.map(e=>[e,e.offsetWidth||52]));
  const clear=()=>{root.classList.remove('mobile-combat-managed');for(const e of elements){delete e.dataset.msPlaced;for(const k of ['x','y','w','h'])e.style.removeProperty('--ms-'+k);}};
  root.classList.add('mobile-safe');
  /** Called on resize/orientation, toolbar visibility, scale/left hand changes and layout edit completion.
   * Not in the render loop: this intentionally reads DOM geometry and uses a bounded solver. */
  function refresh(){
    if(disposed)return null;
    if(root.classList.contains('layout-edit')||root.classList.contains('portrait-blocked')||root.classList.contains('panel-open')){
      clear();lastSignature='';return null;
    }
    // Preserve the original layout as preference. Do not compound overrides.
    clear();
    const bounds=combat!.getBoundingClientRect(),sx=bounds.width/(combat!.offsetWidth||1),sy=bounds.height/(combat!.offsetHeight||1);
    if(!Number.isFinite(sx)||!Number.isFinite(sy)||sx<=0||sy<=0)return null;
    const vv=window.visualViewport;
    // Zoomed viewport coordinates cannot be mapped reliably via this simple CSS adapter.
    if(vv&&Math.abs(vv.scale-1)>.01)return null;
    const probe=document.createElement('div');probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.append(probe);const c=getComputedStyle(probe),insets={left:parseFloat(c.paddingLeft)||0,right:parseFloat(c.paddingRight)||0,top:parseFloat(c.paddingTop)||0,bottom:parseFloat(c.paddingBottom)||0};probe.remove();
    const reserved:Rect[]=[];
    for(const s of reserves)for(const e of Array.from(root.querySelectorAll<HTMLElement>(s)))if(shown(e)){
      const b=e.getBoundingClientRect();if(b.height>0&&b.width>0)reserved.push(rect(b));
    }
    // Preserve actual visible hit target dimensions; buttons hidden by tool state remain hidden.
    const buttons=elements.filter(shown).map(e=>{const b=e.getBoundingClientRect();return{id:e.dataset.btn as CombatId,size:Math.max(b.width,b.height,Math.min(44,initialSize.get(e)??44)),preferred:{x:b.left+b.width/2,y:b.top+b.height/2}};});
    if(!buttons.length)return null;
    const input={viewport:{x:vv?.offsetLeft??0,y:vv?.offsetTop??0,w:vv?.width??innerWidth,h:vv?.height??innerHeight},insets,leftHand:root.classList.contains('left-hand'),buttons,reserved};
    const signature=JSON.stringify(input);
    if(signature!==lastSignature){result=layoutCombat(input);lastSignature=signature;}
    if(!result?.ok){root.dataset.mobileLayout=result?.reason??'unavailable';return result;}
    root.dataset.mobileLayout='fit';root.classList.add('mobile-combat-managed');
    for(const b of result.buttons){
      const e=elements.find(el=>el.dataset.btn===b.id);if(!e)continue;
      e.dataset.msPlaced='1';e.style.setProperty('--ms-x',(b.x-bounds.left)/sx+'px');
      e.style.setProperty('--ms-y',(b.y-bounds.top)/sy+'px');e.style.setProperty('--ms-w',b.w/sx+'px');e.style.setProperty('--ms-h',b.h/sy+'px');
    }
    return result;
  }
  return {refresh,inspect:()=>inspectMobileHud(root),dispose(){if(disposed)return;disposed=true;clear();root.classList.remove('mobile-safe');delete root.dataset.mobileLayout;}};
}
