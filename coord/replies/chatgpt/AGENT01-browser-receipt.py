"""Run: python browser_receipt.py (Python playwright + installed Chromium).
Isolated browser fetch fixture, no external requests, real game, GLTFLoader or WebGL.
Exact loadModelKit orchestration from a91f2078 and proposed e2c4a7f; TS annotations erased.
"""
import asyncio, json, os
from urllib.parse import urlparse
from playwright.async_api import async_playwright

BASE = '''function loadModelKit() {
  if (!loading) loading = Promise.all([...BUILDINGS.map((n) => loadOne(`./assets/village/${n}.glb`, n)), ...ROCKS.map((n) => loadOne(`./assets/rocks/${n}.glb`, n))]).then(() => { ready = true; }).catch((e) => { console.warn('model kit', e); });
  return loading;
}'''
CAND = '''function loadModelKit() {
  if (!loading) {
    const jobs = [...BUILDINGS.map(name => ({ url: `./assets/village/${name}.glb`, name })),
      ...ROCKS.map(name => ({ url: `./assets/rocks/${name}.glb`, name }))];
    loading = Promise.all(jobs.map(async ({ url, name }) => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try { await loadOne(url, name); return true; }
        catch (e) { if (attempt === 1) console.warn('model kit', name, e); }
      }
      return false;
    })).then(results => { ready = results.every(Boolean); });
  }
  return loading;
}'''
JS = '''async ({body, kind}) => {
 const BUILDINGS=['house_a','house_b','house_c','hall','barn','workshop','tower'];
 const ROCKS=['rock_a','rock_b','rock_c'];
 let ready=false,loading=null;
 const success={},attempts={},warnings=[]; const realWarn=console.warn;
 console.warn=(...x)=>warnings.push(x.map(String));
 const loadOne=async(path,name)=>{
  attempts[name]=(attempts[name]||0)+1;
  const r=await fetch('https://agent01.invalid/'+path,{cache:'no-store'});
  if(!r.ok) throw Error('HTTP '+r.status);
  if(await r.text()!=='fixture:'+name)throw Error('payload');
  success[name]=(success[name]||0)+1;
 };
 try {
  const loader=eval('('+body+')');
  const a=loader(),b=loader();await Promise.all([a,b]);
  const atSettlement=Object.keys(success).length;
  const slowAtSettlement=!!success.house_a;
  await new Promise(r=>setTimeout(r,900));
  const c=loader();await c;
  return {ready,atSettlement,slowAtSettlement,loaded:Object.keys(success).length,attempts:Object.values(attempts).reduce((a,b)=>a+b,0),warnings:warnings.length,singleFlight:a===b&&b===c,successOnce:Object.values(success).every(n=>n===1)};
 } finally {console.warn=realWarn;}
}'''

async def main():
    rows = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), headless=True, args=['--no-sandbox'])
        version = browser.version
        for mode, body in [('baseline', BASE), ('candidate', CAND)]:
            for kind in ['healthy','transient','two','permanent','slow']:
                page = await browser.new_page()
                await page.set_content('<title>Agent01 browser fetch fixture</title>')
                counters = {}
                async def intercept(route):
                    name = urlparse(route.request.url).path.split('/')[-1].split('.')[0]
                    counters[name] = counters.get(name, 0) + 1
                    attempt = counters[name]
                    fail = ((kind == 'transient' and name == 'rock_b' and attempt == 1)
                            or (kind in ('permanent','slow') and name == 'rock_b')
                            or (kind == 'two' and name in ('rock_b','house_c') and attempt == 1))
                    if name == 'house_a' and kind == 'slow':
                        await asyncio.sleep(.6)
                    await route.fulfill(status=503 if fail else 200, headers={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}, body='injected failure' if fail else 'fixture:'+name)
                await page.route('**/*', intercept)
                result = await page.evaluate(JS, dict(body=body, kind=kind))
                await page.close()
                count = sum(counters.values())
                want = {'healthy':(True,10,10,0),'transient':(True,10,11,0),'two':(True,10,12,0),'permanent':(False,9,11,1),'slow':(False,9,11,1)}[kind]
                actual = (result['ready'],result['loaded'],result['attempts'],result['warnings'])
                passed = actual == want and result['singleFlight'] and result['successOnce'] and result['slowAtSettlement'] and count == result['attempts'] and result['atSettlement'] == result['loaded']
                rows.append(dict(mode=mode,case=kind,interceptedRequests=count,passed=passed,**result))
        await browser.close()
    report = {'browser':version,'scope':'Chromium fetch API / Playwright synthetic HTTP responses; no external network, GLTFLoader, WebGL, game or device','sourceBlob':'a91f20780d019b32fe944c555e93ffee771be2ce','candidateCommit':'e2c4a7f71f8412398ffb92a964ad205d39ee3d9c','rows':rows}
    print(json.dumps(report,indent=2))
    assert all(r['passed'] for r in rows if r['mode']=='candidate')

if __name__ == '__main__':
    asyncio.run(main())
