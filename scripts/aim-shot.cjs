const { chromium } = require('/tmp/claude-0/-home-claude/13f9048d-639d-5ccb-b181-d21f52829174/scratchpad/tf/node_modules/@playwright/test');
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist'] });
  const page = await b.newPage({ viewport: { width: 956, height: 440 }, hasTouch: true });
  page.on('pageerror', e => console.log('ERR', e.message));
  await page.goto('http://127.0.0.1:5199/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__tf?.scene, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click(); const g=document.getElementById('rotateGate'); if(g) g.hidden=true;
    const tf=window.__tf; tf.command({type:'setQuality',q:'medium'});
    const s=tf.state; const res=s.resources; const an=s.animals.find(a=>a.kind==='deer')||s.animals[0];
    // open spot near the animal: step away from it until no resource within 10 m
    let best=null;
    for (let r=8;r<40&&!best;r+=2) for (let a=0;a<6.28;a+=0.4){ const x=an.x+Math.cos(a)*r, z=an.z+Math.sin(a)*r; if(!res.some(q=>Math.hypot(q.x-x,q.z-z)<9)){best={x,z};break;} }
    return {an:{x:an.x,z:an.z,kind:an.kind}, best, n:res.length};
  });
  console.log(JSON.stringify(info));
  const pos = info.best || {x:info.an.x-10,z:info.an.z};
  await page.evaluate(({pos,an}) => { const tf=window.__tf, s=tf.state; s.player.position.x=pos.x; s.player.position.z=pos.z; s.player.position.y=tf.state.player.position.y; s.player.yaw=Math.atan2(an.x-pos.x, an.z-pos.z); s.player.pitch=0.1; tf.command({type:'hotbar',slot:3}); }, {pos, an:info.an});
  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/tmp/shots/c_hip_open.png' });
  await page.evaluate(() => window.__tf.command({type:'aim',on:true}));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/tmp/shots/d_ads_open.png' });
  await b.close();
})();
