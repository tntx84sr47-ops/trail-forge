import {describe,it,expect} from 'vitest';
import {SOUND_NAMES,synthesize,PEAK_LIMIT,type SoundName} from '../client/src/audio/bank';
import {bedLoop} from '../client/src/audio/material';
import {PROGRESSIONS,chordRoot} from '../client/src/audio/music';
import {parseReviews,reviewReport} from '../client/src/audio/lab';
const sr=24000,N=256,HALF=N/2+1;
const cos=Array.from({length:HALF},(_,k)=>Float64Array.from({length:N},(_,i)=>Math.cos(2*Math.PI*k*i/N)));
const sin=Array.from({length:HALF},(_,k)=>Float64Array.from({length:N},(_,i)=>Math.sin(2*Math.PI*k*i/N)));
const window=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
function spectrum(x:Float32Array){
  const power=new Float64Array(HALF);const work=new Float64Array(N);
  // Four fixed interior windows plus the window around the strongest transient.
  let peakAt=0;for(let i=1;i<x.length;i++)if(Math.abs(x[i]!)>Math.abs(x[peakAt]!))peakAt=i;
  const starts=[.10,.30,.50,.75].map(p=>Math.floor((x.length-N)*p));starts.push(Math.max(0,Math.min(x.length-N,peakAt-(N>>1))));
  for(const start of starts){for(let i=0;i<N;i++)work[i]=(x[start+i]??0)*window[i]!;for(let k=0;k<HALF;k++){let a=0,b=0;for(let i=0;i<N;i++){a+=work[i]!*cos[k]![i]!;b+=work[i]!*sin[k]![i]!;}power[k]+=a*a+b*b;}}
  let total=0,weighted=0,log=0;for(let k=0;k<HALF;k++){const q=power[k]!+1e-12;total+=q;weighted+=q*k*sr/N;log+=Math.log(q);}return {centroid:weighted/total,flatness:Math.exp(log/HALF)/(total/HALF)};
}
function corr(a:Float32Array,b:Float32Array){let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i++){const x=a[i]!,y=b[i]!;ab+=x*y;aa+=x*x;bb+=y*y;}return ab/Math.sqrt(aa*bb);}
function measure(a:Float32Array){let mean=0,peak=0,energy=0,first=-1;for(const x of a){if(!Number.isFinite(x))throw Error("Non-finite PCM");mean+=x;peak=Math.max(peak,Math.abs(x));energy+=x*x;}for(let i=0;i<a.length;i++)if(Math.abs(a[i]!)>=peak*.1){first=i;break;}return {dc:mean/a.length,peak,rms:Math.sqrt(energy/a.length),attack:first/sr,seconds:a.length/sr};}
function category(n:SoundName):'animal'|'music'|'movement'|'material'|'nature'|'ui'{if(n.startsWith('animal-')||n==='horse-snort')return 'animal';if(n.startsWith('music-'))return 'music';if(n.startsWith('step-')||n.startsWith('hoof-')||['jump','land-soft','land-hard','splash','swim','water-exit'].includes(n))return 'movement';if(n.startsWith('hit-')||n.startsWith('door-')||n.startsWith('craft-')||['tree-fall','chest','build','demolish','build-complete'].includes(n))return 'material';if(n.startsWith('bed-')||n==='roof-rain'||n==='thunder')return 'nature';return 'ui';}
const bands={animal:[70,9000],music:[45,2000],movement:[50,6500],material:[60,9000],nature:[35,9000],ui:[35,6500]} as const;
describe('A2 sound design',()=>{
 it('finite PCM, category spectra, bounded attacks, duration and variant correlation',()=>{for(const name of SOUND_NAMES){const c=category(name),[lo,hi]=bands[c];const a=synthesize(name,0),b=synthesize(name,1),d=synthesize(name,2);for(const pcm of [a,b,d]){const m=measure(pcm);expect(m.peak,name).toBeLessThanOrEqual(PEAK_LIMIT);expect(Math.abs(m.dc),name).toBeLessThan(.002);expect(m.seconds,name).toBeGreaterThanOrEqual(.08);expect(m.seconds,name).toBeLessThanOrEqual(5.51);expect(m.attack,name).toBeGreaterThanOrEqual(0);expect(m.attack,name).toBeLessThan(Math.min(m.seconds,c==='music'?1.7:.65));expect(m.rms,name).toBeGreaterThan(.008);const s=spectrum(pcm);expect(s.centroid,name).toBeGreaterThan(lo);expect(s.centroid,name).toBeLessThan(hi);expect(s.flatness,name).toBeGreaterThan(0);expect(s.flatness,name).toBeLessThanOrEqual(1);}for(const [x,y]of [[a,b],[b,d],[d,a]] as const)expect(Math.abs(corr(x,y)),name).toBeLessThan(.95);}},30000);
 it('water/wind/rain and wildlife loop seams comparable to ordinary sample differences',()=>{for(const name of ['wind','water','rain','birds','night','cicadas'] as const)for(let v=0;v<3;v++){const a=bedLoop(name,v);let e=0;for(let i=1;i<a.length;i++)e+=(a[i]!-a[i-1]!)**2;expect(Math.abs(a[0]!-a[a.length-1]!),name).toBeLessThan(5*Math.sqrt(e/(a.length-1))+1e-6);}});
 it('distinct four-chord sequences and repeatability per mood',()=>{for(const mood of Object.keys(PROGRESSIONS) as (keyof typeof PROGRESSIONS)[]){const p=PROGRESSIONS[mood];expect(p).toHaveLength(4);expect(new Set(p.map(x=>x.join(','))).size).toBe(4);expect(p.every(x=>x.length===4)).toBe(true);expect(Array.from({length:16},(_,i)=>chordRoot(42,3,mood,i))).toEqual(Array.from({length:16},(_,i)=>chordRoot(42,3,mood,i)));}});
 it('lab report retains only allowed IDs and sanitized notes',()=>{const r=parseReviews(JSON.stringify({'hit-wood':{vote:'👍',note:'good\n wood'},'ghost':{vote:'👎',note:'bad'}}));expect(reviewReport(r)).toBe('hit-wood: 👍: good wood');});
});
