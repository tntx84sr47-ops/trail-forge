/* REVIEW ONLY: copy to tests/e2e/mobile-critical-controls.spec.ts with Grok/Lead approval.
 * Requires real game at TF_APP. CDP touch, no click(force), no command used as the tested action.
 * Fresh disposable browser context per test. Test fixture state is explicitly separate from input.
 */
import {test,expect,type Page,type CDPSession} from '@playwright/test';
import {launch,tap,touch,swipe} from './helpers/touch';

const sizes=[{width:956,height:440},{width:874,height:402},{width:844,height:390}];
const state=(page:Page)=>page.evaluate(()=>{const s=(window as any).__tf.state;return {panel:s.panel,aiming:s.player.aiming,slot:s.hotbarIndex,tool:s.hotbar[s.hotbarIndex]};});
async function hit(page:Page,selector:string){
  const pt=await page.evaluate(sel=>{
    const e=Array.from(document.querySelectorAll<HTMLElement>(sel)).find(x=>!x.closest('[hidden]')&&getComputedStyle(x).visibility!=='hidden'&&x.getBoundingClientRect().width>1);
    if(!e)return {error:'not visible',selector:sel};
    const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,top=document.elementFromPoint(x,y);
    if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)return {error:'offscreen',selector:sel,rect:r.toJSON()};
    if(!top||!(top===e||e.contains(top)))return {error:'covered',selector:sel,top:top?.id||top?.className.toString(),rect:r.toJSON()};
    return {x,y};
  },selector);
  if(!('x' in pt)||typeof pt.x!=='number'||typeof pt.y!=='number')throw Error(JSON.stringify(pt));
  return {x:pt.x,y:pt.y};
}
async function tapHit(page:Page,cdp:CDPSession,selector:string){await tap(cdp,await hit(page,selector),60);}
async function panelIs(page:Page,name:string|null){await page.waitForFunction(p=>(window as any).__tf.state.panel===p,name,{timeout:8000});}
async function closePanel(page:Page,cdp:CDPSession){
 await tapHit(page,cdp,'#panel:not([hidden]) .pn-x, #panel:not([hidden]) .cm-close, #panel:not([hidden]) .dlg-x, #panel:not([hidden]) [data-hdone], #menu:not([hidden]) .pn-x');
 await panelIs(page,null);
}
async function menuReach(page:Page,cdp:CDPSession,name:string){
 const sel='#menu [data-m="'+name+'"]';
 for(let tries=0;tries<18;tries++){
   try{await hit(page,sel);return sel;}catch{}
   const q=await page.evaluate(s=>{
     const e=document.querySelector<HTMLElement>(s),sc=document.querySelector<HTMLElement>('#menu .pn-scroll');
     if(!e||!sc)return null;const a=e.getBoundingClientRect(),r=sc.getBoundingClientRect();
     return {x:r.x+r.width/2,top:r.y+12,bottom:r.bottom-12,direction:a.top<r.top?-1:1,before:sc.scrollTop};
   },sel);
   if(!q||q.bottom-q.top<25)throw Error('menu target unreachable '+name);
   const from={x:q.x,y:q.direction===1?q.bottom:q.top},to={x:q.x,y:q.direction===1?q.top:q.bottom};
   await swipe(cdp,from,to,10);
   await page.waitForTimeout(250);
   const after=await page.locator('#menu .pn-scroll').evaluate(e=>e.scrollTop);
   if(after===q.before)throw Error('touch menu scroll did not advance '+name);
 }
 throw Error('menu touch scroll budget exhausted '+name);
}
async function setup(page:Page,cdp:CDPSession){
 // Dismiss tutorial through real touch where shown; no removal of overlapping layers.
 const skip=page.locator('#tutSkip');
 if(await skip.isVisible())await tapHit(page,cdp,'#tutSkip');
 await panelIs(page,null);
}
for(const vp of sizes){
 test('P0 critical HUD controls '+vp.width+'x'+vp.height,async({},info)=>{
  test.setTimeout(120000);
  const {browser,page,cdp}=await launch(vp);
  try{
   await setup(page,cdp);
   await tapHit(page,cdp,'[data-act="bag"]');await panelIs(page,'inventory');
   await page.screenshot({path:info.outputPath('bag.png')});
   await closePanel(page,cdp);
   // Different nearby button immediately after close, not a second tap at close location.
   await tapHit(page,cdp,'[data-act="craft"]');await panelIs(page,'craft');
   await closePanel(page,cdp);
   await tapHit(page,cdp,'[data-act="bag"]');await panelIs(page,'inventory');await closePanel(page,cdp);
   await tapHit(page,cdp,'[data-act="menu"]');await panelIs(page,'pause');await closePanel(page,cdp);
   const lang=await page.locator('[data-act="lang"]').textContent();await tapHit(page,cdp,'[data-act="lang"]');
   await expect(page.locator('[data-act="lang"]')).not.toHaveText(lang??'');
   // Existing hotbar actual selection through a tap; item provisioning is fixture only.
   await page.evaluate(()=>{const s=(window as any).__tf.state;s.hotbar[0]='axe';s.hotbar[1]='dart_rifle';s.hotbarIndex=0;s.activeSlot=0;});
   await page.waitForTimeout(250);await tapHit(page,cdp,'#hotbar [data-h="1"]');
   await page.waitForFunction(()=>(window as any).__tf.state.hotbarIndex===1);
   expect((await state(page)).tool).toBe('dart_rifle');
   const aim=await hit(page,'[data-btn="aim"]'),fire=await hit(page,'[data-btn="fire"]');
   await page.evaluate(()=>{
     const w=window as any,s=w.__tf.state,old=new Set(s.projectiles.map((p:any)=>p.id));w.__uxShot=null;
     w.__uxTimer=setInterval(()=>{const p=s.projectiles.find((p:any)=>!old.has(p.id));if(p){w.__uxShot={id:p.id,kind:p.kind};clearInterval(w.__uxTimer);}},5);
   });
   // Real independent finger holds Aim; second presses Fire. No __tf.command aim/fire.
   await touch(cdp,'touchStart',[{...aim,id:11}]);
   await page.waitForFunction(()=>(window as any).__tf.state.player.aiming===true,null,{timeout:5000});
   await touch(cdp,'touchStart',[{...aim,id:11},{...fire,id:12}]);
   await page.waitForFunction(()=>!!(window as any).__uxShot,null,{timeout:5000});
   expect(await page.evaluate(()=>(window as any).__uxShot.kind)).toBe('dart');
   await touch(cdp,'touchEnd',[]);
   await page.waitForFunction(()=>!(window as any).__tf.state.player.aiming,null,{timeout:5000});
   await page.screenshot({path:info.outputPath('aim-fire.png')});
  }finally{
   await page.evaluate(()=>clearInterval((window as any).__uxTimer)).catch(()=>{});
   await touch(cdp,'touchCancel',[]).catch(()=>{});
   await browser.close();
  }
 });
 test('P0 actual menu and window reachability '+vp.width+'x'+vp.height,async({},info)=>{
  test.setTimeout(600000);
  const {browser,page,cdp}=await launch(vp);
  const panels=['together','report','whatsnew','chat','parental','photo','cart','market','exchange','skills','science','controls','craft','craftmap','hero','build','journal','album'];
  const errors:string[]=[];
  try{
   await setup(page,cdp);
   for(const name of panels){
    try{
     await tapHit(page,cdp,'[data-act="menu"]');await panelIs(page,'pause');
     await tapHit(page,cdp,await menuReach(page,cdp,name));await panelIs(page,name);
     // Critical footer and close: real hit-testing, not just rectangle presence.
     const foot=await page.evaluate(()=>Array.from(document.querySelectorAll<HTMLElement>('#panel:not([hidden]) .pn-foot button,#panel:not([hidden]) .dlg-foot button,#panel:not([hidden]) .hp-foot button')).filter(e=>!e.closest('[hidden]')&&!e.matches(':disabled')&&e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {text:e.textContent,ok:r.left>=-.5&&r.top>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5&&!!top&&(top===e||e.contains(top))};}));
     expect(foot.filter(x=>!x.ok),name+' footer').toEqual([]);
     await page.screenshot({path:info.outputPath(name+'.png')});
     await closePanel(page,cdp);
    }catch(e){errors.push(name+': '+String(e));await page.screenshot({path:info.outputPath(name+'-FAIL.png')});break;}
   }
   expect(errors,errors.join('\n')).toEqual([]);
  }finally{await browser.close();}
 });
}
