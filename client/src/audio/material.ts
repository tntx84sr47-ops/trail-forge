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
export function materialSound(name:string,seconds:number,variant:number,rate:number):Float32Array|null{
  const r=rng(seedFor(name,variant)),o=new Float32Array(Math.ceil(seconds*rate)),p=.88+variant*.115+r()*.025, j=.008+r()*.012;
  const hit=name.startsWith('hit-')||name.startsWith('craft-')||name.startsWith('door-')||['chest','build','build-complete','demolish'].includes(name);
  if(name==='tree-fall'){
    for(let k=0;k<8;k++){const t=.04+k*.085+r()*.05;modal(o,rate,r,t,WOOD,.33,p*(1.6-k*.09));noiseLayer(o,rate,r,t,.09,250,3600,.35,.005,5);}
    noiseLayer(o,rate,r,.19,.94,180,2600,.9,.12,1.2);impact(o,rate,r,.94+j,WOOD,1.25,.55);noiseLayer(o,rate,r,.95,.53,25,370,1,.02,2.4);
  }else if(hit){
    if(name==='hit-grass'||name==='hit-water'||name==='craft-campfire'||name==='craft-furnace'){
      const water=name==='hit-water',grass=name==='hit-grass';noiseLayer(o,rate,r,0,seconds,water?160:grass?450:220,water?2400:grass?5700:1600,.9,.018,2);
      for(let k=0;k<4;k++)noiseLayer(o,rate,r,j+k*seconds/5,.045,700,4200,.28,.004,5);
      if(water)modal(o,rate,r,.06,[[175,.04,.5],[390,.06,.25]],.6,p);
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
    if(name==='thunder'){noiseLayer(o,rate,r,0,seconds,22,190,1,.18,1.5);noiseLayer(o,rate,r,.13,seconds-.13,35,330,.35,.24,2);modal(o,rate,r,.2,[[38,.35,.7],[61,.28,.32]],.35,p);}
    else if(name==='roof-rain'){for(let k=0;k<7;k++){const t=r()*(seconds-.035);noiseLayer(o,rate,r,t,.035,400,2900,.35+r()*.3,.004,4);modal(o,rate,r,t,WOOD,.15,p*2);}}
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
export type BedLoop='wind'|'water'|'rain';
/** Circular filtered noise plus crossfade; first and last sample and slope meet. */
export function bedLoop(name:BedLoop,variant=0,rate=24000):Float32Array{
  const n=rate*4,extra=Math.floor(rate*.24),raw=new Float32Array(n+extra),r=rng(seedFor(name,variant));let a=0,b=0;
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
