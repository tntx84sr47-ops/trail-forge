/** Offline temporal diagnostics; fixed camera and explicit operator review thresholds. */
export function frameLuma(frame){
 const {width:w,height:h,channels:c,pixels:p}=frame;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<8||h<8||![3,4].includes(c)||!(p instanceof Uint8Array)||p.length!==w*h*c)throw Error('Invalid frame');
 const sum=new Float64Array(64),n=new Uint32Array(64);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*c,t=Math.floor(y*8/h)*8+Math.floor(x*8/w);
  if(c===4&&p[i+3]!==255)throw Error('Nonopaque frame');
  sum[t]+=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2];n[t]++;
 }
 return Array.from(sum,(s,i)=>Math.min(255,Math.max(0,s/n[i])));
}
export function analyzeTemporal(samples,options){
 const {stepThreshold,reversalThreshold,maxGapMs}=options??{};
 if(![stepThreshold,reversalThreshold,maxGapMs].every(v=>Number.isFinite(v)&&v>0))throw Error('Explicit positive review thresholds required');
 if(!Array.isArray(samples)||samples.length<3||samples.length>10000)throw Error('Need 3–10000 frames');
 const steps=[],reversals=[],skipped=[];let previous=null,lastDelta=null;
 for(let i=0;i<samples.length;i++){
  const s=samples[i];
  if(!Number.isFinite(s?.ms)||!Array.isArray(s?.tiles)||s.tiles.length!==64||!s.tiles.every(v=>Number.isFinite(v)&&v>=0&&v<=255)||typeof s.segment!=='string'||!s.segment)throw Error('Invalid sample '+i);
  if(previous&&s.ms<=previous.ms)throw Error('Nonincreasing timestamp');
  if(previous){
   const dt=s.ms-previous.ms;
   if(s.segment!==previous.segment||dt>maxGapMs){skipped.push({index:i,reason:s.segment!==previous.segment?'segment-boundary':'sampling-gap'});lastDelta=null;}
   else{
    const d=s.tiles.map((v,j)=>v-previous.tiles[j]),hits=d.flatMap((v,j)=>Math.abs(v)>=stepThreshold?[j]:[]);
    if(hits.length)steps.push({index:i,ms:s.ms,tiles:hits,meanSignedDelta:d.reduce((a,b)=>a+b,0)/64,maxAbsDelta:Math.max(...d.map(Math.abs))});
    if(lastDelta){const hits=d.flatMap((v,j)=>v*lastDelta[j]<0&&Math.min(Math.abs(v),Math.abs(lastDelta[j]))>=reversalThreshold?[j]:[]);if(hits.length)reversals.push({index:i,ms:s.ms,tiles:hits});}
    lastDelta=d;
   }
  }
  previous=s;
 }
 return {schema:1,frames:samples.length,thresholds:{stepThreshold,reversalThreshold,maxGapMs},steps,reversals,skipped,scope:'encoded RGB weighted tile brightness; candidates only, not proven flicker or exposure defects',visualAccepted:false,deviceAccepted:false};
}
