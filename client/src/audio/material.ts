/** Original procedural DSP, independent of Web Audio. All times in seconds. */
export const TAU=2*Math.PI;
export function rng(seed:number):()=>number {let x=seed>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
export function seedFor(name:string,v:number):number{let h=2166136261^Math.imul(v+1,0x9e3779b1);for(let i=0;i<name.length;i++)h=Math.imul(h^name.charCodeAt(i),16777619);return h;}
export function add(out:Float32Array,src:Float32Array,offset:number,gain=1):void{for(let i=0;i<src.length&&i+offset<out.length;i++)if(i+offset>=0)out[i+offset]+=src[i]!*gain;}
export function finish(out:Float32Array,rate:number,rms=.034,peak=.23,loop=false):Float32Array{
  if(!out.length)return out;let mean=0;for(const x of out)mean+=x;mean/=out.length;
  let sum=0,max=0;const edge=Math.max(2,Math.floor(rate*.004));
  for(let i=0;i<out.length;i++){const w=loop?1:Math.min(1,i/edge,(out.length-1-i)/edge);const x=(out[i]!-mean)*w;out[i]=x;sum+=x*x;max=Math.max(max,Math.abs(x));}
  const gain=Math.min(rms/Math.sqrt(sum/out.length||1),peak/(max||1));for(let i=0;i<out.length;i++)out[i]*=gain;if(!loop){out[0]=0;out[out.length-1]=0;}return out;
}
export function noiseLayer(out:Float32Array,rate:number,r:()=>number,start:number,duration:number,lo:number,hi:number,gain:number,attack=.009,decay=3):void{
  const offset=Math.floor(start*rate),n=Math.floor(duration*rate);let a=0,b=0;
  const ca=1-Math.exp(-TAU*Math.min(hi,rate*.42)/rate),cb=1-Math.exp(-TAU*Math.min(lo,rate*.4)/rate);
  for(let i=0;i<n&&i+offset<out.length;i++){const w=r()*2-1;a+=ca*(w-a);b+=cb*(a-b);const t=i/rate,p=i/n,e=Math.min(1,t/attack,(1-p)*12)*Math.exp(-decay*p);out[offset+i]+=(a-b)*e*gain;}
}
export type Mode=readonly [frequency:number,decay:number,gain:number];
export function modal(out:Float32Array,rate:number,r:()=>number,start:number,modes:readonly Mode[],gain=1,pitch=1):void{
  const offset=Math.floor(start*rate);for(const [f,d,g] of modes){const hz=f*pitch*(.96+r()*.08);if(hz>rate*.44)continue;const angle=TAU*hz/rate,dec=Math.exp(-1/(rate*d*(.85+r()*.3))),a=2*Math.cos(angle)*dec,b=-dec*dec;let y0=0,y1=Math.sin(angle);const n=Math.min(out.length-offset,Math.ceil(d*8*rate));for(let i=0;i<n;i++){const t=i/rate;out[i+offset]+=y0*g*gain*Math.min(1,t/.003);const z=a*y1+b*y0;y0=y1;y1=z;}}
}
export function pluck(out:Float32Array,rate:number,r:()=>number,start:number,hz:number,duration:number,gain:number,damping=.996):void{
  const offset=Math.floor(start*rate),n=Math.max(3,Math.round(rate/hz-.5)),ring=new Float32Array(n);let lp=0;for(let i=0;i<n;i++){lp=.55*lp+.45*(r()*2-1);ring[i]=lp;}let k=0;
  for(let i=0;i<duration*rate&&i+offset<out.length;i++){const next=(k+1)%n,v=ring[k]!;ring[k]=(v+ring[next]!)*.5*damping;k=next;out[offset+i]+=v*gain*Math.min(1,i/(rate*.012),Math.max(0,(duration-i/rate)/.06));}
}
const WOOD:readonly Mode[]=[[91,.075,1],[174,.045,.7],[307,.029,.38],[519,.018,.19],[1012,.011,.10]];
const STONE:readonly Mode[]=[[182,.035,.7],[526,.048,.5],[1033,.038,.48],[1887,.023,.3],[3291,.012,.18]];
const METAL:readonly Mode[]=[[337,.09,.45],[809,.14,.68],[1381,.10,.4],[2217,.068,.25],[3833,.032,.12]];
const LEATHER:readonly Mode[]=[[72,.062,1],[139,.042,.5],[249,.025,.2]];
function impact(o:Float32Array,s:number,r:()=>number,t:number,m:readonly Mode[],g=1,p=1){modal(o,s,r,t,m,g,p);noiseLayer(o,s,r,t,.07,350,2700,.36*g,.004,6);}
// Short, individually enveloped grains avoid continuous rectangular noise.
function chirp(o:Float32Array,rate:number,start:number,duration:number,f0:number,f1:number,gain:number):void{
  const offset=Math.round(start*rate),n=Math.round(duration*rate);let phase=0;
  for(let i=0;i<n&&offset+i<o.length;i++){const q=i/n;phase+=TAU*(f0+(f1-f0)*q)/rate;const e=Math.min(1,i/(rate*.0015))*Math.exp(-5*q)*Math.min(1,(1-q)*12);o[offset+i]+=gain*e*Math.sin(phase);}
}
function grains(o:Float32Array,rate:number,r:()=>number,start:number,length:number,gain:number,lo=1800,hi=6500):void{
  for(let i=0;i<Math.ceil(length/.003);i++){const t=start+i*.003+r()*.003;noiseLayer(o,rate,r,t,.002+r()*.006,lo,hi,gain*(.4+.6*r()),.0008,2.8);}
}
function sweepNoise(o:Float32Array,rate:number,r:()=>number,start:number,duration:number,f0:number,f1:number,gain:number):void{
  let low=0,band=0;const n=Math.floor(duration*rate),offset=Math.floor(start*rate);
  for(let i=0;i<n&&offset+i<o.length;i++){const q=i/n,f=f0+(f1-f0)*Math.sin(Math.PI*q);const c=Math.min(.8,2*Math.sin(Math.PI*f/rate));low+=c*band;const high=r()*2-1-low-.8*band;band+=c*high;o[offset+i]+=band*gain*Math.sin(Math.PI*q)**1.1*(.4+q);}
}
function foot(o:Float32Array,rate:number,r:()=>number,surface:string,hoof:boolean,p:number):void{
  const toe=.060+r()*.025;
  for(let k=0;k<2;k++){const t=k?toe:0,g=k?.35:1;
    if(surface==='wood')modal(o,rate,r,t,[[125,.009,1],[243,.008,.55],[517,.007,.32]],g,p*(hoof?1.3:1));
    else if(surface==='stone'){modal(o,rate,r,t,[[610,.008,.65],[1480,.006,.4],[2360,.005,.3]],g,p);noiseLayer(o,rate,r,t,.012,1200,7000,g*.45,.001,5);}
    else if(surface==='mud'){chirp(o,rate,t,.031,330*p,85*p,g*.6);chirp(o,rate,t+.012,.019,500*p,180*p,g*.32);noiseLayer(o,rate,r,t,.027,90,950,g*.7,.002,4);}
    else if(surface==='water'){noiseLayer(o,rate,r,t,.027,350,5000,g*.9,.001,5);for(let j=0;j<3;j++)chirp(o,rate,t+j*.006,.017,300*p,1200*p,g*.22);}
    else {grains(o,rate,r,t,.021,g*(surface==='grass'?1.5:1.2),surface==='grass'?1600:700,surface==='grass'?7200:4800);modal(o,rate,r,t,[[110,.008,.16],[214,.006,.1]],g*(hoof?1.9:1),p);}
  }
  // A quiet toe remains audible, but the entire step is at least 20 dB down by 120 ms.
  for(let i=Math.floor(rate*.099);i<o.length;i++)o[i]*=Math.max(0,1-(i/rate-.099)/.019);
}
export function materialSound(name:string,seconds:number,variant:number,rate:number):Float32Array|null{
  const r=rng(seedFor(name,variant)),o=new Float32Array(Math.ceil(seconds*rate)),p=.88+variant*.115+r()*.025, j=.008+r()*.012;
  const hit=name.startsWith('hit-')||name.startsWith('craft-')||name.startsWith('door-')||['chest','build','build-complete','demolish'].includes(name);
  if(name==='tree-fall'){
    impact(o,rate,r,0,WOOD,.65,p*1.2);
    for(let k=0;k<8;k++){const t=.06+k*.082+r()*.04;modal(o,rate,r,t,WOOD,.42,p*(1.6-k*.09));grains(o,rate,r,t,.025,.7,700,5500);}
    sweepNoise(o,rate,r,.15,.82,300,1500,1.2);impact(o,rate,r,.98+j,WOOD,1.6,.55);noiseLayer(o,rate,r,.98,.45,25,380,1,.003,3);grains(o,rate,r,1.02,.39,.32,1500,6200);
  }else if(hit){
    if(name==='hit-grass'){
      grains(o,rate,r,0,.11,2.5,1800,5400);let a=0,b=0;const k=1-Math.exp(-TAU*3400/rate);for(let i=0;i<o.length;i++){a+=k*(o[i]!-a);b+=k*(a-b);o[i]=b;}modal(o,rate,r,0,[[110,.012,.09],[260,.008,.05]],.75,p);
    }else if(name==='hit-water'){
      noiseLayer(o,rate,r,0,.16,300,5200,1,.001,5);for(let k=0;k<9;k++)chirp(o,rate,k*.014+r()*.006,.035,300*p,1200*p,.25+r()*.22);
    }else if(name==='craft-campfire'){
      noiseLayer(o,rate,r,0,seconds,35,190,.75,.002,1.5);for(let k=0;k<4;k++){const t=k===0?0:.035+k*.058+r()*.018;grains(o,rate,r,t,.006,.9,1000,6200);modal(o,rate,r,t,[[430,.009,.3]],.25,p);}
    }else if(name==='craft-furnace'){
      modal(o,rate,r,0,[[68,.10,1],[124,.07,.55],[189,.05,.22]],.65,p);noiseLayer(o,rate,r,0,seconds,65,420,.55,.002,1.8);sweepNoise(o,rate,r,.025,seconds-.035,160,720,.7);
    }else if(name==='hit-wood'){
      // Owner: gathering sounded like a plucked balalaika. A real axe bite is a dull knock + crack: heavily damped, no ringing partials.
      noiseLayer(o,rate,r,0,.03,1400,6000,1.1,.0006,7);
      modal(o,rate,r,0,[[120,.016,1],[230,.011,.55],[430,.007,.25]],.8,p);
      noiseLayer(o,rate,r,.002,.075,180,1100,.8,.002,6);
    }else if(name==='hit-stone'){
      // Pick on rock: a dry click and a short scrape of grit, a hint of 'chink' that dies within ~8 ms.
      noiseLayer(o,rate,r,0,.022,2200,7500,1.2,.0004,8);
      modal(o,rate,r,0,[[1250,.007,.35],[2480,.005,.22]],.7,p);
      noiseLayer(o,rate,r,.004,.06,500,2800,.55,.002,6);
      grains(o,rate,r,.02,.05,.35,1500,6000);
    }else{
      const m=name==='hit-metal'||name==='door-lock'?METAL:name==='hit-stone'?STONE:WOOD;
      impact(o,rate,r,.002,m,1,p);if(name!=='hit-metal'&&name!=='hit-stone')noiseLayer(o,rate,r,j,.12,600,3800,.24,.006,4);
      if(name.startsWith('door-')||name==='chest'||name==='build'||name==='demolish'||name==='build-complete'){
        const t=Math.min(seconds*.48,.13)+j;impact(o,rate,r,t,name==='door-lock'?METAL:WOOD,.55,p*.83);if(name!=='door-lock')pluck(o,rate,r,.025,95*p,seconds*.8,.4,.988);
        if(name==='demolish')for(let k=0;k<4;k++)impact(o,rate,r,.13+k*.055,STONE,.35,p*(1+k*.12));
      }
    }
  }else if(name.startsWith('step-')||name.startsWith('hoof-')||['jump','land-soft','land-hard','splash','swim','water-exit','roof-rain','thunder'].includes(name)){
    const hoof=name.startsWith('hoof-'),surface=name.split('-').at(-1)??'',wet=['water','splash','swim','exit'].includes(surface);
    if(name.startsWith('step-')||hoof)foot(o,rate,r,surface,hoof,p);
    else if(name==='thunder'){noiseLayer(o,rate,r,0,seconds,22,190,1,.18,1.5);noiseLayer(o,rate,r,.13,seconds-.13,35,330,.35,.24,2);modal(o,rate,r,.2,[[38,.35,.7],[61,.28,.32]],.35,p);}
    else if(name==='roof-rain'){for(let k=0;k<7;k++){const t=k===0?0:r()*(seconds-.035);noiseLayer(o,rate,r,t,.035,400,2900,.35+r()*.3,.004,4);modal(o,rate,r,t,WOOD,.15,p*2);}}
    else if(wet){for(let k=0;k<7;k++){const t=k===0?0:r()*seconds*.65;noiseLayer(o,rate,r,t,seconds*.3,100+r()*350,1200+r()*1800,.45,.009,2);modal(o,rate,r,t,[[160+r()*380,.022,.22]],.3,p);}}
    else{
      const low=surface==='sand'?120:surface==='mud'?65:surface==='grass'?280:150,high=surface==='sand'?2200:surface==='mud'?650:surface==='grass'?4200:1800;
      impact(o,rate,r,.004, surface==='stone'?STONE:surface==='wood'?WOOD:LEATHER,hoof?1:.50,p*(hoof?1.15:.85));
      noiseLayer(o,rate,r,j,seconds*.85,low,high,surface==='grass'||surface==='sand'?.95:.55,.008,3);
      if(hoof)impact(o,rate,r,seconds*.32, surface==='stone'?STONE:WOOD,.35,p*1.2);
      if(surface==='mud')noiseLayer(o,rate,r,seconds*.36,seconds*.55,80,1100,.5,.015,2);
    }
  }else if(name==='lasso'){pluck(o,rate,r,.02,112*p,seconds*.8,.7,.991);noiseLayer(o,rate,r,0,seconds,220,3200,.7,.04,2);}
  else return null;
  return finish(o,rate,name==='thunder'?.022:name==='tree-fall'?.041:.035);
}
export type BedLoop='wind'|'water'|'rain'|'birds'|'night'|'cicadas';
/** Circular filtered noise plus crossfade; first and last sample and slope meet. */
export function bedLoop(name:BedLoop,variant=0,rate=24000):Float32Array{
  const n=rate*4,extra=Math.floor(rate*.24),raw=new Float32Array(n+extra),r=rng(seedFor(name,variant));let a=0,b=0;
  if(name==='birds'||name==='night'||name==='cicadas'){
    const count=name==='birds'?5:name==='night'?13:9;
    for(let j=0;j<count;j++){
      const start=.08+j*3.7/count+r()*.08,d=name==='birds'?.18:name==='night'?.075:.24,hz=(name==='birds'?1900:name==='night'?2750:3650)*( .86+r()*.25);
      let phase=0,lp=0;const offset=Math.floor(start*rate),len=Math.floor(d*rate);
      for(let i=0;i<len&&i+offset<n;i++){const p=i/len;phase+=TAU*hz*(1+(name==='birds'?.32:.035)*Math.sin(Math.PI*p))/rate;lp=.7*lp+.3*(r()*2-1);const e=Math.sin(Math.PI*p)**2;raw[i+offset]+=e*(Math.sin(phase)*.5+(name==='cicadas'?lp*.7:.08*lp))*(name==='birds'?1:.65);}
    }
    return finish(raw.slice(0,n),rate,.022,.19,true);
  }
  const hi=name==='wind'?460:name==='water'?1700:6500,lo=name==='wind'?28:name==='water'?160:650;
  const ca=1-Math.exp(-TAU*hi/rate),cb=1-Math.exp(-TAU*lo/rate);
  for(let i=0;i<raw.length;i++){const w=r()*2-1;a+=ca*(w-a);b+=cb*(a-b);const t=i/n;raw[i]=(a-b)*(.68+.22*Math.sin(TAU*t)+.10*Math.sin(3*TAU*t+.4));}
  const o=raw.slice(0,n);for(let i=0;i<extra;i++){const q=i/(extra-1),w=.5-.5*Math.cos(Math.PI*q);o[i]=raw[n+i]!*(1-w)+raw[i]!*w;}
  return finish(o,rate,.026,.19,true);
}
export function impulseResponse(space:'field'|'forest'|'water'|'inside',rate=24000):Float32Array{
  const duration=space==='inside'?.24:space==='forest'?.29:space==='water'?.18:.08,o=new Float32Array(Math.ceil(rate*duration)),r=rng(seedFor(space,0));
  const taps=space==='inside'?[.012,.026,.041,.065]:space==='forest'?[.047,.076,.12]:space==='water'?[.031,.09]:[.028];
  for(const t of taps){const idx=Math.floor(t*rate);o[idx]=.12*Math.exp(-t*7);}
  let low=0;for(let i=Math.floor(rate*.009);i<o.length;i++){low=.6*low+.4*(r()*2-1);o[i]+=low*.006*Math.exp(-i/(rate*duration*.18));}return o;
}
