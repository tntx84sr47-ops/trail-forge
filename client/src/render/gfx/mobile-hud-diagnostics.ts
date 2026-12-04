/** MOBILE-SAFETY read-only inspector. No game commands, no synthetic activation,
 * no CSS/layout changes. Invoke after an actual touch or when a panel opens. */
export interface UiIssue {kind:'offscreen'|'occluded'|'small-target'|'horizontal-overflow'|'no-scroll-range'|'missing-close';element:string;detail:string}
const selector='button, [role="button"], .hb, #minimapWrap, input, select, textarea, a[href]';
const critical='[data-act], [data-btn], .hb, #minimapWrap, .pn-x, .cm-close, .dlg-x, [data-hdone], .pn-foot button, .dlg-foot button, .hp-foot button';
const label=(el:Element)=>el.id?'#'+el.id:el.tagName.toLowerCase()+['data-act','data-btn','data-m','data-inv','data-hb','data-x','aria-label'].filter(k=>el.hasAttribute(k)).map(k=>'['+k+'='+JSON.stringify(el.getAttribute(k))+']').join('')+(el.classList.length?'.'+Array.from(el.classList).slice(0,2).join('.'):'');
function visible(e:Element){
  if(e.closest('[hidden],[inert]'))return false;
  const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;
  for(let p:Element|null=e;p;p=p.parentElement){const c=getComputedStyle(p);if(c.display==='none'||c.visibility==='hidden'||Number(c.opacity)===0)return false;}
  return true;
}
function scrollAncestor(e:Element){
  for(let p=e.parentElement;p&&p.id!=='hud';p=p.parentElement){
    const c=getComputedStyle(p);
    if(/auto|scroll/.test(c.overflowY)&&p.scrollHeight>p.clientHeight+2)return p;
  }
  return null;
}
export function inspectMobileHud(root:HTMLElement=document.getElementById('hud')!){
  if(!root)return {error:'HUD missing',issues:[] as UiIssue[],controls:[]};
  const v=window.visualViewport;
  const bounds={left:v?.offsetLeft??0,top:v?.offsetTop??0,right:(v?.offsetLeft??0)+(v?.width??innerWidth),bottom:(v?.offsetTop??0)+(v?.height??innerHeight)};
  // A real DOM probe reads actual iOS safe-area environment variables. Chromium normally reports zero.
  const probe=document.createElement('div');probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);const c=getComputedStyle(probe),insets={left:parseFloat(c.paddingLeft)||0,right:parseFloat(c.paddingRight)||0,top:parseFloat(c.paddingTop)||0,bottom:parseFloat(c.paddingBottom)||0};probe.remove();
  const safe={left:bounds.left+insets.left,top:bounds.top+insets.top,right:bounds.right-insets.right,bottom:bounds.bottom-insets.bottom};
  const issues:UiIssue[]=[],controls:{element:string;rect:{x:number;y:number;w:number;h:number};top:string|null;enabled:boolean;covered:boolean;scrollable:boolean}[]=[];
  const panel=root.querySelector<HTMLElement>('#panel'),menu=root.querySelector<HTMLElement>('#menu');
  const active=panel&&!panel.hidden?panel:menu&&!menu.hidden?menu:null;
  const add=(kind:UiIssue['kind'],el:Element,detail:string)=>issues.push({kind,element:label(el),detail});
  for(const e of Array.from((active??root).querySelectorAll<HTMLElement>(selector))){
    if(!visible(e))continue;
    if(e.closest('.hb')&& !e.matches('.hb'))continue;
    const r=e.getBoundingClientRect(),scroll=scrollAncestor(e),enabled=!e.matches(':disabled,[aria-disabled="true"]');
    const isCritical=e.matches(critical);
    const outside=r.left<safe.left-1||r.top<safe.top-1||r.right>safe.right+1||r.bottom>safe.bottom+1;
    // Offscreen rows inside a genuinely scrollable container are expected, not a false alarm.
    if(outside&&(isCritical||!scroll))add('offscreen',e,JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height}));
    const x=r.left+r.width/2,y=r.top+r.height/2;
    const top=document.elementFromPoint(x,y);
    const inScroll=scroll?(()=>{const b=scroll.getBoundingClientRect();return x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;})():true;
    const centerOnScreen=x>=safe.left&&x<=safe.right&&y>=safe.top&&y<=safe.bottom;
    const covered=enabled&&centerOnScreen&&inScroll&&(!top||(top!==e&&!e.contains(top)));
    if(covered)add('occluded',e,'center hit '+(top?label(top):'nothing'));
    if(enabled&&isCritical&&(r.width<43.5||r.height<43.5))add('small-target',e,Math.round(r.width)+'x'+Math.round(r.height));
    controls.push({element:label(e),rect:{x:r.x,y:r.y,w:r.width,h:r.height},top:top?label(top):null,enabled,covered,scrollable:!!scroll});
  }
  if(active){
    const r=active.getBoundingClientRect();
    if(active.id==='panel'&&(r.left<safe.left-1||r.right>safe.right+1||r.top<safe.top-1||r.bottom>safe.bottom+1))add('offscreen',active,'panel outer bounds');
    const closers=Array.from(active.querySelectorAll('.pn-x,.cm-close,.dlg-x,[data-hdone],[data-x],[data-m="resume"]')).filter(visible);
    if(!closers.length)add('missing-close',active,'no visible close/resume');
    for(const e of Array.from(active.querySelectorAll<HTMLElement>('.pn-scroll,.dlg-scroll,.hp-body,.cs-list,.cs-dscroll,.trade-cols,.menu-card,.mk-xwrap,.grid'))){
      if(!visible(e))continue;
      const cs=getComputedStyle(e);
      if(e.scrollWidth>e.clientWidth+3&&!/auto|scroll/.test(cs.overflowX))add('horizontal-overflow',e,(e.scrollWidth-e.clientWidth)+'px clipped');
      if(e.scrollHeight>e.clientHeight+3&&!/auto|scroll|visible/.test(cs.overflowY))add('no-scroll-range',e,(e.scrollHeight-e.clientHeight)+'px clipped');
    }
  }
  return {viewport:{width:innerWidth,height:innerHeight,visualScale:v?.scale??1,insets},safe,panel:active?.id??null,issues,controls};
}
