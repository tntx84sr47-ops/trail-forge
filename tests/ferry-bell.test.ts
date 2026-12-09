import {describe,expect,it} from 'vitest';
import {ferryBell} from '../client/src/audio/bank/bell';

const RATE=24000,STRIKE=880;
const pcm=ferryBell(2.2,STRIKE,1,RATE);

function rms(a:Float32Array,from:number,to:number){
  const s=Math.max(0,Math.floor(from*RATE)),e=Math.min(a.length,Math.floor(to*RATE));
  let x=0;for(let i=s;i<e;i++)x+=a[i]!*a[i]!;
  return Math.sqrt(x/Math.max(1,e-s));
}
function power(a:Float32Array,f:number,from:number,to:number){
  const s=Math.floor(from*RATE),e=Math.floor(to*RATE),n=e-s;let re=0,im=0;
  for(let i=0;i<n;i++){const v=a[s+i]!*(.5-.5*Math.cos(2*Math.PI*i/(n-1)));const p=2*Math.PI*f*i/RATE;re+=v*Math.cos(p);im+=v*Math.sin(p);}
  return re*re+im*im;
}

describe('ferry-bell PCM',()=>{
  it('has a length of 1.8-2.6 s and peak <= 1',()=>{
    const sec=pcm.length/RATE;
    expect(sec).toBeGreaterThanOrEqual(1.8);
    expect(sec).toBeLessThanOrEqual(2.6);
    let peak=0;for(const v of pcm)peak=Math.max(peak,Math.abs(v));
    expect(peak).toBeLessThanOrEqual(1);
    expect(peak).toBeGreaterThan(.1);
  });
  it('is deterministic',()=>{
    expect(Array.from(ferryBell(2.2,STRIKE,1,RATE).slice(0,500))).toEqual(Array.from(pcm.slice(0,500)));
  });
  it('has three onsets near 0, 0.42 and 0.84 s',()=>{
    for(const t of [0,.42,.84]){
      const hit=Math.max(...[0,.005,.01,.015,.02,.025].map(d=>rms(pcm,t+d,t+d+.01)));
      const before=t===0?0:rms(pcm,t-.05,t-.01);
      expect(hit).toBeGreaterThan(before*1.5);
      expect(hit).toBeGreaterThan(.02);
    }
    // between strokes the energy decays (no extra onset)
    expect(rms(pcm,.3,.4)).toBeLessThan(rms(pcm,.42,.47));
  });
  it('is inharmonic: energy at the 1.19 tierce, little in a gap between partials',()=>{
    const tierce=power(pcm,STRIKE*1.19,.02,.4);
    const gap=power(pcm,STRIKE*1.345,.02,.4);
    expect(tierce).toBeGreaterThan(gap*5);
    // and no energy at a pure harmonic series position unrelated to bell partials
    expect(tierce).toBeGreaterThan(power(pcm,STRIKE*1.25,.02,.4)*3);
  });
  it('tail is not cut: last 50 ms is nearly silent',()=>{
    expect(rms(pcm,2.15,2.2)).toBeLessThan(rms(pcm,0,.1)*.05);
  });
});
