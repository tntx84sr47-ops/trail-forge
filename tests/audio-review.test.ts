import {describe,it,expect} from 'vitest';
import {synthesize,type SoundName} from '../client/src/audio/bank';
import {createSpaceBuffer} from '../client/src/audio/space';
const rate=24000;
const steps=['grass','sand','wood','stone','mud','water'].flatMap(s=>[`step-${s}`,`hoof-${s}`]) as SoundName[];
function envelope(x:Float32Array){let peak=0;for(const v of x)peak=Math.max(peak,Math.abs(v));let first=-1,last=0,attack=0;for(let i=0;i<x.length;i++){const v=Math.abs(x[i]!);if(v>=peak*.1){if(first<0)first=i;last=i;}if(v===peak)attack=i;}return {first:1000*first/rate,last:1000*last/rate,attack:1000*attack/rate};}
function spectrum(x:Float32Array){const n=512,p=new Float64Array(n/2+1);for(let t=0;t+n<=x.length;t+=n/2){for(let k=0;k<p.length;k++){let re=0,im=0;for(let j=0;j<n;j++){const v=x[t+j]!*(.5-.5*Math.cos(2*Math.PI*j/(n-1))),a=2*Math.PI*k*j/n;re+=v*Math.cos(a);im+=v*Math.sin(a);}p[k]+=re*re+im*im;}}let sum=0,weighted=0,log=0;for(let k=0;k<p.length;k++){const v=p[k]!+1e-16;sum+=v;weighted+=v*k*rate/n;log+=Math.log(v);}return {centroid:weighted/sum,flatness:Math.exp(log/p.length)/(sum/p.length)};}
describe('A2 reviewer corrections',()=>{
 it('heel/toe transients start <=5 ms and fall below -20 dB by 120 ms',()=>{for(const n of steps)for(let v=0;v<3;v++){const m=envelope(synthesize(n,v));expect(m.first,n).toBeLessThanOrEqual(5);expect(m.last,n).toBeLessThanOrEqual(120);expect(m.attack,n).toBeLessThanOrEqual(90);}});
 it('grass grains have 2–5 kHz centroid and a non-tonal spectrum',()=>{for(let v=0;v<3;v++){const m=spectrum(synthesize('hit-grass',v));expect(m.centroid).toBeGreaterThanOrEqual(2000);expect(m.centroid).toBeLessThanOrEqual(5000);expect(m.flatness).toBeGreaterThan(.01);}},15000);
 it('corrected material transients begin <=5 ms',()=>{for(const n of ['hit-grass','hit-water','craft-campfire','craft-furnace','tree-fall'] as const)for(let v=0;v<3;v++)expect(envelope(synthesize(n,v)).first,n).toBeLessThanOrEqual(5);});
 it('all IR buffers use the AudioContext sample rate (48 kHz mock)',()=>{const made:number[]=[];const c={sampleRate:48000,createBuffer:(channels:number,length:number,sampleRate:number)=>{expect(channels).toBe(1);made.push(sampleRate);const data=new Float32Array(length);return {sampleRate,length,getChannelData:()=>data} as unknown as AudioBuffer;}};for(const e of ['field','forest','water','inside'] as const){const b=createSpaceBuffer(c,e);expect(b.sampleRate).toBe(48000);expect(b.length).toBeGreaterThan(3000);}expect(made).toEqual([48000,48000,48000,48000]);});
});
