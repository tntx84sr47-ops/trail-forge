/** WORLD W6: original modal-synthesis bronze hand bell (deterministic PCM, CC0, no samples). */
// [frequency ratio to strike note, relative amplitude, T60 seconds, beat Hz of the detuned twin]
const PARTIALS: readonly (readonly [number,number,number,number])[] = [
  [0.5,.60,2.5,1.0],[1,1,2.0,1.6],[1.19,.70,1.6,2.2],[1.5,.50,1.3,1.3],[2,.55,1.2,2.8],
  [2.5,.30,.6,1.8],[2.67,.25,.5,2.4],[3,.20,.35,1.5],[4,.12,.25,2.9],
];
const STROKES: readonly (readonly [number,number])[] = [[0,1],[.42,.85],[.84,.75]];
const BANK_PEAK = 10**(-12/20); // same as PEAK_LIMIT in ../bank (not imported: avoids a cycle)
export function ferryBell(seconds:number,strike:number,variant:number,rate:number):Float32Array {
  const out=new Float32Array(Math.ceil(seconds*rate));
  let seed=(Math.imul(variant+1,0x9e3779b1)^0x5bd1e995)>>>0;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const f0=strike*(1+(variant-1)*.012);
  for(const [start,vel] of STROKES){
    const at=Math.floor(start*rate);
    const n=out.length-at;
    // clapper transient: ~3 ms of differenced (high-passed) noise
    const nc=Math.min(n,Math.ceil(.003*rate));
    let prev=0;
    for(let i=0;i<nc;i++){const w=rnd()*2-1;out[at+i]!+=(w-prev)*.5*vel*Math.exp(-i/(.001*rate));prev=w;}
    for(const [ratio,amp,t60,beat] of PARTIALS){
      const f=f0*ratio;if(f>=rate*.45)continue;
      const tau=t60/6.9078,ph=rnd()*Math.PI*2,w1=2*Math.PI*f/rate,w2=2*Math.PI*(f+beat)/rate;
      for(let i=0;i<n;i++){
        const t=i/rate;
        const e=Math.exp(-t/tau)*Math.min(1,t/.0006);
        if(e<1e-4&&t>.005)break; // LEAD: the attack ramp is 0 at t=0, so the old test ended every partial at its first sample (the bell was only the clapper click)
        out[at+i]!+=vel*amp*e*.5*(Math.sin(w1*i+ph)+Math.sin(w2*i+ph));
      }
    }
  }
  const fade=Math.floor(.03*rate);
  let peak=0;
  for(let i=0;i<out.length;i++){
    const left=out.length-1-i;if(left<fade)out[i]!*=left/fade;
    peak=Math.max(peak,Math.abs(out[i]!));
  }
  const g=BANK_PEAK/(peak||1);
  for(let i=0;i<out.length;i++)out[i]!*=g;
  return out;
}
