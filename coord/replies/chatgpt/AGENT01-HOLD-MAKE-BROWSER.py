import asyncio, json, pathlib, subprocess, re
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).parent
src=(ROOT/'hold-make.ts').read_text()
assert subprocess.check_output(['git','hash-object',str(ROOT/'hold-make.ts')],text=True).strip()=='9c0f2903e992305d3ca7833da07e8847434b3c55'
def one(s,a,b):
    assert s.count(a)==1
    return s.replace(a,b)
def proposal(s):
    s=one(s,"    timer = null;\n  };\n  btn.addEventListener('pointerdown'",'''    timer = null;
    window.removeEventListener('tf-qa-input-open', interrupt);
    window.removeEventListener('blur', interrupt);
    window.removeEventListener('pagehide', interrupt);
    document.removeEventListener('visibilitychange', visibility);
  };
  const interrupt = (): void => {
    if (timer !== null) fired = true;
    clear();
  };
  const visibility = (): void => { if (document.hidden) interrupt(); };
  btn.addEventListener('pointerdown' '''.rstrip())
    s=one(s,"    timer = setTimeout(() => {\n      timer = null;\n      fired = true;\n      onHold();\n    }, ms);",'''    if (!btn.isConnected || document.hidden || document.getElementById('qaOverlay')?.hidden === false) {
      fired = true;
      return;
    }
    window.addEventListener('tf-qa-input-open', interrupt);
    window.addEventListener('blur', interrupt);
    window.addEventListener('pagehide', interrupt);
    document.addEventListener('visibilitychange', visibility);
    timer = setTimeout(() => {
      clear();
      fired = true;
      if (!btn.isConnected || document.hidden || document.getElementById('qaOverlay')?.hidden === false) return;
      onHold();
    }, ms);''')
    return s
def ownership_proposal(s):
    s=proposal(s)
    s=one(s,'  let fired = false;', '  let fired = false;\n  let ownedPress = false;')
    s=one(s,'    fired = false;\n    clear();','    fired = false;\n    ownedPress = true;\n    clear();')
    s=one(s,'      if (!fired) return;\n      fired = false;', '      const orphan = e.detail > 0 && !ownedPress;\n      ownedPress = false;\n      if (!fired && !orphan) return;\n      fired = false;')
    return s
# Mechanical erasure of only the pinned helper's TS annotations.
def erase(s):
    return s.replace('export const ','const ').replace('export function ','function ').replace('btn: HTMLElement | null, onHold: () => void','btn, onHold').replace(': void {',' {').replace(': ReturnType<typeof setTimeout> | null','').replace('(): void =>','() =>')
CASES={'tap':(0,1),'hold':(1,0),'touchcancel':(0,0),'leave':(0,0),'detach':(0,0),'qa-open':(0,0),'qa-open-close':(0,0),'blur-event':(0,0),'pagehide-event':(0,0),'fresh-after-qa':(1,0),'replace-button':(0,0),'hold-rerender':(1,0),'keyboard':(0,1),'programmatic-click':(0,1),'fresh-after-rerender':(1,1)}
HTML='''<html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0} button{position:absolute;left:20px;top:20px;width:180px;height:80px;touch-action:none} #qaOverlay{position:absolute;top:120px;left:20px;width:160px;height:60px;background:gray}</style><button id="make">Make</button><div id="qaOverlay" hidden>QA</div></html>'''
async def scenario(browser,sem,variant,source,name):
    async with sem:
        ctx=await browser.new_context(viewport={'width':640,'height':400},has_touch=True,is_mobile=True)
        page=await ctx.new_page(); errs=[]; page.on('pageerror',lambda e:errs.append(str(e)))
        try:
            await page.set_content(HTML)
            await page.evaluate('''() => {window.receipt={hold:0,tap:0,events:[]};const b=document.getElementById('make');for(const n of ['pointerdown','pointerup','pointercancel','pointerleave','click'])document.addEventListener(n,e=>receipt.events.push([n,e.isTrusted,e.target.id]),true);}''')
            await page.add_script_tag(content=erase(source)+"""
window.attachMake=(btn)=>{btn.addEventListener('click',()=>receipt.tap++);wireHoldMake(btn,()=>{receipt.hold++;if(window.rerenderOnHold)window.replaceMake()})};window.replaceMake=()=>{const old=document.querySelector('button');const replacement=document.createElement('button');replacement.id='replacement';replacement.textContent='New';old.replaceWith(replacement);attachMake(replacement)};attachMake(document.getElementById('make'));""")
            if name in ('hold-rerender','fresh-after-rerender'): await page.evaluate('window.rerenderOnHold=true')
            # CDP touch events are trusted browser events, not dispatchEvent.
            cdp=await ctx.new_cdp_session(page)
            async def send(kind,points=[]): await cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
            point={'x':100,'y':55,'id':1}
            if name=='keyboard':
                await page.locator('#make').focus(); await page.keyboard.press('Enter')
            elif name=='programmatic-click':
                await page.evaluate("document.getElementById('make').click()")
            elif name=='leave':
                await page.mouse.move(100,55); await page.mouse.down(); await page.wait_for_timeout(100); await page.mouse.move(400,300); await page.wait_for_timeout(750); await page.mouse.up()
            else:
                await send('touchStart',[point]); await page.wait_for_timeout(100)
                if name=='tap': await send('touchEnd')
                elif name=='touchcancel': await send('touchCancel')
                else:
                    if name=='detach': await page.evaluate("document.getElementById('make').remove()")
                    if name=='replace-button': await page.evaluate("window.replaceMake()")
                    if name in ('qa-open','qa-open-close','fresh-after-qa'):
                        await page.evaluate("document.getElementById('qaOverlay').hidden=false;window.dispatchEvent(new Event('tf-qa-input-open'))")
                        if name!='qa-open': await page.evaluate("document.getElementById('qaOverlay').hidden=true")
                    if name in ('blur-event','pagehide-event'): await page.evaluate('(n)=>window.dispatchEvent(new Event(n))',name.split('-')[0])
                    await page.wait_for_timeout(750); await send('touchEnd')
                    if name=='fresh-after-rerender':
                        await page.wait_for_timeout(100); await send('touchStart',[point]); await page.wait_for_timeout(100); await send('touchEnd')
                    if name=='fresh-after-qa':
                        await page.wait_for_timeout(100); await send('touchStart',[point]); await page.wait_for_timeout(850); await send('touchEnd')
            await page.wait_for_timeout(100 if name not in ('tap','touchcancel') else 750)
            r=await page.evaluate('receipt');expected=CASES[name];r.update(variant=variant,case=name,expected=list(expected),errors=errs,pass_=((r['hold'],r['tap'])==expected and not errs));return r
        finally: await ctx.close()
async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        sem=asyncio.Semaphore(6)
        results=await asyncio.gather(*(scenario(browser,sem,v,s,n) for v,s in [('baseline',src),('candidate',proposal(src)),('ownership',ownership_proposal(src))] for n in CASES))
        result={'browser':browser.version,'sourceBlob':'9c0f2903e992305d3ca7833da07e8847434b3c55','note':'Actual Chromium DOM, CDP touch and mouse, real 700ms timers; QA/blur/pagehide events intentionally injected; no full game.','results':results}
        (ROOT/'receipt.json').write_text(json.dumps(result,indent=2)+'\n')
        print(json.dumps({'browser':browser.version,'results':[{k:r[k] for k in ['variant','case','hold','tap','expected','pass_','errors']} for r in results]},indent=2))
        await browser.close()
asyncio.run(main())
