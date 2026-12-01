#!/usr/bin/env python3
"""Toddler mode for Adam (1y 8m): big-touch mini-games, no hunting."""
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n{old[:220]}")
    return text.replace(old, new, 1)


CSS = r"""
/* === Adam toddler mode (1y 8m) === */
#adam.screen,#adamTap.screen,#adamBubbles.screen,#adamPaint.screen{
  background:linear-gradient(160deg,#ffe8c8 0%,#ffd0e8 42%,#c8f0ff 100%);
  color:#3a2a18;padding:18px;align-items:stretch;justify-content:flex-start;overflow:hidden}
#adam .panel,#adamTap .panel,#adamBubbles .panel,#adamPaint .panel{max-width:none;margin:0;width:100%;height:100%;display:flex;flex-direction:column}
.adam-title{font-family:"Fredoka",Oswald,system-ui,sans-serif;font-size:clamp(34px,8vw,64px);line-height:1;margin:0 0 8px;color:#d45520;text-align:center}
.adam-sub{text-align:center;font-size:clamp(16px,3.5vw,22px);color:#6a4a38;margin:0 0 18px}
.adam-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;flex:1;align-content:center}
.adam-card{border:0;border-radius:28px;min-height:150px;font:700 clamp(22px,5vw,34px)/1.1 "Fredoka",Oswald,system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 12px 0 rgba(0,0,0,.12);transition:transform .12s ease;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:18px}
.adam-card:active{transform:translateY(6px);box-shadow:0 4px 0 rgba(0,0,0,.12)}
.adam-card .emoji{font-size:clamp(42px,10vw,72px);line-height:1;filter:drop-shadow(0 4px 0 rgba(0,0,0,.1))}
.adam-card.tap{background:linear-gradient(160deg,#ff8a4c,#ff5a7a)}
.adam-card.bub{background:linear-gradient(160deg,#4cc9ff,#6a7dff)}
.adam-card.paint{background:linear-gradient(160deg,#8adf5a,#2db86a)}
.adam-exit{position:fixed;right:10px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:30;width:54px;height:54px;border-radius:50%;border:3px solid rgba(255,255,255,.7);background:rgba(40,30,20,.25);color:#fff;font:700 13px Rubik,system-ui,sans-serif;opacity:.45}
.adam-exit.holding{opacity:1;background:rgba(180,40,40,.85)}
.adam-stage{position:relative;flex:1;border-radius:24px;overflow:hidden;background:rgba(255,255,255,.35);touch-action:none;user-select:none}
.adam-hud{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:8px 0 10px;font:700 20px "Fredoka",Oswald,system-ui,sans-serif;color:#5a3a28}
.adam-back{border:0;border-radius:18px;padding:12px 18px;background:#fff6;font:700 16px Rubik,system-ui,sans-serif;color:#5a3a28}
.adam-friend{position:absolute;width:min(28vw,140px);height:min(28vw,140px);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:min(18vw,92px);transform:scale(0);animation:adamPop .45s cubic-bezier(.2,1.4,.4,1) forwards;filter:drop-shadow(0 8px 0 rgba(0,0,0,.12));pointer-events:none}
@keyframes adamPop{0%{transform:scale(0) rotate(-12deg)}70%{transform:scale(1.12) rotate(4deg)}100%{transform:scale(1)}}
.adam-bubble{position:absolute;border-radius:50%;border:4px solid rgba(255,255,255,.65);box-shadow:inset -8px -10px 0 rgba(255,255,255,.25),0 8px 16px rgba(0,0,0,.08);animation:adamFloat 3.2s ease-in-out infinite}
@keyframes adamFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-18px)}}
.adam-popfx{position:absolute;pointer-events:none;font-size:42px;animation:adamGone .5s ease-out forwards}
@keyframes adamGone{to{opacity:0;transform:scale(1.8)}}
#adamPaintCanvas{width:100%;height:100%;display:block;touch-action:none;border-radius:24px;background:#fff}
.adam-swatch{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:10px}
.adam-swatch button{width:48px;height:48px;border-radius:50%;border:4px solid #fff;box-shadow:0 4px 0 rgba(0,0,0,.12);cursor:pointer}
.adam-swatch button.on{outline:3px solid #333;outline-offset:2px}
"""

