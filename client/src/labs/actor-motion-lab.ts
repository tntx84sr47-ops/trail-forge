import {sampleAnimal,freshAnimalSample} from '../actors/animal-motion.ts';
import {hoofTrack,equineLegIK,faceSignals,ClothMotion,type HorseGait} from '../render/gfx/actor-motion-study.ts';
/** Actual legacy sampling function vs new mathematical track. Not a game render.
 * Deliberately exposes reach errors, ground contact and full speed in one view. */
export function mountActorMotionLab():()=>void{
 const root=document.createElement('section');root.style.cssText='position:fixed;inset:0;background:#202825;color:white;font:14px system-ui;display:flex;flex-direction:column';
 const bar=document.createElement('div');bar.style.cssText='padding:8px;display:flex;gap:8px;align-items:center';
 const mode=document.createElement('select');for(const g of ['walk','trot','gallop']){const o=document.createElement('option');o.value=g;o.textContent=g;mode.append(o);}
 const pause=document.createElement('button');pause.textContent='Pause';bar.append('Motion study',mode,pause);
 const canvas=document.createElement('canvas');canvas.style.cssText='width:100%;flex:1;min-height:0';root.append(bar,canvas);document.body.append(root);
 const ctx=canvas.getContext('2d')!;let frame=0,stopped=false,t=0,last=0,closed=false;const cloth=new ClothMotion(),old=freshAnimalSample();
 pause.onclick=()=>{stopped=!stopped;pause.textContent=stopped?'Play':'Pause';};mode.onchange=()=>{t=0;cloth.reset();};
 const draw=(now:number)=>{
  if(closed)return;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;if(!stopped)t+=dt;
  const W=canvas.clientWidth,H=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,3);
  if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  const g=mode.value as HorseGait,speed=g==='walk'?1.2:g==='trot'?3:5.8,stride=g==='walk'?.9:g==='trot'?1.3:1.9,phase=t*speed/stride;
  sampleAnimal(old,'horse',phase,speed);
  const px=Math.min(W/6.5,H/3.1),ground=H*.73;
  const line=(a:number[],b:number[],color:string,w:number)=>{ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a[0]!,a[1]!);ctx.lineTo(b[0]!,b[1]!);ctx.stroke();};
  function horse(cx:number,after:boolean){
   const xy=(x:number,y:number)=>[cx+x*px,ground-y*px];
   ctx.fillStyle='#dfe6d9';ctx.font='bold 14px system-ui';ctx.fillText(after?'New contact + joint study':'Original rigid leg sample',cx-W*.22,24);
   line(xy(-1.5,0),xy(1.5,0),'#819085',1);
   const offset=after?0:old.bob;
   for(let i of [1,3,0,2]){
    const x=i<2?.4:-.5,c=i%2?'#786e5c':'#d4a174';
    const hip=xy(x,1.12+offset);
    if(after){
     const q=hoofTrack(phase,i,g,stride),down=.90-q.lift,j=equineLegIK(q.forward,down,.58,.55,i<2?1:-1);
     const knee=xy(x+.58*Math.sin(j.upper),1.12-.58*Math.cos(j.upper));
     const ankle=xy(x+.58*Math.sin(j.upper)+.55*Math.sin(j.upper+j.lower),1.12-.58*Math.cos(j.upper)-.55*Math.cos(j.upper+j.lower));
     line(hip,knee,c,7);line(knee,ankle,c,5);line(ankle,[ankle[0]!+8,ankle[1]!+px*.22],q.stance?'#a6c89c':'#dbb274',4);
    }else{
     const a=[old.leg0,old.leg1,old.leg2,old.leg3][i]!;
     const foot=xy(x+1.12*Math.sin(a),1.12+offset-1.12*Math.cos(a));line(hip,foot,c,7);
    }
   }
   ctx.fillStyle='#866141';ctx.beginPath();ctx.ellipse(cx,ground-(1.25+offset)*px,.97*px,.41*px,0,0,Math.PI*2);ctx.fill();
   line(xy(.55,1.42+offset),xy(1.08,2.04+offset),'#866141',px*.29);line(xy(1.05,2.04+offset),xy(1.44,1.96+offset),'#866141',px*.19);
  }
  horse(W*.25,false);horse(W*.75,true);
  const face=faceSignals({time:t,seed:0,gazeX:0,gazeY:0,speech:0,expression:'neutral'}),c=cloth.update(stopped?0:dt,speed,Math.sin(t*3)*3,0,phase*Math.PI*2);
  ctx.font='12px system-ui';ctx.fillStyle='#c8d1c7';ctx.fillText('New blink '+face.blink.toFixed(2)+' | cloth bend '+c.bend.toFixed(3)+' m | '+g+' | model-space study, not WebGL',10,H-14);
  frame=requestAnimationFrame(draw);
 };frame=requestAnimationFrame(draw);
 return ()=>{closed=true;cancelAnimationFrame(frame);root.remove();};
}
