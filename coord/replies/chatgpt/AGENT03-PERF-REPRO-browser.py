from playwright.sync_api import sync_playwright
import json
from pathlib import Path
import sys

# Source must be from the actual reviewed checkout. Only strips TS syntax in these excerpts.
source=Path(sys.argv[1] if len(sys.argv)>1 else 'client/src/render/bench.ts').read_text()
def between(a,b):
    if source.count(a)!=1: raise RuntimeError('source anchor changed: '+a)
    return source.split(a,1)[1].split(b,1)[0] if b in source.split(a,1)[1] else (_ for _ in ()).throw(RuntimeError('end anchor changed: '+b))
INIT=('keepScreenAwake((st) => {'+between('keepScreenAwake((st) => {','    setTier(this.plan[0]!.tier);')).replace('(why: string): void =>','(why) =>').replace('(window as unknown as { __tf?: { state?: { batterySaver?: boolean } } }).__tf','window.__tf').strip()
FINISH=("this.phase = 'done';"+between("this.phase = 'done';",'        return;')).replace('(window as unknown as { __tfDynLite?: { t: number; on: boolean; ms: number }[] }).__tfDynLite','window.__tfDynLite').strip()
BUTTONS=between('  private addButtons(): void {','\n  }\n}').replace('(id: string, label: string, fn: () => void)','(id, label, fn)').replace('navigator as { share?: (d: { title: string; text: string }) => Promise<void> }','navigator').strip()

def setup(page,candidate,auto=False):
    init=INIT; finish=FINISH
    if candidate:
        init=init.replace('keepScreenAwake((st) => {','keepScreenAwake((st) => {\n      if (this.report.done) return;').replace('const flag = (why) => {','const flag = (why) => {\n      if (this.report.done) return;')
        finish=finish.replace('window.__tfDynLite ?? [];','(window.__tfDynLite ?? []).map((event) => ({ ...event }));')
    page.set_content('<!doctype html><html><body><div id="wake"></div></body></html>')
    page.evaluate('''({init,finish,buttons,auto}) => {
      window.__tf={state:{batterySaver:false}};window.__tfDynLite=[{t:1,on:true,ms:2}];
      window.sent=[];window.copied=[];window.shared=[];window.wakeCallbacks=[];
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{copied.push(s)}}});
      Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{shared.push(d.text)}});
      window.syntheticHide=()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));};
      const wake=document.getElementById('wake');
      const b={report:{done:false,tiers:[],rows:['test row'],matched:['matched row']},active:true,phase:'record',summarize(){},show(){new Function('MATCHED_HEADER','sendBench','benchAutoSend',buttons).call(this,'MATCHED',async (r,h,j)=>{sent.push(j);return 'mock sent';},()=>auto)}};
      new Function('keepScreenAwake','wake',init).call(b,cb=>wakeCallbacks.push(cb),wake);
      window.b=b;window.finish=()=>new Function(finish).call(b);
    }''',dict(init=init,finish=finish,buttons=BUTTONS,auto=auto))

def run(browser,candidate,scenario):
    page=browser.new_page(); logs=[]
    page.on('console',lambda m: logs.append(m.text) if m.text.startswith('TF_BENCH ') else None)
    setup(page,candidate,scenario=='auto_manual_parity')
    def finish():
        page.evaluate('finish()');page.wait_for_function('b.report.done === true')
        assert len(logs)==1, logs
        return logs[0][9:]
    def receipt(): return page.evaluate('JSON.stringify(b.report)')
    if scenario=='in_run_saver':
        page.evaluate('__tf.state.batterySaver=true');page.wait_for_function('!!b.report.invalid',timeout=3000);ok='Battery Saver' in page.evaluate('b.report.invalid')
    elif scenario=='in_run_visibility':
        page.evaluate('syntheticHide()');ok='page was hidden' in page.evaluate('b.report.invalid')
    elif scenario=='post_done_interval':
        before=finish();page.evaluate('__tf.state.batterySaver=true');page.wait_for_timeout(1200);ok=receipt()==before
    elif scenario=='post_done_visibility':
        before=finish();page.evaluate('syntheticHide()');ok=receipt()==before
    elif scenario=='post_done_wake':
        before=finish();page.evaluate("wakeCallbacks[0]('on')");ok=receipt()==before
    elif scenario=='post_done_governor':
        before=finish();page.evaluate('__tfDynLite[0].ms=99;__tfDynLite.push({t:2,on:false,ms:3})');ok=receipt()==before
    elif scenario=='first_reason':
        page.evaluate('syntheticHide()');before=finish();page.evaluate('__tf.state.batterySaver=true');page.wait_for_timeout(1200);ok=receipt()==before
    elif scenario=='auto_manual_parity':
        before=finish();page.evaluate('syntheticHide()');page.locator('#benchSend').click();page.wait_for_function('sent.length===2');ok=page.evaluate('sent').count(before)==2 and receipt()==before
    elif scenario=='copy_share_parity':
        before=finish();page.evaluate('syntheticHide()');page.locator('#benchCopy').click();page.locator('#benchShare').click();page.wait_for_function('copied.length===1 && shared.length===1');ok=page.evaluate('copied[0]').endswith(before) and page.evaluate('shared[0]').endswith(before)
    elif scenario=='normal_manual_send':
        before=finish();page.locator('#benchSend').click();page.wait_for_function('sent.length===1');ok=page.evaluate('sent[0]')==before
    page.close();return bool(ok)

scenarios=['in_run_saver','in_run_visibility','post_done_interval','post_done_visibility','post_done_wake','post_done_governor','first_reason','auto_manual_parity','copy_share_parity','normal_manual_send']
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    rows=[dict(name=s,baseline=run(browser,False,s),candidate=run(browser,True,s)) for s in scenarios]
    result=dict(browser=browser.version,scenarios=rows,baseline=sum(x['baseline'] for x in rows),candidate=sum(x['candidate'] for x in rows),limitations='isolated actual Chromium DOM/timer/click, synthetic visibility and wake, mocked clipboard/share/send, no full game')
    print(json.dumps(result,indent=2));browser.close()
    assert result['candidate']==len(scenarios)