JS = r"""
/* ---------- Adam toddler mini-games (1y 8m) ---------- */
const ADAM={game:null,score:0,exitHold:0,exitTimer:null,raf:0,bubbles:[],paintColor:'#ff5a7a'};
function adamOpen(which){
  audio();
  document.body.classList.add('adam-on');
  showScreen(which||'adam');
  adamBindExit();
  if(which==='adamTap')adamStartTap();
  if(which==='adamBubbles')adamStartBubbles();
  if(which==='adamPaint')adamStartPaint();
}
function adamClose(){
  adamStopAll();
  document.body.classList.remove('adam-on');
  showScreen('menu');
}
function adamBindExit(){
  document.querySelectorAll('.adam-exit').forEach(btn=>{
    btn.onpointerdown=e=>{e.preventDefault();btn.classList.add('holding');ADAM.exitHold=performance.now();
      clearInterval(ADAM.exitTimer);ADAM.exitTimer=setInterval(()=>{
        if(performance.now()-ADAM.exitHold>1600){clearInterval(ADAM.exitTimer);btn.classList.remove('holding');adamClose();}
      },80);};
    const up=()=>{btn.classList.remove('holding');clearInterval(ADAM.exitTimer);};
    btn.onpointerup=up;btn.onpointerleave=up;btn.onpointercancel=up;
  });
}
function adamStopAll(){
  ADAM.game=null;cancelAnimationFrame(ADAM.raf);ADAM.bubbles=[];
  const stage=$('#adamTapStage');if(stage)stage.innerHTML='';
  const bstage=$('#adamBubStage');if(bstage)bstage.innerHTML='';
}
function adamBeep(kind){
  audio();
  if(kind==='soft'){tone(520,.08,.08,'sine');tone(780,.1,.06,'sine',.05);}
  else if(kind==='pop'){tone(280,.05,.1,'triangle');tone(640,.08,.08,'sine',.03);}
  else if(kind==='yay'){tone(660,.07,.1,'sine');tone(880,.09,.08,'sine',.06);tone(1180,.12,.07,'sine',.12);}
  else {tone(440,.06,.08,'sine');}
}
function adamBumpScore(el){ADAM.score++;if(el)el.textContent=String(ADAM.score);if(ADAM.score%5===0)adamBeep('yay');}

function adamStartTap(){
  ADAM.game='tap';ADAM.score=0;const sc=$('#adamTapScore');if(sc)sc.textContent='0';
  const stage=$('#adamTapStage');if(!stage)return;stage.innerHTML='';
  const pals=['🦌','🐗','🦊','🐻','🐦','🐠','🐶','🐱','🌟','🎈'];
  const colors=['#ffd36a','#ff9bb3','#9ad7ff','#b6f28a','#ffc09f','#d5b3ff'];
  stage.onclick=stage.ontouchstart=function(e){
    e.preventDefault();
    const rect=stage.getBoundingClientRect();
    const src=e.changedTouches?e.changedTouches[0]:e;
    const x=((src.clientX-rect.left)/rect.width)*100;
    const y=((src.clientY-rect.top)/rect.height)*100;
    const f=document.createElement('div');f.className='adam-friend';
    f.textContent=pals[Math.floor(Math.random()*pals.length)];
    f.style.left=Math.max(2,Math.min(78,x-10))+'%';
    f.style.top=Math.max(2,Math.min(72,y-10))+'%';
    f.style.background=colors[Math.floor(Math.random()*colors.length)];
    stage.appendChild(f);adamBeep('soft');adamBumpScore(sc);
    setTimeout(()=>{f.style.transition='opacity .35s, transform .35s';f.style.opacity='0';f.style.transform='scale(1.3)';},700);
    setTimeout(()=>f.remove(),1100);
    while(stage.children.length>14)stage.removeChild(stage.firstChild);
  };
}

function adamStartBubbles(){
  ADAM.game='bubbles';ADAM.score=0;ADAM.bubbles=[];
  const sc=$('#adamBubScore');if(sc)sc.textContent='0';
  const stage=$('#adamBubStage');if(!stage)return;stage.innerHTML='';
  const colors=['#7ad7ff','#ff9ed1','#ffe066','#b4f07a','#c9a6ff','#ffb07a'];
  function spawn(){
    if(ADAM.game!=='bubbles')return;
    const b=document.createElement('div');b.className='adam-bubble';
    const size=56+Math.random()*70;
    b.style.width=b.style.height=size+'px';
    b.style.left=(Math.random()*78+4)+'%';
    b.style.top=(Math.random()*68+8)+'%';
    b.style.background=colors[Math.floor(Math.random()*colors.length)];
    b.style.animationDelay=(-Math.random()*2)+'s';
    const hit=e=>{e.preventDefault();e.stopPropagation();
      const fx=document.createElement('div');fx.className='adam-popfx';fx.textContent='✨';
      fx.style.left=b.style.left;fx.style.top=b.style.top;stage.appendChild(fx);
      b.remove();adamBeep('pop');adamBumpScore(sc);setTimeout(()=>fx.remove(),500);};
    b.onpointerdown=hit;stage.appendChild(b);
    setTimeout(()=>{if(b.parentNode)b.remove();},4200);
  }
  for(let i=0;i<7;i++)setTimeout(spawn,i*180);
  const loop=()=>{if(ADAM.game!=='bubbles')return;if(stage.children.length<9)spawn();ADAM.raf=requestAnimationFrame(()=>setTimeout(loop,480));};
  loop();
  stage.onpointerdown=e=>{if(e.target===stage){spawn();adamBeep('soft');}};
}

function adamStartPaint(){
  ADAM.game='paint';ADAM.score=0;const sc=$('#adamPaintScore');if(sc)sc.textContent='0';
  const canvas=$('#adamPaintCanvas');if(!canvas)return;
  const ctx=canvas.getContext('2d');
  function resize(){const r=canvas.parentElement.getBoundingClientRect();const dpr=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.floor(r.width*dpr);canvas.height=Math.floor(r.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,r.width,r.height);}
  resize();
  let drawing=false,last=null;
  const colors=['#ff5a7a','#ffb020','#5ad0ff','#6adf5a','#b06dff','#333333'];
  const sw=$('#adamSwatches');if(sw){sw.innerHTML='';colors.forEach((c,i)=>{const b=document.createElement('button');b.style.background=c;if(i===0)b.className='on';
    b.onclick=()=>{ADAM.paintColor=c;sw.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));adamBeep('soft');};sw.appendChild(b);});}
  function pos(e){const r=canvas.getBoundingClientRect();const s=e.touches?e.touches[0]:e;return {x:s.clientX-r.left,y:s.clientY-r.top};}
  function blob(p){ctx.fillStyle=ADAM.paintColor;ctx.beginPath();ctx.arc(p.x,p.y,18+Math.random()*16,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.arc(p.x-6,p.y-6,6,0,Math.PI*2);ctx.fill();}
  function draw(p){if(!last){blob(p);last=p;return;}ctx.strokeStyle=ADAM.paintColor;ctx.lineWidth=28;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();blob(p);last=p;}
  canvas.onpointerdown=e=>{e.preventDefault();drawing=true;last=null;draw(pos(e));adamBeep('soft');adamBumpScore(sc);canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(!drawing)return;e.preventDefault();draw(pos(e));};
  canvas.onpointerup=canvas.onpointercancel=()=>{drawing=false;last=null;};
  const clearBtn=$('#adamPaintClear');if(clearBtn)clearBtn.onclick=()=>{resize();adamBeep('yay');};
}
"""


