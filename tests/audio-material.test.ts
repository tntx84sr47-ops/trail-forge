import {describe,it,expect} from 'vitest';
import {synthesize,PEAK_LIMIT} from '../client/src/audio/bank';
import {bedLoop,impulseResponse} from '../client/src/audio/material';
const names=['hit-wood','hit-stone','hit-metal','tree-fall','step-grass','step-mud','step-sand','step-stone','step-water','step-wood','hoof-grass','hoof-mud','hoof-sand','hoof-stone','hoof-water','hoof-wood','roof-rain','thunder'] as const;
function stats(a:Float32Array){let peak=0,mean=0,energy=0;for(const x of a){peak=Math.max(peak,Math.abs(x));mean+=x;energy+=x*x;}return {peak,mean:mean/a.length,rms:Math.sqrt(energy/a.length)};}
function corr(a:Float32Array,b:Float32Array){let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i++){const x=a[i]!,y=b[i]!;ab+=x*y;aa+=x*x;bb+=y*y;}return ab/Math.sqrt(aa*bb);}
describe('A2 material PCM',()=>{
  it('bounded peaks, DC, material variation and non-silence',()=>{for(const n of names){const a=synthesize(n,0),b=synthesize(n,1),c=synthesize(n,2);for(const pcm of [a,b,c]){const q=stats(pcm);expect(q.peak,n).toBeLessThanOrEqual(PEAK_LIMIT);expect(Math.abs(q.mean),n).toBeLessThan(.002);expect(q.rms,n).toBeGreaterThan(.008);expect(pcm[0]).toBe(0);expect(pcm[pcm.length-1]).toBe(0);}expect(Math.abs(corr(a,b)),n).toBeLessThan(.95);expect(Math.abs(corr(b,c)),n).toBeLessThan(.95);}});
  it('loop seam is comparable to ordinary adjacent sample differences',()=>{for(const name of ['wind','water','rain'] as const){const a=bedLoop(name);let energy=0;for(let i=1;i<a.length;i++)energy+=(a[i]!-a[i-1]!)**2;expect(Math.abs(a[0]!-a[a.length-1]!)).toBeLessThan(5*Math.sqrt(energy/(a.length-1)));}});
  it('four distinct bounded space impulses',()=>{const a=['field','forest','water','inside'] as const;expect(new Set(a.map(x=>impulseResponse(x).length)).size).toBe(4);for(const x of a)expect(stats(impulseResponse(x)).peak).toBeLessThan(PEAK_LIMIT);});
});
