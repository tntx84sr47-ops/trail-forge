import {TAU,rng,seedFor,modal,pluck,noiseLayer,finish} from './material';
/** Species-specific source/filter model. Calls are gentle stylisations, not field recordings. */
type Call=readonly [base:number,end:number,formant:number,second:number,index:number,breath:number,count:number,pulse:number];
const CALLS:Record<string,Call>={
  bird:[2250,3200,3300,4900,1.15,.06,3,1],ibis:[290,205,800,1500,.58,.45,2,2],heron:[180,270,650,1750,2.2,.52,2,3],
  pelican:[105,160,450,1000,.7,.65,2,2],flamingo:[320,210,760,1360,1.1,.28,2,1],peacock:[550,355,1120,2130,1.3,.24,2,1],
  spoonbill:[150,235,480,1250,.8,.56,3,3],crane:[690,940,1260,2300,.85,.12,2,1],osprey:[1550,1120,2300,4100,1.5,.11,3,1],
  frog:[92,140,350,680,2.4,.16,3,3],crocodile:[78,55,350,990,.45,.92,1,1],lizard:[430,210,1750,3900,.3,.94,3,2],
  manatee:[340,565,780,1300,.38,.54,2,1],deer:[96,180,450,980,.9,.75,2,1],wolf:[235,330,650,1150,.28,.08,1,1],
  small:[245,420,850,1600,.8,.39,2,2],fear:[540,720,1300,2100,.65,.18,2,1],horse:[95,70,410,950,.6,.83,2,2],
};
function resonator(hz:number,bandwidth:number,sr:number){const d=Math.exp(-Math.PI*bandwidth/sr),a=2*d*Math.cos(TAU*Math.min(hz,sr*.44)/sr),b=-d*d;let y1=0,y2=0;return (x:number)=>{const y=(1-d)*x+a*y1+b*y2;y2=y1;y1=y;return y;};}
export function animalSound(name:string,seconds:number,v:number,sr:number):Float32Array|null{
  const key=name==='horse-snort'?'horse':name.startsWith('animal-')?name.slice(7):'';const cfg=CALLS[key];if(!cfg)return null;
  const [base,end,f1,f2,index,breath,count,pulse]=cfg,r=rng(seedFor(name,v)),o=new Float32Array(Math.ceil(seconds*sr));
  const shift=.92+v*.08+r()*.025;const per=seconds/(count+.22),offset=r()*.009;
  for(let j=0;j<count;j++){
    const start=offset+j*per+(j?r()*.024:0),dur=per*(.64+r()*.25),i0=Math.floor(start*sr),n=Math.floor(dur*sr);let ph=0,mod=0,low=0;
    const a=resonator(f1*(.88+v*.12),Math.max(100,f1*.22),sr),b=resonator(f2*(1.1-v*.08),Math.max(160,f2*.25),sr);
    for(let i=0;i<n&&i+i0<o.length;i++){
      const p=i/n,t=i/sr,shape=key==='wolf'?Math.sin(Math.PI*p):p;
      const f=(base+(end-base)*shape)*shift*(1+.035*Math.sin(TAU*(5+j)*t));ph+=TAU*f/sr;mod+=TAU*f*(key==='frog'?2.03:1.47)/sr;
      const w=r()*2-1;low=.70*low+.30*w;const fm=Math.sin(ph+index*(.55+.45*Math.sin(Math.PI*p))*Math.sin(mod));
      const exc=fm*(1-breath)+(w-low*.6)*breath*.8;const env=Math.sin(Math.PI*p)**(key==='wolf'?1.8:.85)*(pulse>1?.55+.45*Math.sin(Math.PI*p*pulse)**2:1);
      o[i0+i]+=(.48*exc+.27*a(exc)+.20*b(exc))*env;
    }
  }
  if(key==='lizard'||key==='manatee'||key==='deer'||key==='horse')noiseLayer(o,sr,r,.015,seconds*.85,key==='manatee'?100:240,key==='lizard'?4900:1300,.25,.035,2);
  return finish(o,sr,key==='wolf'?.018:.031);
}
/** Warm modal mallets / plucked wood and gentle air; all new motifs are procedural. */
export function instrumentSound(name:string,seconds:number,frequency:number,v:number,sr:number,notes?:readonly number[]):Float32Array|null{
  const r=rng(seedFor(name,v)),o=new Float32Array(Math.ceil(seconds*sr));
  if(name.startsWith('music-pad-')){
    // Warm pads are bandlimited below ~2 kHz. Synthesize at 6 kHz then interpolate;
    // avoids four expensive full-rate oscillator loops during a cache miss.
    const lowRate=Math.min(sr,6000),low=new Float32Array(Math.ceil(seconds*lowRate)),env=new Float32Array(low.length);
    for(let i=0;i<env.length;i++)env[i]=Math.sin(Math.PI*i/env.length)**1.4;
    const minor=['music-pad-night','music-pad-rain','music-pad-tension'].includes(name),intervals=minor?[0,3,7,14]:[0,4,7,14];
    for(let k=0;k<intervals.length;k++){
      const f=frequency/2*2**(intervals[k]!/12),ph=r()*TAU,det=.0015*(v-1),angle=TAU*f*(1+det)/lowRate,angle2=TAU*f*1.002*3/lowRate;
      const c=2*Math.cos(angle),c2=2*Math.cos(angle2),cH=2*Math.cos(2*angle);let x0=Math.sin(ph),x1=Math.sin(ph+angle),y0=0,y1=Math.sin(angle2),z0=Math.sin(.4),z1=Math.sin(.4+2*angle);
      for(let i=0;i<low.length;i++){
        low[i]+=(x0+.24*z0+.12*y0)*env[i]!*(k===0?.38:.20);const x=c*x1-x0,y=c2*y1-y0,z=cH*z1-z0;x0=x1;x1=x;y0=y1;y1=y;z0=z1;z1=z;
      }
      pluck(low,lowRate,r,.09+k*.07,f*2,2.8,.10,.999);
    }
    noiseLayer(low,lowRate,r,.2,seconds-.4,300,1700,.07,.8,.2);
    for(let i=0;i<o.length;i++){const t=i*lowRate/sr,k=Math.floor(t),q=t-k;o[i]=(low[k]??0)*(1-q)+(low[k+1]??0)*q;}
    return finish(o,sr,.027);
  }
  if(name==='music-melody'){
    pluck(o,sr,r,0,frequency,seconds,.85,.997);let ph=0;
    for(let i=0;i<o.length;i++){const t=i/sr,p=i/o.length;ph+=TAU*frequency*(1+.006*Math.sin(TAU*5*t))/sr;o[i]+=(Math.sin(ph)+.13*Math.sin(2*ph))*.13*Math.sin(Math.PI*p)**1.6;}
    noiseLayer(o,sr,r,.035,seconds*.75,650,2200,.10,.12,1.1);return finish(o,sr,.026);
  }
  if(name==='music-percussion'){modal(o,sr,r,.002,[[83,.09,.8],[139,.04,.35],[241,.022,.2]],.8,.9+v*.1);noiseLayer(o,sr,r,.005,seconds*.7,350,1800,.38,.012,3);return finish(o,sr,.023);}
  const ui=name.startsWith('ui-')||name.startsWith('queue-')||['capture','goal','level-up','skill-point','travel','craft','pickup','hurt'].includes(name);
  if(ui){
    const melody:readonly number[]=notes??(name==='ui-error'||name==='queue-full'||name==='queue-cancel'?[0,-3]:name==='ui-close'?[5,0]:name==='hurt'?[0,-2]:[0]);
    const f=(name==='hurt'?220:name==='ui-error'||name==='queue-full'?330:frequency*.83)*(.96+v*.04);
    for(let k=0;k<melody.length;k++){
      const t=k*seconds/(melody.length+.7)+r()*.004,hz=f*2**(melody[k]!/12),d=seconds/(melody.length+.25);
      modal(o,sr,r,t,[[hz,d*.42,.75],[hz*2.01,d*.21,.22],[hz*3.91,d*.10,.07]],1);pluck(o,sr,r,t,hz,d,.42,.986);
    }noiseLayer(o,sr,r,0,Math.min(.04,seconds),350,1450,.1,.008,4);return finish(o,sr,name==='hurt'?.023:.030);
  }
  if(name==='eat'||name==='drink'||name==='net'||name==='dart'||name==='horse-mount'){
    for(let k=0;k<(name==='eat'?4:3);k++){const t=k*seconds/4+r()*.012;noiseLayer(o,sr,r,t,seconds*.45,name==='drink'?100:260,name==='dart'?4200:1900,.65,.009,3);modal(o,sr,r,t,[[name==='drink'?230+r()*130:120+r()*160,.035,.4]],.5);}
    return finish(o,sr,.032);
  }
  if(name==='bed-night'||name==='bed-cicadas'){
    const f=name==='bed-night'?2700:3800;for(let j=0;j<4;j++){const t=j*seconds/5+r()*.012;modal(o,sr,r,t,[[f*(.92+v*.06),.014,.75],[f*1.15,.008,.12]],.8);noiseLayer(o,sr,r,t,seconds*.17,1500,5000,.15,.005,4);}return finish(o,sr,.025);
  }
  if(name==='low-hp-heartbeat'){
    modal(o,sr,r,.026+v*.015,[[62,.078,1],[105,.05,.45]],1,.90+v*.10);modal(o,sr,r,.18+v*.025,[[52,.075,.7],[95,.03,.23]],1,1.08-v*.07);noiseLayer(o,sr,r,.26+v*.02,.53,100,630+v*120,.35,.11,1.6);return finish(o,sr,.017,.14);
  }
  return null;
}
