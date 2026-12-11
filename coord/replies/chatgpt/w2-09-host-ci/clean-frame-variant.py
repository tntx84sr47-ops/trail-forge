"""Prepare a clean visual-only follow-up from the exact passing W2-09 fixture.
Never changes tracked runtime or canonical GLB. A/B local stone color only.
"""
from pathlib import Path
import hashlib, sys
p=Path(sys.argv[1])
s=p.read_text()
assert hashlib.sha256(p.read_bytes()).hexdigest()=="065c4e4b50e4be09da444c9f5cf96ff4733f71282cfe55e46be7664ad0fc53f4"
def replace(old,new):
    global s
    if s.count(old)!=1: raise RuntimeError("Unexpected fixture preimage: "+old[:80])
    s=s.replace(old,new)
replace("import { createHash } from 'node:crypto';","import { createHash } from 'node:crypto';\nimport { writeFileSync } from 'node:fs';")
replace("{name:'approach',x:0,z:-12,eye:[0,-10.5,2.6],at:[0,0,1.65]}","{name:'approach',x:-8,z:-14,eye:[0,-10.5,2.6],at:[0,0,1.65]}")
replace("{name:'oblique',x:0,z:-8,eye:[5.6,-8.0,3.1],at:[0,.8,1.55]}","{name:'oblique',x:-8,z:-14,eye:[5.6,-8.0,3.1],at:[0,.8,1.55]}")
replace("{name:'reveal',x:0,z:1.5,eye:[0,1.2,1.65],at:[0,5,1.1]}","{name:'reveal',x:-8,z:-14,eye:[0,1.2,1.65],at:[0,5,1.1]}")
replace("Object.assign(st.player.position,{...p,y:tf.heightAt(p.x,p.z)});","Object.assign(st.player.position,{...p,y:tf.heightAt(p.x,p.z)+1});")
replace("  await page.screenshot({path});return row;","""  // Hide only UI root, not the WebGL canvas. This is an art inspection view, not ordinary HUD gameplay.
  const css=await page.addStyleTag({content:'#ui-root { visibility: hidden !important; }'});
  try{
    await page.screenshot({path});
    if(pilot){
      const color=await page.evaluate(()=>{
        const tf=(window as any).__tf;
        const m=tf.scene.getObjectByName('w209-shrine-pilot')?.getObjectByName('masonry')?.material;
        if(!m?.color||!m.map)throw Error('Expected exact imported masonry');
        const old=m.color.toArray();m.color.multiplyScalar(1.5);
        return {old,bright:m.color.toArray(),uuid:m.uuid};
      });
      try {
        await page.waitForTimeout(300);
        await page.screenshot({path:path.replace('.png','-stone150.png')});
        (row as any).stoneColorVariant=color;
      } finally {
        await page.evaluate(({old,uuid})=>{
          const m=(window as any).__tf.scene.getObjectByName('w209-shrine-pilot')?.getObjectByName('masonry')?.material;
          if(m?.uuid!==uuid)throw Error('Masonry changed during comparison');
          m.color.fromArray(old);
        },color);
      }
    }
  }finally{await css.evaluate(e=>e.remove());}
  return row;""")
replace("for(const v of VIEWS)for(const l of LIGHTS){const key=v.name+'-'+l.name;","for(const v of VIEWS)for(const l of LIGHTS){if(l.name!=='day'&&!(v.name==='oblique'&&l.name==='night'))continue;const key=v.name+'-'+l.name;")
replace("await info.attach('matched-shrine-software-evidence',{body:JSON.stringify(rows),contentType:'application/json'});","writeFileSync(info.outputPath('matched-shrine-software-evidence.json'),JSON.stringify(rows,null,2));\n    await info.attach('matched-shrine-software-evidence',{body:JSON.stringify(rows),contentType:'application/json'});")
p.write_text(s)
print('Prepared exact-fixture clean capture with isolated masonry-only 1.5 linear color variant; fixture SHA256',hashlib.sha256(p.read_bytes()).hexdigest())
