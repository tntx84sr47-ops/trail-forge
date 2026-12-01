#!/usr/bin/env python3
"""Apply graphics, animation, and polish upgrades to Wild Trail HTML."""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "game.raw.html"
OUT = ROOT / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n--- missing ---\n{old[:180]}")
    return text.replace(old, new, 1)


def main() -> None:
    text = SRC.read_text("utf-8", errors="replace")

    # English document language for the local build (i18n still switches copy).
    text = text.replace('<html lang="ru">', '<html lang="en">', 1)
    text = text.replace(
        "<title>Дикий след — охотничья дуэль</title>",
        "<title>Wild Trail — hunting duel</title>",
        1,
    )

    # --- CSS: motion, atmosphere overlays, richer UI feel ---
    css_extra = r"""
/* === Wild Trail polish: motion & atmosphere === */
.screen{animation:screenIn .55s cubic-bezier(.2,.8,.2,1) both}
.screen[hidden]{animation:none}
@keyframes screenIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.btn{transition:border-color .18s ease,background .18s ease,transform .18s ease,filter .18s ease,box-shadow .18s ease}
.btn:hover{transform:translateY(-1px)}
.btn.primary{animation:huntPulse 2.4s ease-in-out infinite;box-shadow:0 10px 28px rgba(255,106,19,.28)}
.btn.primary:hover{animation:none}
@keyframes huntPulse{0%,100%{box-shadow:0 8px 22px rgba(255,106,19,.22)}50%{box-shadow:0 12px 34px rgba(255,106,19,.42)}}
.topo{opacity:.55;animation:topoDrift 48s linear infinite}
@keyframes topoDrift{from{transform:translate3d(0,0,0) scale(1.02)}to{transform:translate3d(-2.5%,1.5%,0) scale(1.06)}}
#atmos{position:fixed;inset:0;z-index:3;pointer-events:none;
  background:
    radial-gradient(ellipse at 50% 18%,rgba(255,210,150,.12),transparent 42%),
    radial-gradient(ellipse at 50% 120%,rgba(8,16,12,.55),transparent 58%),
    radial-gradient(circle at 50% 50%,transparent 48%,rgba(8,14,11,.42) 100%);
  mix-blend-mode:soft-light;opacity:.85;transition:opacity .6s ease}
body.scoped #atmos{opacity:.35}
body.menu-bg #atmos{opacity:.55}
#heat{position:fixed;inset:0;z-index:3;pointer-events:none;opacity:0;
  background:repeating-linear-gradient(180deg,transparent 0 7px,rgba(255,255,255,.035) 8px 9px);
  mix-blend-mode:overlay;animation:heatWave 4.5s linear infinite;transition:opacity .8s ease}
body.hot #heat{opacity:.55}
@keyframes heatWave{from{transform:translateY(0)}to{transform:translateY(-18px)}}
#feed .item{animation:feedIn .45s cubic-bezier(.2,.85,.2,1) both}
@keyframes feedIn{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:none}}
#pop span{animation:popOut .9s cubic-bezier(.15,.9,.2,1) both}
@keyframes popOut{0%{opacity:0;transform:translate(-50%,-40%) scale(.7)}20%{opacity:1;transform:translate(-50%,-70%) scale(1.08)}100%{opacity:0;transform:translate(-50%,-140%) scale(.95)}}
.scope{transition:opacity .2s ease}
#scopeRim::after{content:"";position:absolute;inset:0;border-radius:50%;
  box-shadow:inset 0 0 80px rgba(0,0,0,.45),inset 0 0 18px rgba(180,220,255,.08);
  pointer-events:none}
#flash{mix-blend-mode:screen}
#intro{animation:introIn .7s cubic-bezier(.2,.85,.2,1) both}
@keyframes introIn{from{opacity:0;transform:translate(-50%,-42%) scale(.96)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
.clock{letter-spacing:.04em}
.round{transition:transform .15s ease,background .15s ease,border-color .15s ease}
.round:active{transform:scale(.94)}
.diffrow .dseg button.on{box-shadow:0 0 0 2px rgba(255,106,19,.35)}
"""

    text = must_replace(
        text,
        "@keyframes wp{from{opacity:.75}to{opacity:1}}",
        "@keyframes wp{from{opacity:.75}to{opacity:1}}\n" + css_extra,
        "css_extra",
    )

    # Inject atmosphere overlays after canvas
    text = must_replace(
        text,
        '<canvas id="c"></canvas>\n\n<div class="scope" id="scope">',
        '<canvas id="c"></canvas>\n<div id="atmos" aria-hidden="true"></div>\n<div id="heat" aria-hidden="true"></div>\n\n<div class="scope" id="scope">',
        "atmos_div",
    )

    # --- JS: richer sky shader (match exact indentation in source) ---
    old_sky = (
        "  fragmentShader:[\n"
        "   'uniform vec3 top,hor,sunCol,sunDir,uCloudCol,uCloudDark;uniform float sunI,uTime,uCloud;varying vec3 vD;',\n"
        "   'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',\n"
        "   'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}',\n"
        "   'float fbm(vec2 p){float a=.5,s=0.;for(int k=0;k<5;k++){s+=vn(p)*a;p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}',\n"
        "   'void main(){vec3 d=normalize(vD);float h=clamp(d.y,0.,1.);vec3 c=mix(hor,top,pow(h,.5));',\n"
        "   'vec3 sd=normalize(sunDir);float s=max(dot(d,sd),0.);',\n"
        "   'if(d.y>0.){vec2 p=d.xz/(d.y+.08)*.9+vec2(uTime*.006,uTime*.002);float n=fbm(p),n2=fbm(p*2.3+5.);',\n"
        "   ' float cov=smoothstep(1.-uCloud,1.-uCloud+.32,n*.75+n2*.35);float edge=smoothstep(.0,.18,d.y);',\n"
        "   ' vec3 cc=mix(uCloudDark,uCloudCol,clamp(n2*1.3-.1,0.,1.))+sunCol*pow(s,8.)*.35*sunI;',\n"
        "   ' c=mix(c,cc,cov*edge*.92);s*=1.-cov*.85;}',\n"
        "   'c+=sunCol*(pow(s,900.)*3.+pow(s,60.)*.35+pow(s,6.)*.12)*sunI;if(d.y<0.)c=hor;gl_FragColor=vec4(c,1.);}'].join('\\n')}));"
    )
    new_sky = (
        "  fragmentShader:[\n"
        "   'uniform vec3 top,hor,sunCol,sunDir,uCloudCol,uCloudDark;uniform float sunI,uTime,uCloud;varying vec3 vD;',\n"
        "   'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',\n"
        "   'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}',\n"
        "   'float fbm(vec2 p){float a=.5,s=0.;for(int k=0;k<6;k++){s+=vn(p)*a;p=p*2.07+vec2(1.7,9.2);a*=.5;}return s;}',\n"
        "   'void main(){vec3 d=normalize(vD);float h=clamp(d.y,0.,1.);vec3 c=mix(hor,top,pow(h,.62));',\n"
        "   ' c=mix(c,mix(hor,sunCol,.35),pow(1.-h,3.2)*.28*sunI);',\n"
        "   'vec3 sd=normalize(sunDir);float s=max(dot(d,sd),0.);',\n"
        "   'if(d.y>0.){vec2 p=d.xz/(d.y+.07)*1.05+vec2(uTime*.008,-uTime*.0035);float n=fbm(p),n2=fbm(p*2.15+vec2(5.1,-3.4)),n3=fbm(p*4.2+17.);',\n"
        "   ' float cov=smoothstep(1.-uCloud,1.-uCloud+.38,n*.62+n2*.28+n3*.18);float edge=smoothstep(.0,.22,d.y);',\n"
        "   ' vec3 cc=mix(uCloudDark,uCloudCol,clamp(n2*1.4-.15,0.,1.))+sunCol*pow(s,6.)*.45*sunI;',\n"
        "   ' cc+=sunCol*pow(max(0.,1.-abs(n-.55)*3.),2.)*cov*.18*sunI;',\n"
        "   ' c=mix(c,cc,cov*edge*.95);s*=1.-cov*.88;}',\n"
        "   ' float ray=pow(s,28.)*smoothstep(.15,.0,abs(d.y-sd.y))*sunI;',\n"
        "   'c+=sunCol*(pow(s,1200.)*3.6+pow(s,70.)*.5+pow(s,8.)*.18+ray*.35)*sunI;if(d.y<0.)c=mix(hor,c,.15);gl_FragColor=vec4(c,1.);}'].join('\\n')}));"
    )
    text = must_replace(text, old_sky, new_sky, "sky_shader")
    # Directional grass wind (reacts to weather wind vector)
    text = must_replace(
        text,
        "const GRASS_U={uTime:{value:0},uWind:{value:.05}};",
        "const GRASS_U={uTime:{value:0},uWind:{value:.05},uWindDir:{value:new THREE.Vector2(1,0)}};\nconst FOLIAGE_U={uTime:{value:0},uWind:{value:.04},uWindDir:{value:new THREE.Vector2(1,0)}};",
        "grass_u",
    )

    text = must_replace(
        text,
        "m.onBeforeCompile=sh=>{sh.uniforms.uTime=GRASS_U.uTime;sh.uniforms.uWind=GRASS_U.uWind;\n"
        "    sh.vertexShader='uniform float uTime;uniform float uWind;\\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\n#ifdef USE_INSTANCING\\nfloat ph=instanceMatrix[3].x*.15+instanceMatrix[3].z*.13;\\n#else\\nfloat ph=0.;\\n#endif\\nfloat sw=(sin(uTime*1.9+ph)*.7+sin(uTime*3.7+ph*1.7)*.3)*uWind*position.y;transformed.x+=sw;transformed.z+=sw*.6;');};",
        "m.onBeforeCompile=sh=>{sh.uniforms.uTime=GRASS_U.uTime;sh.uniforms.uWind=GRASS_U.uWind;sh.uniforms.uWindDir=GRASS_U.uWindDir;\n"
        "    sh.vertexShader='uniform float uTime;uniform float uWind;uniform vec2 uWindDir;\\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\n#ifdef USE_INSTANCING\\nfloat ph=instanceMatrix[3].x*.15+instanceMatrix[3].z*.13;\\n#else\\nfloat ph=0.;\\n#endif\\nfloat gust=sin(uTime*1.7+ph)*.55+sin(uTime*3.4+ph*1.9)*.28+sin(uTime*6.1+ph*.7)*.17;\\nfloat sw=gust*uWind*max(position.y,0.);\\ntransformed.x+=sw*uWindDir.x;transformed.z+=sw*uWindDir.y;transformed.y-=abs(sw)*.08;');};",
        "grass_shader",
    )

    # Foliage cards get wind sway too
    text = must_replace(
        text,
        "const cardM=(tex,lambert)=>{const o={map:tex,alphaTest:.42,side:THREE.DoubleSide,color:0xffffff};return lambert?new THREE.MeshLambertMaterial(o):new THREE.MeshStandardMaterial(Object.assign(o,{roughness:.88,metalness:0}));};",
        "const cardM=(tex,lambert)=>{const o={map:tex,alphaTest:.42,side:THREE.DoubleSide,color:0xffffff};const m=lambert?new THREE.MeshLambertMaterial(o):new THREE.MeshStandardMaterial(Object.assign(o,{roughness:.88,metalness:0}));"
        "m.onBeforeCompile=sh=>{sh.uniforms.uTime=FOLIAGE_U.uTime;sh.uniforms.uWind=FOLIAGE_U.uWind;sh.uniforms.uWindDir=FOLIAGE_U.uWindDir;"
        "sh.vertexShader='uniform float uTime;uniform float uWind;uniform vec2 uWindDir;\\n'+sh.vertexShader.replace('#include <begin_vertex>',"
        "'#include <begin_vertex>\\n#ifdef USE_INSTANCING\\nfloat ph=instanceMatrix[3].x*.09+instanceMatrix[3].z*.11;\\n#else\\nfloat ph=position.x*.2+position.z*.17;\\n#endif\\nfloat h=max(position.y,0.);float gust=sin(uTime*1.35+ph)*.6+sin(uTime*2.8+ph*1.4)*.4;\\nfloat sw=gust*uWind*h;transformed.x+=sw*uWindDir.x;transformed.z+=sw*uWindDir.y;');};return m;};",
        "cardM_wind",
    )

    # Stronger shadow map on high gfx
    text = must_replace(
        text,
        "sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;",
        "sun.shadow.mapSize.set((save&&save.gfx==='low')?1024:4096,(save&&save.gfx==='low')?1024:4096);sun.shadow.bias=-.00045;sun.shadow.normalBias=.02;",
        "shadow_map",
    )

    # Wind direction feeds grass/foliage + heat haze flag
    text = must_replace(
        text,
        "GRASS_U.uWind.value=.03+c.wind*.012;",
        "GRASS_U.uWind.value=.045+c.wind*.018;FOLIAGE_U.uWind.value=.03+c.wind*.014;"
        "const wl=Math.hypot(WIND.x,WIND.z)||1;GRASS_U.uWindDir.value.set(WIND.x/wl,WIND.z/wl);FOLIAGE_U.uWindDir.value.set(WIND.x/wl,WIND.z/wl);"
        "document.body.classList.toggle('hot',c.time==='day'&&(c.weather==='clear'||c.weather==='dust')&&M&&M.id==='savanna');"
        "buildMotes(c);",
        "apply_wind_dir",
    )

    # Ambient pollen / dust motes + improved impact puffs
    motes_and_puffs = r"""
/* ---------- ambient motes (pollen / dust / ash) ---------- */
let motes=null;
function clearMotes(){if(motes){scene.remove(motes.obj);motes.obj.geometry.dispose();motes.obj.material.dispose();motes=null;}}
function buildMotes(c){
  clearMotes();
  if(!c||save.gfx==='low')return;
  const kind=c.weather==='dust'?'dust':(c.weather==='clear'||c.weather==='frost')?'pollen':(c.weather==='snow'||c.weather==='blizzard')?'ash':null;
  if(!kind&&!(c.time==='dawn'||c.time==='sunset'))return;
  const n=kind==='dust'?700:(kind==='ash'?500:420),R=34,arr=new Float32Array(n*3),sz=new Float32Array(n),sd=new Float32Array(n);
  for(let i=0;i<n;i++){const a=Math.random()*6.283,r=2+Math.random()*R;arr[i*3]=Math.cos(a)*r;arr[i*3+1]=-4+Math.random()*22;arr[i*3+2]=Math.sin(a)*r;sz[i]=kind==='dust'?(.2+Math.random()*.55):(.05+Math.random()*.18);sd[i]=Math.random();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(arr,3));g.setAttribute('aSize',new THREE.BufferAttribute(sz,1));g.setAttribute('aSeed',new THREE.BufferAttribute(sd,1));
  const col=kind==='dust'?0xcfae7c:(kind==='ash'?0xdde5ee:0xfff2c4);
  const obj=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:{uColor:{value:new THREE.Color(col)},uOpacity:{value:kind==='dust'?.22:.38},uSoft:{value:.08},uH:{value:renderer.domElement.height},uTime:{value:0}},
    vertexShader:FX_VS,fragmentShader:FX_FS,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  obj.frustumCulled=false;obj.raycast=function(){};obj.renderOrder=1;scene.add(obj);
  motes={obj,arr,sd,R,kind};
}
function updMotes(dt){
  if(!motes)return;const a=motes.arr,R=motes.R,sd=motes.sd,tt=performance.now()*.001;
  if(motes.obj.material.uniforms.uH)motes.obj.material.uniforms.uH.value=renderer.domElement.height;
  for(let i=0,k=0;i<a.length;i+=3,k++){
    const s=sd[k];
    a[i]=wrap(a[i]+(WIND.x*.35+Math.sin(tt*(.6+s)+k)*.25)*dt,R);
    a[i+2]=wrap(a[i+2]+(WIND.z*.35+Math.cos(tt*(.5+s)+k*1.2)*.25)*dt,R);
    a[i+1]+=Math.sin(tt*.7+k)*.35*dt+(motes.kind==='ash'?-dt*.2:dt*.05);
    if(a[i+1]<-5)a[i+1]=18;if(a[i+1]>20)a[i+1]=-4;
  }
  motes.obj.geometry.attributes.position.needsUpdate=true;
  motes.obj.position.copy(camera.position);
}

"""

    text = must_replace(
        text,
        "/* ---------- impact puffs ---------- */\n"
        "const puffs=[];\n"
        "for(let i=0;i<14;i++){const m=new THREE.Mesh(sphereGeo,new THREE.MeshBasicMaterial({color:0xa48c62,transparent:true,opacity:0,depthWrite:false}));m.visible=false;scene.add(m);puffs.push({m,t:1});}\n"
        "let puffI=0;\n"
        "function puff(p,col,size){const P=puffs[puffI++%puffs.length];P.m.position.copy(p);P.m.material.color.setHex(col||0xa48c62);P.t=0;P.sz=size||1;P.m.visible=true;}\n"
        "function updPuffs(dt){puffs.forEach(P=>{if(P.t>=1){P.m.visible=false;return;}P.t+=dt*1.6/Math.sqrt(P.sz||1);const s=(.4+P.t*2.2)*(P.sz||1);P.m.scale.setScalar(s);P.m.material.opacity=(1-P.t)*.7;P.m.position.y+=dt*.6;});}",
        motes_and_puffs
        + "/* ---------- impact puffs ---------- */\n"
        "const puffTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,4,32,32,30);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.45,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();\n"
        "const puffs=[];\n"
        "for(let i=0;i<28;i++){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:puffTex,color:0xa48c62,transparent:true,opacity:0,depthWrite:false,blending:THREE.NormalBlending}));m.visible=false;m.raycast=function(){};scene.add(m);puffs.push({m,t:1,vx:0,vz:0});}\n"
        "let puffI=0;\n"
        "function puff(p,col,size){const n=size&&size>1.4?3:1;for(let k=0;k<n;k++){const P=puffs[puffI++%puffs.length];P.m.position.copy(p);P.m.position.x+=(Math.random()-.5)*.35;P.m.position.z+=(Math.random()-.5)*.35;P.m.position.y+=Math.random()*.2;P.m.material.color.setHex(col||0xa48c62);P.t=0;P.sz=(size||1)*(0.75+Math.random()*.5);P.vx=(WIND.x||0)*.4+(Math.random()-.5)*.8;P.vz=(WIND.z||0)*.4+(Math.random()-.5)*.8;P.m.visible=true;P.m.material.rotation=Math.random()*6.28;}}\n"
        "function updPuffs(dt){puffs.forEach(P=>{if(P.t>=1){P.m.visible=false;return;}P.t+=dt*1.35/Math.sqrt(P.sz||1);const u=P.t,s=(.35+u*2.8)*(P.sz||1);P.m.scale.setScalar(s);P.m.material.opacity=Math.max(0,(1-u)*(1-u)*.78);P.m.position.y+=dt*(.55+u*.9);P.m.position.x+=P.vx*dt;P.m.position.z+=P.vz*dt;P.m.material.rotation+=dt*.6;});}",
        "puffs_upgrade",
    )

    # Camera: breathing bob + wind-affected sway + body class for scope
    text = must_replace(
        text,
        "  const A=(G.running?(adsOn?.0065:.0035):0)*mult;\n"
        "  const sx=A*(Math.sin(t*.83)*.65+Math.sin(t*2.1+1.7)*.35);\n"
        "  const sy=A*(Math.sin(t*1.17+.5)*.6+Math.sin(t*.53+2.2)*.4);\n"
        "  if(G.running){G.kick*=Math.exp(-dt*7);const f=1-Math.exp(-dt*14);yaw+=(aimYaw-yaw)*f;pitch+=(aimPitch-pitch)*f;}\n"
        "  camera.rotation.set(pitch+sy+(G.kick||0),yaw+sx,0);",
        "  const breathAmp=(G.running&&!(G.holding&&G.breath>0)?(adsOn?.004:.0025):0)*(G.winded>0?1.5:1);\n"
        "  const windAmp=(G.running?Math.min(.01,COND.wind*.0012):0)*(adsOn?1.15:.7)*mult;\n"
        "  const A=(G.running?(adsOn?.0075:.004):0)*mult;\n"
        "  const sx=A*(Math.sin(t*.83)*.55+Math.sin(t*2.1+1.7)*.3)+windAmp*Math.sin(t*.37+COND.dir)+breathAmp*Math.sin(t*1.9);\n"
        "  const sy=A*(Math.sin(t*1.17+.5)*.5+Math.sin(t*.53+2.2)*.35)+windAmp*.7*Math.cos(t*.41)+breathAmp*Math.sin(t*2.35+.4)*.85;\n"
        "  if(G.running){G.kick*=Math.exp(-dt*7);const f=1-Math.exp(-dt*14);yaw+=(aimYaw-yaw)*f;pitch+=(aimPitch-pitch)*f;}\n"
        "  camera.rotation.set(pitch+sy+(G.kick||0),yaw+sx,sx*.08);\n"
        "  document.body.classList.toggle('scoped',!!(G.running&&adsOn));\n"
        "  document.body.classList.toggle('menu-bg',!G.running);",
        "camera_feel",
    )

    # Subtle idle breathing for animals without clip mixers fully covering it
    text = must_replace(
        text,
        "  if(a.flinch>0){a.flinch-=dt;const k=Math.sin(Math.max(0,a.flinch)/.35*Math.PI);a.root.rotation.x=a.flinchSide*.14*k+lean;a.root.position.y+=.06*k;}else a.root.rotation.x=lean;",
        "  if(a.flinch>0){a.flinch-=dt;const k=Math.sin(Math.max(0,a.flinch)/.35*Math.PI);a.root.rotation.x=a.flinchSide*.14*k+lean;a.root.position.y+=.06*k;}else a.root.rotation.x=lean;\n"
        "  if(!a.mdl&&a.np)a.np.rotation.y=(a.look||0)*.8;\n"
        "  if(a.mdl){try{animateModel(a,dt,{gk,look:a.look||0,bend:Math.max(-.5,Math.min(.5,(a.turnV||0)*.35)),v:LV,f:LF,st:LS,flex:gk*Math.sin(p+1.1)*.1*mv-.12*(a.grazeK||0),nod:((1-gk)*Math.sin(p*2+.5)*.04+gk*Math.sin(p+.4)*.06)*mv});}catch(e){reportErr('Анимация '+a.type,e);a.mdl=null;}}\n"
        "}",
        "  if(a.flinch>0){a.flinch-=dt;const k=Math.sin(Math.max(0,a.flinch)/.35*Math.PI);a.root.rotation.x=a.flinchSide*.14*k+lean;a.root.position.y+=.06*k;}else a.root.rotation.x=lean;\n"
        "  if(!a.mdl&&a.np)a.np.rotation.y=(a.look||0)*.8;\n"
        "  if(a.mdl){try{animateModel(a,dt,{gk,look:a.look||0,bend:Math.max(-.5,Math.min(.5,(a.turnV||0)*.35)),v:LV,f:LF,st:LS,flex:gk*Math.sin(p+1.1)*.1*mv-.12*(a.grazeK||0),nod:((1-gk)*Math.sin(p*2+.5)*.04+gk*Math.sin(p+.4)*.06)*mv});}catch(e){reportErr('Анимация '+a.type,e);a.mdl=null;}}\n"
        "  if(a.mdl&&a.state!=='dead'&&a.state!=='charge'&&(a.spd||0)<.12){a.breathPh=(a.breathPh||Math.random()*6.28)+dt*(a.state==='graze'?2.4:1.7);a.root.position.y+=.016*Math.sin(a.breathPh)*(a.root.scale.x||1);}\n"
        "}",
        "animal_breath",
    )

    # showScreen fade polish via class reflow
    text = must_replace(
        text,
        "function showScreen(id){\n"
        "  screens.forEach(s=>{$('#'+s).hidden=s!==id;});",
        "function showScreen(id){\n"
        "  screens.forEach(s=>{const el=$('#'+s);const on=s===id;if(el.hidden===on){/* force replay */}el.hidden=!on;if(on){el.style.animation='none';void el.offsetWidth;el.style.animation='';}});",
        "show_screen_anim",
    )

    # Main loop: update foliage time + motes; keep sky/fx following camera
    text = must_replace(
        text,
        "  GRASS_U.uTime.value+=dt;skyU.uTime.value+=dt;\n"
        "  updPuffs(dt);updFx(dt);updBlood(dt);updCasings(rdt);if(G.running)updLightning(dt);\n"
        "  updCamera(rdt,now);\n"
        "  if(G.running)updHUD();\n"
        "  renderer.render(scene,camera);renderViewModel();\n"
        "}",
        "  GRASS_U.uTime.value+=dt;FOLIAGE_U.uTime.value+=dt;skyU.uTime.value+=dt;\n"
        "  updPuffs(dt);updFx(dt);updMotes(dt);updBlood(dt);updCasings(rdt);if(G.running)updLightning(dt);\n"
        "  if(fx&&fx.obj)fx.obj.position.copy(camera.position);\n"
        "  skyMesh.position.copy(camera.position);\n"
        "  updCamera(rdt,now);\n"
        "  if(G.running)updHUD();\n"
        "  renderer.render(scene,camera);renderViewModel();\n"
        "}",
        "loop_updates",
    )

    # Tone mapping / exposure for richer look (three r128 supports these)
    text = must_replace(
        text,
        "renderer.shadowMap.enabled=!(save&&save.gfx==='low');renderer.shadowMap.type=THREE.PCFSoftShadowMap;",
        "renderer.shadowMap.enabled=!(save&&save.gfx==='low');renderer.shadowMap.type=THREE.PCFSoftShadowMap;"
        "if(renderer.outputEncoding!==undefined)renderer.outputEncoding=THREE.sRGBEncoding;"
        "if(renderer.toneMapping!==undefined){renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;}",
        "tone_mapping",
    )

    # Local GamePix stub so missing SDK never breaks
    text = must_replace(
        text,
        '<script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js"></script>',
        '<script>window.GamePix=window.GamePix||{lang:()=>navigator.language||"en",localStorage:{get:k=>null,set:()=>{}},game:{score:()=>{},level:()=>{},happyTime:()=>{}},ads:{show:c=>c&&c(),isAdAvailable:()=>false},on:()=>{}};</script>\n'
        '<script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js" onerror="console.info(\'GamePix SDK skipped (local)\')"></script>',
        "gamepix_stub",
    )

    OUT.write_text(text)
    print(f"Wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