def main() -> None:
    text = HTML.read_text("utf-8")
    if "Adam toddler mini-games" in text or "adamStartTap" in text:
        print("Adam mode already present")
        return

    # Font for soft toddler look
    if "Fredoka" not in text:
        text = must_replace(
            text,
            "family=Oswald:wght@400;600;700&family=Rubik:wght@400;500&display=swap",
            "family=Oswald:wght@400;600;700&family=Rubik:wght@400;500&family=Fredoka:wght@600;700&display=swap",
            "font",
        )

    if "/* === Adam toddler mode" not in text:
        text = must_replace(
            text,
            "@keyframes wp{from{opacity:.75}to{opacity:1}}",
            "@keyframes wp{from{opacity:.75}to{opacity:1}}\n" + CSS,
            "css",
        )

    # Menu button - big friendly entry near play
    if 'id="bAdam"' not in text:
        text = must_replace(
            text,
            '<button class="btn primary" id="bPlay" data-i18n="menu.play"></button>',
            '<button class="btn primary" id="bPlay" data-i18n="menu.play"></button>\n'
            '    <button class="btn" id="bAdam" style="width:100%;max-width:340px;margin:10px 0 6px;background:#ff8a4c;border-color:#ff8a4c;color:#fff;font:700 20px Fredoka,Oswald,sans-serif">Адам · 1 годик</button>',
            "menu_btn",
        )

    # Screens
    if 'id="adam"' not in text:
        screens = '''
<section class="screen" id="adam" hidden>
  <button class="adam-exit" type="button" aria-label="Hold to exit">hold</button>
  <div class="panel">
    <h2 class="adam-title">Адам</h2>
    <p class="adam-sub">Трогай пальчиком — тут всё для малыша</p>
    <div class="adam-grid">
      <button class="adam-card tap" id="bAdamTap" type="button"><span class="emoji">🦌</span>Зверята</button>
      <button class="adam-card bub" id="bAdamBub" type="button"><span class="emoji"> Bubbles</span>Пузыри</button>
      <button class="adam-card paint" id="bAdamPaint" type="button"><span class="emoji">🎨</span>Рисуй</button>
    </div>
  </div>
</section>
<section class="screen" id="adamTap" hidden>
  <button class="adam-exit" type="button">hold</button>
  <div class="panel">
    <div class="adam-hud"><button class="adam-back" id="bAdamBack1" type="button">←</button><span>Зверята · <b id="adamTapScore">0</b></span><span></span></div>
    <div class="adam-stage" id="adamTapStage"></div>
  </div>
</section>
<section class="screen" id="adamBubbles" hidden>
  <button class="adam-exit" type="button">hold</button>
  <div class="panel">
    <div class="adam-hud"><button class="adam-back" id="bAdamBack2" type="button">←</button><span>Пузыри · <b id="adamBubScore">0</b></span><span></span></div>
    <div class="adam-stage" id="adamBubStage"></div>
  </div>
</section>
<section class="screen" id="adamPaint" hidden>
  <button class="adam-exit" type="button">hold</button>
  <div class="panel">
    <div class="adam-hud"><button class="adam-back" id="bAdamBack3" type="button">←</button><span>Рисуй · <b id="adamPaintScore">0</b></button></span><button class="adam-back" id="adamPaintClear" type="button">очистить</button></div>
    <div class="adam-stage"><canvas id="adamPaintCanvas"></canvas></div>
    <div class="adam-swatch" id="adamSwatches"></div>
  </div>
</section>
'''
        # Fix typos in screens HTML before insert
        screens = screens.replace('<span class="emoji"> Bubbles</span>', '<span class="emoji">🫧</span>')
        screens = screens.replace(
            '<span>Рисуй · <b id="adamPaintScore">0</b></button></span>',
            '<span>Рисуй · <b id="adamPaintScore">0</b></span>',
        )
        text = must_replace(
            text,
            '<section class="screen" id="help" hidden>',
            screens + '<section class="screen" id="help" hidden>',
            "screens",
        )

    # screens array
    text = must_replace(
        text,
        "const screens=['menu','maps','arsenal','help','results','pause','hall','league','settings','reward','quests','album'];",
        "const screens=['menu','maps','arsenal','help','results','pause','hall','league','settings','reward','quests','album','adam','adamTap','adamBubbles','adamPaint'];",
        "screens_arr",
    )

    # JS helpers before startGame or after family helpers
    if "adamStartTap" not in text:
        anchor = "function startGame(){"
        if "const MODES={" in text:
            # insert before startGame still fine
            pass
        text = must_replace(text, anchor, JS + "\nfunction startGame(){", "js")

    # Wire buttons
    if "$('#bAdam')" not in text:
        text = must_replace(
            text,
            "$('#bPlay').addEventListener('click',startGame);",
            "$('#bPlay').addEventListener('click',startGame);\n"
            "$('#bAdam')&&$('#bAdam').addEventListener('click',()=>adamOpen('adam'));\n"
            "$('#bAdamTap')&&$('#bAdamTap').addEventListener('click',()=>adamOpen('adamTap'));\n"
            "$('#bAdamBub')&&$('#bAdamBub').addEventListener('click',()=>adamOpen('adamBubbles'));\n"
            "$('#bAdamPaint')&&$('#bAdamPaint').addEventListener('click',()=>adamOpen('adamPaint'));\n"
            "$('#bAdamBack1')&&$('#bAdamBack1').addEventListener('click',()=>{adamStopAll();adamOpen('adam');});\n"
            "$('#bAdamBack2')&&$('#bAdamBack2').addEventListener('click',()=>{adamStopAll();adamOpen('adam');});\n"
            "$('#bAdamBack3')&&$('#bAdamBack3').addEventListener('click',()=>{adamStopAll();adamOpen('adam');});",
            "wire",
        )

    # i18n optional labels
    if "'menu.adam'" not in text:
        text = must_replace(
            text,
            "'menu.quests':'Квесты',",
            "'menu.adam':'Адам','menu.quests':'Квесты',",
            "i18n_ru_adam",
        )
        if "'menu.quests':'Quests'," in text:
            text = must_replace(
                text,
                "'menu.quests':'Quests',",
                "'menu.adam':'Adam','menu.quests':'Quests',",
                "i18n_en_adam",
            )

    HTML.write_text(text)
    print(f"Updated {HTML} ({HTML.stat().st_size})")


if __name__ == "__main__":
    main()
